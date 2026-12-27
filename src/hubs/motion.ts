import { clamp, type LegId, type LegMotorAngles } from "@/robot";

import {
  DEFAULT_ACTUATOR_MAPPINGS,
  getActuatorAngle,
  type ActuatorMapping,
} from "./mapping";

export interface PlannedMotorMove {
  readonly mapping: ActuatorMapping;
  readonly startAngleDeg: number;
  readonly targetAngleDeg: number;
  readonly deltaDeg: number;
  readonly speedDegPerSec: number;
}

export interface CoordinatedMovePlan {
  readonly moves: readonly PlannedMotorMove[];
  readonly durationSec: number;
  readonly maxDeltaDeg: number;
}

export interface CoordinatedMoveOptions {
  readonly maxSpeedDegPerSec?: number;
  readonly minSpeedDegPerSec?: number;
  readonly minDurationSec?: number;
  readonly toleranceDeg?: number;
  readonly mappings?: readonly ActuatorMapping[];
}

export const DEFAULT_MAX_MOTOR_SPEED_DEG_PER_SEC = 540;
export const DEFAULT_MIN_MOTOR_SPEED_DEG_PER_SEC = 30;
export const DEFAULT_MIN_MOVE_DURATION_SEC = 0.25;
export const DEFAULT_ANGLE_TOLERANCE_DEG = 1;

/**
 * Plans synchronized per-motor `runTarget` speeds so all moving actuators finish
 * together based on the longest-travel motor.
 */
export function planCoordinatedMotorMoves(
  currentMotors: Record<LegId, LegMotorAngles>,
  targetMotors: Record<LegId, LegMotorAngles>,
  options: CoordinatedMoveOptions = {}
): CoordinatedMovePlan {
  const maxSpeed =
    options.maxSpeedDegPerSec ?? DEFAULT_MAX_MOTOR_SPEED_DEG_PER_SEC;
  const minSpeed =
    options.minSpeedDegPerSec ?? DEFAULT_MIN_MOTOR_SPEED_DEG_PER_SEC;
  const minDuration = options.minDurationSec ?? DEFAULT_MIN_MOVE_DURATION_SEC;
  const tolerance = options.toleranceDeg ?? DEFAULT_ANGLE_TOLERANCE_DEG;
  const mappings = options.mappings ?? DEFAULT_ACTUATOR_MAPPINGS;

  let maxDeltaDeg = 0;
  const candidates: Array<{
    mapping: ActuatorMapping;
    startAngleDeg: number;
    targetAngleDeg: number;
    deltaDeg: number;
  }> = [];

  for (const mapping of mappings) {
    const startAngleDeg = getActuatorAngle(
      currentMotors,
      mapping.legId,
      mapping.role
    );
    const targetAngleDeg = Math.round(
      getActuatorAngle(targetMotors, mapping.legId, mapping.role)
    );
    const deltaDeg = targetAngleDeg - startAngleDeg;
    const absDelta = Math.abs(deltaDeg);
    if (absDelta > maxDeltaDeg) {
      maxDeltaDeg = absDelta;
    }
    if (absDelta > tolerance) {
      candidates.push({ mapping, startAngleDeg, targetAngleDeg, deltaDeg });
    }
  }

  if (candidates.length === 0) {
    return { moves: [], durationSec: 0, maxDeltaDeg };
  }

  const durationSec = Math.max(minDuration, maxDeltaDeg / maxSpeed);

  const moves: PlannedMotorMove[] = candidates.map((item) => ({
    ...item,
    speedDegPerSec: Math.round(
      clamp(Math.abs(item.deltaDeg) / durationSec, minSpeed, maxSpeed)
    ),
  }));

  return { moves, durationSec, maxDeltaDeg };
}

export function maxMotorAngleErrorDeg(
  actual: Record<LegId, LegMotorAngles>,
  target: Record<LegId, LegMotorAngles>,
  mappings: readonly ActuatorMapping[] = DEFAULT_ACTUATOR_MAPPINGS
): number {
  let maxErr = 0;
  for (const m of mappings) {
    const err = Math.abs(
      getActuatorAngle(actual, m.legId, m.role) -
        getActuatorAngle(target, m.legId, m.role)
    );
    if (err > maxErr) {
      maxErr = err;
    }
  }
  return maxErr;
}
