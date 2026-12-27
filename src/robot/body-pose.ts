import { solveLegFk, solveLegIk, jointsToMotorAngles } from "./leg-kinematics";
import {
  addVec3,
  eulerDegToMat3,
  mulMat3,
  mulMat3Vec3,
  subVec3,
  transposeMat3,
  type Mat3,
} from "./math";
import {
  LEG_IDS,
  type BodyPose,
  type LegId,
  type LegJointState,
  type LegMountConfig,
  type LegSchematicPoints,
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
  pointsLocal: LegSchematicPoints,
  transform: LegWorldTransform,
  tireRadius: number
): LegSchematicPoints {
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
