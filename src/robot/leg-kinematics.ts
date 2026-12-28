import {
  computeGearTrainRatio,
  linearOutputToMotorDeg,
  motorDegToLinearOutput,
  motorDegToRotaryOutput,
  rotaryOutputToMotorDeg,
} from "./gear-train";
import { clamp, degToRad, normalizeAngleRad, radToDeg } from "./math";
import type {
  DriveConfig,
  LegGeometryConfig,
  LegIkResult,
  LegJointState,
  LegLimitReason,
  LegMotorAngles,
  LegMountConfig,
  LegPoints,
  Vec2,
  Vec3,
} from "./types";

const EPS = 1e-9;
const FK_MAX_ITERATIONS = 16;
const FK_CONVERGENCE_TOL = 1e-11;

/**
 * Projects a 2D point `(u, v)` in the rolled leg plane into the 3D leg-mount frame
 * by applying the lateral rail offset and rotating around local +X by `hipRollRad`.
 */
function rolledPlaneToLegLocal(
  point: Vec2,
  lateralOffset: number,
  hipRollRad: number
): Vec3 {
  const c = Math.cos(hipRollRad);
  const s = Math.sin(hipRollRad);
  return {
    x: point.u,
    y: lateralOffset * c - point.v * s,
    z: lateralOffset * s + point.v * c,
  };
}

/**
 * Computes the worm-motor angle offset (deg) induced by hip turntable roll.
 *
 * Because the large worm motors are chassis-mounted and drive the right-handed
 * worm screws coaxially through the hip turntables, rotating the hip frame by
 * `hipRollDeg` rotates both slider nuts relative to stationary screws by the
 * same angle. Holding a slider fixed in the hip frame requires co-rotating its
 * worm screw by `hipRollDeg` (`hipRollDeg * wormRatio` at the motor shaft).
 */
export function computeHipSliderCouplingDeg(
  hipRollDeg: number,
  drive: DriveConfig
): number {
  return hipRollDeg * computeGearTrainRatio(drive.wormSlider.gears);
}

/** Converts joint state (hip deg, slider studs) to motor shaft angles (deg). */
export function jointsToMotorAngles(
  joints: LegJointState,
  drive: DriveConfig,
  mount?: Pick<
    LegMountConfig,
    "invertHip" | "invertRearSlider" | "invertFrontSlider"
  >
): LegMotorAngles {
  const hipSign = mount?.invertHip ? -1 : 1;
  const rearSign = mount?.invertRearSlider ? -1 : 1;
  const frontSign = mount?.invertFrontSlider ? -1 : 1;
  const hipCouplingDeg = computeHipSliderCouplingDeg(joints.hipRollDeg, drive);

  return {
    hipDeg: rotaryOutputToMotorDeg(joints.hipRollDeg, drive.hip) * hipSign,
    rearSliderDeg:
      (linearOutputToMotorDeg(joints.rearSlider, drive.wormSlider) -
        hipCouplingDeg) *
      rearSign,
    frontSliderDeg:
      (linearOutputToMotorDeg(joints.frontSlider, drive.wormSlider) -
        hipCouplingDeg) *
      frontSign,
  };
}

/** Converts motor shaft angles (deg) back to mechanical joint state. */
export function motorAnglesToJoints(
  motors: LegMotorAngles,
  drive: DriveConfig,
  mount?: Pick<
    LegMountConfig,
    "invertHip" | "invertRearSlider" | "invertFrontSlider"
  >
): LegJointState {
  const hipSign = mount?.invertHip ? -1 : 1;
  const rearSign = mount?.invertRearSlider ? -1 : 1;
  const frontSign = mount?.invertFrontSlider ? -1 : 1;
  const hipRollDeg = motorDegToRotaryOutput(motors.hipDeg, drive.hip) * hipSign;
  const hipCouplingDeg = computeHipSliderCouplingDeg(hipRollDeg, drive);

  return {
    hipRollDeg,
    rearSlider: motorDegToLinearOutput(
      motors.rearSliderDeg * rearSign + hipCouplingDeg,
      drive.wormSlider
    ),
    frontSlider: motorDegToLinearOutput(
      motors.frontSliderDeg * frontSign + hipCouplingDeg,
      drive.wormSlider
    ),
  };
}

