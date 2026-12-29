import {
  LEG_IDS,
  type LegId,
  type LegMotorAngles,
  type RobotPoseSolution,
  type Vec3,
} from "./types";

export const ALL_GROUNDED_FEET: Readonly<Record<LegId, boolean>> = {
  FL: true,
  FR: true,
  RL: true,
  RR: true,
};

export function createGroundedFeetExcept(
  liftedLegs: readonly LegId[]
): Record<LegId, boolean> {
  const lifted = new Set(liftedLegs);
  return {
    FL: !lifted.has("FL"),
    FR: !lifted.has("FR"),
    RL: !lifted.has("RL"),
    RR: !lifted.has("RR"),
  };
}

export function cloneWorldFeet(feet: Record<LegId, Vec3>): Record<LegId, Vec3> {
  return {
    FL: { ...feet.FL },
    FR: { ...feet.FR },
    RL: { ...feet.RL },
    RR: { ...feet.RR },
  };
}

export function extractMotorsByLeg(
  solution: RobotPoseSolution
): Record<LegId, LegMotorAngles> {
  const motors = {} as Record<LegId, LegMotorAngles>;
  for (const id of LEG_IDS) {
    motors[id] = solution.legs[id].motors;
  }
  return motors;
}
