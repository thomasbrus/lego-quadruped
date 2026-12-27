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
  readonly maxSpeedDegPerSec: number;
}

export interface CoordinatedMovePlan {
  readonly moves: readonly PlannedMotorMove[];
  readonly durationSec: number;
  readonly maxDeltaDeg: number;
}

export interface CoordinatedMoveOptions {
  /** Fallback max speed when a motor has not reported hardware limits (deg/s). */
  readonly maxSpeedDegPerSec?: number;
  /** Optional per-actuator hardware speed limit resolver (from `pybricks-direct` `motor.limits.speed`). */
  readonly getMaxSpeedDegPerSec?: (
    mapping: ActuatorMapping
  ) => number | undefined;
  /** Global fraction of each motor's max speed limit in `(0, 1]` (defaults to `1.0` = full motor limit). */
  readonly speedScale?: number;
  readonly minSpeedDegPerSec?: number;
  readonly minDurationSec?: number;
  readonly toleranceDeg?: number;
  readonly mappings?: readonly ActuatorMapping[];
}

export const DEFAULT_MAX_MOTOR_SPEED_DEG_PER_SEC = 1000;
export const DEFAULT_MIN_MOTOR_SPEED_DEG_PER_SEC = 30;
export const DEFAULT_MIN_MOVE_DURATION_SEC = 0.25;
export const DEFAULT_ANGLE_TOLERANCE_DEG = 1;

/**
 * Plans synchronized per-motor `runTarget` speeds so all moving actuators finish
 * together, with the bottleneck actuator running at its own hardware speed limit
 * (scaled by `speedScale`).
 */
export function planCoordinatedMotorMoves(
  currentMotors: Record<LegId, LegMotorAngles>,
  targetMotors: Record<LegId, LegMotorAngles>,
  options: CoordinatedMoveOptions = {}
): CoordinatedMovePlan {
  const fallbackMaxSpeed =
    options.maxSpeedDegPerSec ?? DEFAULT_MAX_MOTOR_SPEED_DEG_PER_SEC;
  const speedScale = clamp(options.speedScale ?? 1, 0.05, 1);
  const minSpeed =
    options.minSpeedDegPerSec ?? DEFAULT_MIN_MOTOR_SPEED_DEG_PER_SEC;
  const minDuration = options.minDurationSec ?? DEFAULT_MIN_MOVE_DURATION_SEC;
  const tolerance = options.toleranceDeg ?? DEFAULT_ANGLE_TOLERANCE_DEG;
  const mappings = options.mappings ?? DEFAULT_ACTUATOR_MAPPINGS;

  let maxDeltaDeg = 0;
  let bottleneckDurationSec = 0;
  const candidates: Array<{
    mapping: ActuatorMapping;
    startAngleDeg: number;
    targetAngleDeg: number;
    deltaDeg: number;
    maxSpeedDegPerSec: number;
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
      const reportedLimit = options.getMaxSpeedDegPerSec?.(mapping);
      const effectiveMaxSpeed =
        (reportedLimit && reportedLimit > 0
          ? reportedLimit
          : fallbackMaxSpeed) * speedScale;
      const motorDurationSec = absDelta / effectiveMaxSpeed;
      if (motorDurationSec > bottleneckDurationSec) {
        bottleneckDurationSec = motorDurationSec;
      }
      candidates.push({
        mapping,
        startAngleDeg,
        targetAngleDeg,
        deltaDeg,
        maxSpeedDegPerSec: effectiveMaxSpeed,
      });
    }
  }

  if (candidates.length === 0) {
    return { moves: [], durationSec: 0, maxDeltaDeg };
  }

  const durationSec = Math.max(minDuration, bottleneckDurationSec);

  const moves: PlannedMotorMove[] = candidates.map((item) => ({
    ...item,
    speedDegPerSec: Math.round(
      clamp(
        Math.abs(item.deltaDeg) / durationSec,
        Math.min(minSpeed, item.maxSpeedDegPerSec),
        item.maxSpeedDegPerSec
      )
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