/**
 * Solves the 2D planar dual-slider + sliding-center-beam forward kinematics.
 *
 * Given rear slider `s1` and front slider `s2` on `v = railVerticalOffset`,
 * finds `(r, phi)` of the bottom coupler center `C = P + r * (sin(phi), -cos(phi))`
 * such that both upper links have exact length `linkLength`.
 */
function solvePlanarFk(
  s1: number,
  s2: number,
  geom: LegGeometryConfig
): {
  couplerCenter: Vec2;
  couplerRearPin: Vec2;
  couplerFrontPin: Vec2;
  tireCenter: Vec2;
  beamTop: Vec2;
  beamTiltRad: number;
} {
  const L = geom.linkLength;
  const L2 = L * L;
  const w = geom.couplerWidth / 2;
  const vRail = geom.railVerticalOffset;
  const vPivot = geom.centerPivotVerticalOffset;

  // Initial guess from the symmetric (phi = 0) horizontal coupler approximation.
  const uMid = (s1 + s2) / 2;
  const halfSpan = Math.max(0, (s2 - s1) / 2 - w);
  const drop = Math.sqrt(Math.max(0.04, L2 - halfSpan * halfSpan));
  const c0u = uMid;
  const c0v = vRail - drop;

  let r = Math.max(0.1, Math.hypot(c0u, c0v - vPivot));
  let phi = Math.atan2(c0u, vPivot - c0v);

  for (let i = 0; i < FK_MAX_ITERATIONS; i++) {
    const sinP = Math.sin(phi);
    const cosP = Math.cos(phi);

    // Beam unit vector d = (sinP, -cosP), coupler tangent t = (cosP, sinP)
    const cu = r * sinP;
    const cv = vPivot - r * cosP;

    const au = cu - w * cosP;
    const av = cv - w * sinP;
    const bu = cu + w * cosP;
    const bv = cv + w * sinP;

    const daU = au - s1;
    const daV = av - vRail;
    const dbU = bu - s2;
    const dbV = bv - vRail;

    const f1 = daU * daU + daV * daV - L2;
    const f2 = dbU * dbU + dbV * dbV - L2;

    if (Math.max(Math.abs(f1), Math.abs(f2)) < FK_CONVERGENCE_TOL) {
      break;
    }

    // Analytic Jacobian with respect to (r, phi)
    const j11 = 2 * (daU * sinP - daV * cosP);
    const j12 = 2 * (daU * (r * cosP + w * sinP) + daV * (r * sinP - w * cosP));
    const j21 = 2 * (dbU * sinP - dbV * cosP);
    const j22 = 2 * (dbU * (r * cosP - w * sinP) + dbV * (r * sinP + w * cosP));

    const det = j11 * j22 - j12 * j21;
    if (Math.abs(det) < EPS) {
      break;
    }

    const dr = -(j22 * f1 - j12 * f2) / det;
    const dPhi = -(-j21 * f1 + j11 * f2) / det;

    r = Math.max(0.1, r + dr);
    phi = clamp(phi + dPhi, -Math.PI * 0.48, Math.PI * 0.48);
  }

  const sinP = Math.sin(phi);
  const cosP = Math.cos(phi);

  const couplerCenter: Vec2 = { u: r * sinP, v: vPivot - r * cosP };
  const couplerRearPin: Vec2 = {
    u: couplerCenter.u - w * cosP,
    v: couplerCenter.v - w * sinP,
  };
  const couplerFrontPin: Vec2 = {
    u: couplerCenter.u + w * cosP,
    v: couplerCenter.v + w * sinP,
  };
  const tireCenter: Vec2 = {
    u: (r + geom.tireOffset) * sinP,
    v: vPivot - (r + geom.tireOffset) * cosP,
  };

  // Fixed-length sliding beam tail protruding above the center pivot
  const beamTotalLength = geom.linkLength + geom.tireOffset + 2;
  const tailLength = Math.max(1.5, beamTotalLength - (r + geom.tireOffset));
  const beamTop: Vec2 = {
    u: -tailLength * sinP,
    v: vPivot + tailLength * cosP,
  };

  return {
    couplerCenter,
    couplerRearPin,
    couplerFrontPin,
    tireCenter,
    beamTop,
    beamTiltRad: phi,
  };
}

