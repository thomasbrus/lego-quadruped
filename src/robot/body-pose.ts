import {
  clampSliders,
  solveLegFk,
  solveLegIk,
  jointsToMotorAngles,
  motorAnglesToJoints,
} from "./leg-kinematics";
import {
  addVec3,
  eulerDegToMat3,
  mulMat3,
  mulMat3Vec3,
  radToDeg,
  scaleVec3,
  subVec3,
  transposeMat3,
  vec3,
  type Mat3,
} from "./math";
import {
  LEG_IDS,
  type BodyPose,
  type EulerDeg,
  type LegId,
  type LegJointState,
  type LegMotorAngles,
  type LegMountConfig,
  type LegPoints,
  type RobotConfig,
  type RobotPoseSolution,
  type SolvedLegState,
  type Vec3,
} from "./types";

export interface StandingHeightRange {
  min: number;
  max: number;
}

/**
 * Computes the reachable standing body Z range `[min, max]` (studs) at neutral
 * horizontal stance (`x = 0, y = 0, roll = pitch = yaw = 0`), bounded by the
 * worm-gear sliders' outer (`min`) and inner (`max`) mechanical travel limits.
 */
export function computeStandingHeightRange(
  config: RobotConfig
): StandingHeightRange {
  const { leg, body } = config;
  const [rMin, rMax] = leg.rearSliderRange;
  const [fMin, fMax] = leg.frontSliderRange;

  let rIn = rMax;
  let fIn = fMin;
  if (fIn - rIn < leg.minSliderSeparation) {
    const mid = (rIn + fIn) / 2;
    const halfSep = leg.minSliderSeparation / 2;
    rIn = Math.max(rMin, mid - halfSep);
    fIn = Math.min(fMax, mid + halfSep);
  }

  const innerFk = solveLegFk(
    { hipRollDeg: 0, rearSlider: rIn, frontSlider: fIn },
    leg
  );
  const outerFk = solveLegFk(
    { hipRollDeg: 0, rearSlider: rMin, frontSlider: fMax },
    leg
  );

  const innerRadial = Math.hypot(leg.railLateralOffset, innerFk.tireCenter.z);
  const outerRadial = Math.hypot(leg.railLateralOffset, outerFk.tireCenter.z);

  let min = -Infinity;
  let max = Infinity;

  for (const id of LEG_IDS) {
    const mount = config.mounts[id];
    const yLocal = mount.side * body.nominalStanceOutward;
    const innerDrop = Math.sqrt(
      Math.max(0, innerRadial * innerRadial - yLocal * yLocal)
    );
    const outerDrop = Math.sqrt(
      Math.max(0, outerRadial * outerRadial - yLocal * yLocal)
    );

    const legMinZ = leg.tireRadius - mount.position.z + outerDrop;
    const legMaxZ = leg.tireRadius - mount.position.z + innerDrop;

    min = Math.max(min, legMinZ);
    max = Math.min(max, legMaxZ);
  }

  return { min, max };
}

export function createNeutralBodyPose(config: RobotConfig): BodyPose {
  return {
    position: { x: 0, y: 0, z: config.body.nominalHeight },
    orientation: { roll: 0, pitch: 0, yaw: 0 },
  };
}

/**
 * Computes the default planted world tire-center positions for all 4 legs
 * (with each tire resting on the ground plane z = 0, so tire center is at z = tireRadius).
 */
export function computeNominalWorldFeet(
  config: RobotConfig
): Record<LegId, Vec3> {
  const tireZ = config.leg.tireRadius;
  const result = {} as Record<LegId, Vec3>;

  for (const id of LEG_IDS) {
    const mount = config.mounts[id];
    result[id] = {
      x: mount.position.x + config.body.nominalStanceForeAft,
      y: mount.position.y + mount.side * config.body.nominalStanceOutward,
      z: tireZ,
    };
  }

  return result;
}

interface LegWorldTransform {
  hipOriginWorld: Vec3;
  legToWorld: Mat3;
  worldToLeg: Mat3;
}

export function getLegWorldTransform(
  bodyPose: BodyPose,
  mount: LegMountConfig
): LegWorldTransform {
  const bodyToWorld = eulerDegToMat3(bodyPose.orientation);
  const legToBody = eulerDegToMat3(mount.orientation);
  const legToWorld = mulMat3(bodyToWorld, legToBody);
  const worldToLeg = transposeMat3(legToWorld);
  const hipOriginWorld = addVec3(
    bodyPose.position,
    mulMat3Vec3(bodyToWorld, mount.position)
  );

  return { hipOriginWorld, legToWorld, worldToLeg };
}

