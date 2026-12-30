import {
  LEG_IDS,
  clamp,
  solveRobotFromMotorAngles,
  type DriveConfig,
  type LegId,
  type LegMotorAngles,
  type RobotConfig,
  type Vec3,
} from "@/robot";

import {
  DEFAULT_ACTUATOR_MAPPINGS,
  cloneMotorsByLeg,
  getActuatorAngle,
  setActuatorAngle,
  type ActuatorMapping,
  type ActuatorRole,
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
/** 1.5 mm at 8 mm/stud: catches diagonal rocking on roll↔pitch transitions. */
export const DEFAULT_MAX_DIRECT_FOOT_LIFT_STUDS = 1.5 / 8;
/** 2.0 mm at 8 mm/stud: catches high-scrub opposing yaw transitions. */
export const DEFAULT_MAX_DIRECT_FOOT_SLIP_STUDS = 2.0 / 8;
const DEFAULT_TRANSITION_SAMPLES = 10;

/**
 * Resolves the effective max motor speed for an actuator by combining any
 * configured drive cap with the motor's reported hardware speed limit.
 */
export function resolveActuatorMaxSpeedDegPerSec(
  drive: DriveConfig,
  role: ActuatorRole,
  hardwareLimitDegPerSec?: number
): number | undefined {
  const transmission = role === "hip" ? drive.hip : drive.wormSlider;
  const driveCap = transmission.maxMotorSpeedDegPerSec;
  const hasHardware =
    hardwareLimitDegPerSec !== undefined && hardwareLimitDegPerSec > 0;
  const hasDriveCap = driveCap !== undefined && driveCap > 0;
  if (hasHardware && hasDriveCap) {
    return Math.min(hardwareLimitDegPerSec, driveCap);
  }
  if (hasDriveCap) return driveCap;
  if (hasHardware) return hardwareLimitDegPerSec;
  return undefined;
}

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

export interface NeutralRoutingOptions extends CoordinatedMoveOptions {
  readonly maxFootLiftStuds?: number;
  readonly maxFootSlipStuds?: number;
  readonly samples?: number;
}

/**
 * Samples the planned direct motor-space transition and returns `true` when
 * intermediate foot lift (non-coplanarity / diagonal rocking) or horizontal
 * foot slip exceeds safe thresholds, indicating the move should route via
 * neutral instead of going directly.
 */
export function shouldRouteViaNeutral(
  config: RobotConfig,
  currentMotors: Record<LegId, LegMotorAngles>,
  targetMotors: Record<LegId, LegMotorAngles>,
  worldFootAnchors: Record<LegId, Vec3>,
  options: NeutralRoutingOptions = {}
): boolean {
  const plan = planCoordinatedMotorMoves(currentMotors, targetMotors, {
    getMaxSpeedDegPerSec: (mapping) =>
      resolveActuatorMaxSpeedDegPerSec(config.drive, mapping.role),
    ...options,
  });
  if (plan.durationSec <= 0 || plan.moves.length === 0) {
    return false;
  }

  const maxLiftStuds =
    options.maxFootLiftStuds ?? DEFAULT_MAX_DIRECT_FOOT_LIFT_STUDS;
  const maxSlipStuds =
    options.maxFootSlipStuds ?? DEFAULT_MAX_DIRECT_FOOT_SLIP_STUDS;
  const samples = Math.max(2, options.samples ?? DEFAULT_TRANSITION_SAMPLES);

  for (let i = 1; i < samples; i++) {
    const elapsed = (plan.durationSec * i) / samples;
    const sampleMotors = cloneMotorsByLeg(currentMotors);
    for (const move of plan.moves) {
      const direction = Math.sign(move.deltaDeg);
      const traveled = Math.min(
        Math.abs(move.deltaDeg),
        move.speedDegPerSec * elapsed
      );
      setActuatorAngle(
        sampleMotors,
        move.mapping.legId,
        move.mapping.role,
        move.startAngleDeg + direction * traveled
      );
    }

    const solution = solveRobotFromMotorAngles(
      config,
      sampleMotors,
      worldFootAnchors
    );
    for (const id of LEG_IDS) {
      const contact = solution.legs[id].pointsWorld.contactPoint;
      if (contact.z > maxLiftStuds) {
        return true;
      }
      const anchor = worldFootAnchors[id];
      if (
        Math.hypot(contact.x - anchor.x, contact.y - anchor.y) > maxSlipStuds
      ) {
        return true;
      }
    }
  }

  return false;
}