/**
 * Forward Kinematics for a single leg in its local mount frame.
 * Computes all 3D schematic points (rail, sliders, pivot, beam, links, coupler, tire).
 */
export function solveLegFk(
  joints: LegJointState,
  geom: LegGeometryConfig
): LegPoints {
  const hipRollRad = degToRad(joints.hipRollDeg);
  const halfRail = geom.railLength / 2;
  const vRail = geom.railVerticalOffset;
  const vPivot = geom.centerPivotVerticalOffset;
  const lat = geom.railLateralOffset;

  const planar = solvePlanarFk(joints.rearSlider, joints.frontSlider, geom);

  const toLocal = (p: Vec2) => rolledPlaneToLegLocal(p, lat, hipRollRad);

  const tireCenter = toLocal(planar.tireCenter);

  return {
    hipOrigin: { x: 0, y: 0, z: 0 },
    railRearEnd: toLocal({ u: -halfRail, v: vRail }),
    railFrontEnd: toLocal({ u: halfRail, v: vRail }),
    centerPivot: toLocal({ u: 0, v: vPivot }),
    rearSlider: toLocal({ u: joints.rearSlider, v: vRail }),
    frontSlider: toLocal({ u: joints.frontSlider, v: vRail }),
    couplerRearPin: toLocal(planar.couplerRearPin),
    couplerFrontPin: toLocal(planar.couplerFrontPin),
    couplerCenter: toLocal(planar.couplerCenter),
    beamTop: toLocal(planar.beamTop),
    tireCenter,
    contactPoint: {
      x: tireCenter.x,
      y: tireCenter.y,
      z: tireCenter.z - geom.tireRadius,
    },
    beamTiltDeg: radToDeg(planar.beamTiltRad),
  };
}

/**
 * Clamps slider positions to mechanical rail travel and minimum separation.
 */
export function clampSliders(
  s1Raw: number,
  s2Raw: number,
  geom: LegGeometryConfig,
  reasons: LegLimitReason[] = []
): [number, number] {
  const [rMin, rMax] = geom.rearSliderRange;
  const [fMin, fMax] = geom.frontSliderRange;

  let s1 = clamp(s1Raw, rMin, rMax);
  if (Math.abs(s1 - s1Raw) > 1e-6) {
    reasons.push("rear_slider_limit");
  }

  let s2 = clamp(s2Raw, fMin, fMax);
  if (Math.abs(s2 - s2Raw) > 1e-6) {
    reasons.push("front_slider_limit");
  }

  if (s2 - s1 < geom.minSliderSeparation - 1e-6) {
    reasons.push("slider_collision");
    const mid = (s1 + s2) / 2;
    const halfSep = geom.minSliderSeparation / 2;
    s1 = clamp(mid - halfSep, rMin, rMax);
    s2 = clamp(mid + halfSep, fMin, fMax);
    if (s2 - s1 < geom.minSliderSeparation) {
      s1 = Math.max(rMin, s2 - geom.minSliderSeparation);
      s2 = Math.min(fMax, s1 + geom.minSliderSeparation);
    }
  }

  return [s1, s2];
}

/**
 * Exact closed-form Inverse Kinematics for a single leg.
 *
 * Input: `targetTireCenterLocal` — desired balloon tire center `(x, y, z)`
 * in the leg's local mount frame (studs).
 *
 * Returns exact joint angles, motor angles, reachability status, and local
 * schematic points (computed via FK of the solved/clamped joints so the
 * schematic always stays mechanically valid even when a target is out of reach).
 */