export function transformPointsLocalToWorld(
  pointsLocal: LegPoints,
  transform: LegWorldTransform,
  tireRadius: number
): LegPoints {
  const toWorld = (p: Vec3) =>
    addVec3(transform.hipOriginWorld, mulMat3Vec3(transform.legToWorld, p));

  const tireCenter = toWorld(pointsLocal.tireCenter);

  return {
    hipOrigin: toWorld(pointsLocal.hipOrigin),
    railRearEnd: toWorld(pointsLocal.railRearEnd),
    railFrontEnd: toWorld(pointsLocal.railFrontEnd),
    centerPivot: toWorld(pointsLocal.centerPivot),
    rearSlider: toWorld(pointsLocal.rearSlider),
    frontSlider: toWorld(pointsLocal.frontSlider),
    couplerRearPin: toWorld(pointsLocal.couplerRearPin),
    couplerFrontPin: toWorld(pointsLocal.couplerFrontPin),
    couplerCenter: toWorld(pointsLocal.couplerCenter),
    beamTop: toWorld(pointsLocal.beamTop),
    tireCenter,
    contactPoint: {
      x: tireCenter.x,
      y: tireCenter.y,
      z: tireCenter.z - tireRadius,
    },
    beamTiltDeg: pointsLocal.beamTiltDeg,
  };
}

/**
 * Solves 6-DOF body pose kinematics: given a desired body pose and world
 * tire-center targets for each leg, transforms each target into its leg frame,
 * runs closed-form IK, and projects the resulting schematic points back to world space.
 */
export function solveRobotBodyPose(
  config: RobotConfig,
  bodyPose: BodyPose,
  worldFootTargets: Record<LegId, Vec3>,
  jointOverrides?: Partial<Record<LegId, LegJointState>>
): RobotPoseSolution {
  const legs = {} as Record<LegId, SolvedLegState>;
  let feasible = true;

  for (const id of LEG_IDS) {
    const mount = config.mounts[id];
    const transform = getLegWorldTransform(bodyPose, mount);
    const targetFootWorld = worldFootTargets[id];
    const override = jointOverrides?.[id];

    if (override) {
      const pointsLocal = solveLegFk(override, config.leg);
      const pointsWorld = transformPointsLocalToWorld(
        pointsLocal,
        transform,
        config.leg.tireRadius
      );
      const motors = jointsToMotorAngles(override, config.drive, mount);
      legs[id] = {
        id,
        reachable: true,
        reasons: [],
        joints: override,
        motors,
        targetFootWorld: pointsWorld.tireCenter,
        achievedFootWorld: pointsWorld.tireCenter,
        pointsWorld,
      };
      continue;
    }

    const deltaWorld = subVec3(targetFootWorld, transform.hipOriginWorld);
    const targetFootLocal = mulMat3Vec3(transform.worldToLeg, deltaWorld);

    const ik = solveLegIk(targetFootLocal, config.leg, config.drive, mount);
    const pointsWorld = transformPointsLocalToWorld(
      ik.pointsLocal,
      transform,
      config.leg.tireRadius
    );

    if (!ik.reachable) {
      feasible = false;
    }

    legs[id] = {
      id,
      reachable: ik.reachable,
      reasons: ik.reasons,
      joints: ik.joints,
      motors: ik.motors,
      targetFootWorld,
      achievedFootWorld: pointsWorld.tireCenter,
      pointsWorld,
    };
  }

  return {
    bodyPose,
    feasible,
    legs,
  };
}

function solve3x3(
  a00: number,
  a01: number,
  a02: number,
  a10: number,
  a11: number,
  a12: number,
  a20: number,
  a21: number,
  a22: number,
  b0: number,
  b1: number,
  b2: number
): readonly [number, number, number] | null {
  const c00 = a11 * a22 - a12 * a21;
  const c01 = a12 * a20 - a10 * a22;
  const c02 = a10 * a21 - a11 * a20;
  const det = a00 * c00 + a01 * c01 + a02 * c02;
  if (Math.abs(det) < 1e-12) return null;

  const invDet = 1 / det;
  const x0 =
    (b0 * c00 + b1 * (a02 * a21 - a01 * a22) + b2 * (a01 * a12 - a02 * a11)) *
    invDet;
  const x1 =
    (b0 * c01 + b1 * (a00 * a22 - a02 * a20) + b2 * (a02 * a10 - a00 * a12)) *
    invDet;
  const x2 =
    (b0 * c02 + b1 * (a01 * a20 - a00 * a21) + b2 * (a00 * a11 - a01 * a10)) *
    invDet;
  return [x0, x1, x2];
}

function fitBodyPoseFromFeet(
  bodyFeet: Record<LegId, Vec3>,
  worldFeet: Record<LegId, Vec3>,
  activeLegs: readonly LegId[] = LEG_IDS
): BodyPose {
  const legsToFit = activeLegs.length >= 2 ? activeLegs : LEG_IDS;
  let pBar = vec3(0, 0, 0);
  let qBar = vec3(0, 0, 0);
  for (const id of legsToFit) {
    pBar = addVec3(pBar, bodyFeet[id]);
    qBar = addVec3(qBar, worldFeet[id]);
  }
  pBar = scaleVec3(pBar, 1 / legsToFit.length);
  qBar = scaleVec3(qBar, 1 / legsToFit.length);

  const a = legsToFit.map((id) => subVec3(bodyFeet[id], pBar));
  const b = legsToFit.map((id) => subVec3(worldFeet[id], qBar));

  // Seed yaw from 2D XY alignment so Gauss-Newton converges across full 360°
  // rotations (including near ±180° where starting at yaw = 0 is a saddle).
  let sinSum = 0;
  let cosSum = 0;
  for (let i = 0; i < legsToFit.length; i++) {
    const ai = a[i];
    const bi = b[i];
    if (!ai || !bi) continue;
    sinSum += ai.x * bi.y - ai.y * bi.x;
    cosSum += ai.x * bi.x + ai.y * bi.y;
  }

  let roll = 0;
  let pitch = 0;
  let yaw =
    sinSum !== 0 || cosSum !== 0 ? radToDeg(Math.atan2(sinSum, cosSum)) : 0;
  const eps = 1e-4;
  const damping = 1e-8;
  // Two diagonal stance feet (trot) leave rotation around the axis connecting
  // them unconstrained; a light zero-tilt prior resolves that single DOF
  // without perturbing yaw or along-diagonal tilt.
  const tiltPrior = legsToFit.length === 2 ? 1e-4 : 0;

  for (let iter = 0; iter < 12; iter++) {
    const rot = eulerDegToMat3({ roll, pitch, yaw });
    const rotDr = eulerDegToMat3({ roll: roll + eps, pitch, yaw });
    const rotDp = eulerDegToMat3({ roll, pitch: pitch + eps, yaw });
    const rotDy = eulerDegToMat3({ roll, pitch, yaw: yaw + eps });

    let jtj00 = damping + tiltPrior;
    let jtj01 = 0;
    let jtj02 = 0;
    let jtj11 = damping + tiltPrior;
    let jtj12 = 0;
    let jtj22 = damping;
    let g0 = tiltPrior * roll;
    let g1 = tiltPrior * pitch;
    let g2 = 0;

    for (let i = 0; i < legsToFit.length; i++) {
      const ai = a[i];
      const bi = b[i];
      if (!ai || !bi) continue;
      const ra = mulMat3Vec3(rot, ai);
      const rx = ra.x - bi.x;
      const ry = ra.y - bi.y;
      const rz = ra.z - bi.z;

      const dra = mulMat3Vec3(rotDr, ai);
      const dpa = mulMat3Vec3(rotDp, ai);
      const dya = mulMat3Vec3(rotDy, ai);

      const j0x = (dra.x - ra.x) / eps;
      const j0y = (dra.y - ra.y) / eps;
      const j0z = (dra.z - ra.z) / eps;

      const j1x = (dpa.x - ra.x) / eps;
      const j1y = (dpa.y - ra.y) / eps;
      const j1z = (dpa.z - ra.z) / eps;

      const j2x = (dya.x - ra.x) / eps;
      const j2y = (dya.y - ra.y) / eps;
      const j2z = (dya.z - ra.z) / eps;

      jtj00 += j0x * j0x + j0y * j0y + j0z * j0z;
      jtj01 += j0x * j1x + j0y * j1y + j0z * j1z;
      jtj02 += j0x * j2x + j0y * j2y + j0z * j2z;
      jtj11 += j1x * j1x + j1y * j1y + j1z * j1z;
      jtj12 += j1x * j2x + j1y * j2y + j1z * j2z;
      jtj22 += j2x * j2x + j2y * j2y + j2z * j2z;

      g0 += j0x * rx + j0y * ry + j0z * rz;
      g1 += j1x * rx + j1y * ry + j1z * rz;
      g2 += j2x * rx + j2y * ry + j2z * rz;
    }

    const delta = solve3x3(
      jtj00,
      jtj01,
      jtj02,
      jtj01,
      jtj11,
      jtj12,
      jtj02,
      jtj12,
      jtj22,
      -g0,
      -g1,
      -g2
    );
    if (!delta) break;

    roll += delta[0];
    pitch += delta[1];
    yaw += delta[2];

    if (
      Math.abs(delta[0]) < 1e-7 &&
      Math.abs(delta[1]) < 1e-7 &&
      Math.abs(delta[2]) < 1e-7
    ) {
      break;
    }
  }

  const orientation: EulerDeg = { roll, pitch, yaw };
  const rot = eulerDegToMat3(orientation);
  const position = subVec3(qBar, mulMat3Vec3(rot, pBar));
  return { position, orientation };
}