export function solveLegIk(
  targetTireCenterLocal: Vec3,
  geom: LegGeometryConfig,
  drive: DriveConfig,
  mount?: Pick<
    LegMountConfig,
    "invertHip" | "invertRearSlider" | "invertFrontSlider"
  >
): LegIkResult {
  const reasons: LegLimitReason[] = [];
  const { x, y, z } = targetTireCenterLocal;
  const lat = geom.railLateralOffset;
  const vRail = geom.railVerticalOffset;
  const vPivot = geom.centerPivotVerticalOffset;
  const L = geom.linkLength;
  const w = geom.couplerWidth / 2;

  // 1. Solve hip roll angle alpha so the rolled plane contains the target tire center
  const radialSq = y * y + z * z;
  const latSq = lat * lat;

  let vFoot: number;
  let hipRollRad: number;

  if (radialSq < latSq + EPS) {
    reasons.push("lateral_offset_unreachable");
    vFoot = -0.1;
    hipRollRad = 0;
  } else {
    vFoot = -Math.sqrt(radialSq - latSq);
    hipRollRad = normalizeAngleRad(Math.atan2(z, y) - Math.atan2(vFoot, lat));
  }

  const hipRollRawDeg = radToDeg(hipRollRad);
  const [hipMin, hipMax] = geom.hipRollRangeDeg;
  const hipRollDeg = clamp(hipRollRawDeg, hipMin, hipMax);
  if (Math.abs(hipRollDeg - hipRollRawDeg) > 1e-6) {
    reasons.push("hip_roll_limit");
    // Re-project target into the clamped rolled plane
    const c = Math.cos(degToRad(hipRollDeg));
    const s = Math.sin(degToRad(hipRollDeg));
    vFoot = Math.min(-0.1, -y * s + z * c);
  }

  // 2. Locate coupler center C and pin holes A, B along the sliding center beam
  const uFoot = x;
  const dvFoot = vFoot - vPivot;
  const distToFoot = Math.hypot(uFoot, dvFoot);

  let du = 0;
  let dv = -1;
  if (distToFoot > EPS) {
    du = uFoot / distToFoot;
    dv = dvFoot / distToFoot;
  }

  const rCoupler = distToFoot - geom.tireOffset;
  if (rCoupler <= 0.25) {
    reasons.push("link_out_of_reach");
  }
  const safeRCoupler = Math.max(0.25, rCoupler);

  const cu = safeRCoupler * du;
  const cv = vPivot + safeRCoupler * dv;

  // Coupler tangent perpendicular to beam ray d = (du, dv): t = (-dv, du)
  const tu = -dv;
  const tv = du;

  const au = cu - w * tu;
  const av = cv - w * tv;
  const bu = cu + w * tu;
  const bv = cv + w * tv;

  // 3. Intersect link-length circles from A and B with the rail v = vRail
  const dAv = vRail - av;
  const dBv = vRail - bv;
  const rem1 = L * L - dAv * dAv;
  const rem2 = L * L - dBv * dBv;

  if (rem1 < 0 || rem2 < 0) {
    reasons.push("link_out_of_reach");
  }

  const h1 = Math.sqrt(Math.max(0, rem1));
  const h2 = Math.sqrt(Math.max(0, rem2));

  const s1Raw = au - h1;
  const s2Raw = bu + h2;

  const [rearSlider, frontSlider] = clampSliders(s1Raw, s2Raw, geom, reasons);

  const joints: LegJointState = {
    hipRollDeg,
    rearSlider,
    frontSlider,
  };

  const pointsLocal = solveLegFk(joints, geom);
  const motors = jointsToMotorAngles(joints, drive, mount);

  // Deduplicate reasons while preserving order
  const uniqueReasons = Array.from(new Set(reasons));

  return {
    reachable: uniqueReasons.length === 0,
    reasons: uniqueReasons,
    joints,
    motors,
    achievedFootLocal: pointsLocal.tireCenter,
    pointsLocal,
  };
}