export interface SolveFromMotorAnglesOptions {
  /** Grounded stance mask; when 2+ legs are grounded, only stance feet constrain body pose fitting. */
  groundedFeet?: Record<LegId, boolean>;
}

/**
 * Reconstructs the full 3D robot pose strictly from 12 actual motor angles (e.g.
 * hub telemetry) via forward kinematics, fitting the body's world position and
 * orientation to the planted (stance) feet on the ground plane (`z = 0`).
 */
export function solveRobotFromMotorAngles(
  config: RobotConfig,
  motorsByLeg: Record<LegId, LegMotorAngles>,
  worldFootAnchors: Record<LegId, Vec3>,
  options?: SolveFromMotorAnglesOptions
): RobotPoseSolution {
  const jointsByLeg = {} as Record<LegId, LegJointState>;
  const localPointsByLeg = {} as Record<LegId, LegPoints>;
  const bodyFeet = {} as Record<LegId, Vec3>;

  for (const id of LEG_IDS) {
    const mount = config.mounts[id];
    const rawJoints = motorAnglesToJoints(motorsByLeg[id], config.drive, mount);
    const [rearSlider, frontSlider] = clampSliders(
      rawJoints.rearSlider,
      rawJoints.frontSlider,
      config.leg
    );
    const joints: LegJointState = {
      hipRollDeg: rawJoints.hipRollDeg,
      rearSlider,
      frontSlider,
    };
    const pointsLocal = solveLegFk(joints, config.leg);
    const legToBody = eulerDegToMat3(mount.orientation);

    jointsByLeg[id] = joints;
    localPointsByLeg[id] = pointsLocal;
    bodyFeet[id] = addVec3(
      mount.position,
      mulMat3Vec3(legToBody, pointsLocal.tireCenter)
    );
  }

  const groundedLegs = options?.groundedFeet
    ? LEG_IDS.filter((id) => options.groundedFeet![id])
    : LEG_IDS;
  const fittedPose = fitBodyPoseFromFeet(
    bodyFeet,
    worldFootAnchors,
    groundedLegs
  );

  // Prevent tires from dipping below the ground plane during transient moves
  let minContactZ = Infinity;
  for (const id of LEG_IDS) {
    const transform = getLegWorldTransform(fittedPose, config.mounts[id]);
    const tireWorld = addVec3(
      transform.hipOriginWorld,
      mulMat3Vec3(transform.legToWorld, localPointsByLeg[id].tireCenter)
    );
    minContactZ = Math.min(minContactZ, tireWorld.z - config.leg.tireRadius);
  }

  const bodyPose: BodyPose =
    minContactZ < 0
      ? {
          position: {
            ...fittedPose.position,
            z: fittedPose.position.z - minContactZ,
          },
          orientation: fittedPose.orientation,
        }
      : fittedPose;

  const legs = {} as Record<LegId, SolvedLegState>;
  for (const id of LEG_IDS) {
    const mount = config.mounts[id];
    const transform = getLegWorldTransform(bodyPose, mount);
    const pointsWorld = transformPointsLocalToWorld(
      localPointsByLeg[id],
      transform,
      config.leg.tireRadius
    );
    legs[id] = {
      id,
      reachable: true,
      reasons: [],
      joints: jointsByLeg[id],
      motors: motorsByLeg[id],
      targetFootWorld: worldFootAnchors[id],
      achievedFootWorld: pointsWorld.tireCenter,
      pointsWorld,
    };
  }

  return {
    bodyPose,
    feasible: true,
    legs,
  };
}
