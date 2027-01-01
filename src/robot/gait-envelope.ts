import { computeStandingHeightRange } from "./body-pose";
import { solveLegIk } from "./leg-kinematics";
import { clamp, degToRad } from "./math";
import {
  LEG_IDS,
  type BodyPose,
  type LegId,
  type RobotConfig,
  type Vec3,
} from "./types";

export type GaitType = "crawl" | "trot";

export const GAIT_TYPES: readonly GaitType[] = ["crawl", "trot"] as const;

export type DiagonalPair = readonly [LegId, LegId];

/**
 * Diagonal leg pairs for a dynamic trot gait: `(FL, RR)` alternates with `(FR, RL)`.
 */
export const TROT_DIAGONAL_PAIRS: readonly DiagonalPair[] = [
  ["FL", "RR"],
  ["FR", "RL"],
] as const;

export interface ImuLevelingConfig {
  /** Proportional gain applied to measured pitch/roll error (0..1). */
  readonly gain: number;
  /** Tilt deadband below which no correction is applied (degrees). */
  readonly deadbandDeg: number;
  /** Maximum counter-tilt correction on either axis (degrees). */
  readonly maxCorrectionDeg: number;
}

export const DEFAULT_IMU_LEVELING_CONFIG: ImuLevelingConfig = {
  gain: 0.6,
  deadbandDeg: 1.5,
  maxCorrectionDeg: 6,
};

/**
 * Computes a damped body-orientation counter-tilt (pitch/roll in degrees) to
 * keep the chassis level against measured IMU tilt.
 */
export function computeImuLevelingOrientation(
  imu: { pitchDeg: number; rollDeg: number } | null | undefined,
  config: ImuLevelingConfig = DEFAULT_IMU_LEVELING_CONFIG
): { roll: number; pitch: number } {
  if (!imu) return { roll: 0, pitch: 0 };

  const applyDeadband = (deg: number): number => {
    if (Math.abs(deg) <= config.deadbandDeg) return 0;
    const excess = Math.abs(deg) - config.deadbandDeg;
    return Math.sign(deg) * excess;
  };

  const pitchErr = applyDeadband(imu.pitchDeg);
  const rollErr = applyDeadband(imu.rollDeg);

  return {
    pitch:
      pitchErr === 0
        ? 0
        : clamp(
            -pitchErr * config.gain,
            -config.maxCorrectionDeg,
            config.maxCorrectionDeg
          ),
    roll:
      rollErr === 0
        ? 0
        : clamp(
            -rollErr * config.gain,
            -config.maxCorrectionDeg,
            config.maxCorrectionDeg
          ),
  };
}

/**
 * Omnidirectional body-frame velocity command (all axes normalized to `[-1, 1]`).
 * Supports forward/backward (`vx`), lateral strafe (`vy`), yaw turning (`yawRate`),
 * and any diagonal/curved combination.
 */
export interface GaitCommand {
  readonly vx: number;
  readonly vy: number;
  readonly yawRate: number;
}

export const ZERO_GAIT_COMMAND: GaitCommand = { vx: 0, vy: 0, yawRate: 0 };

/**
 * Standard McGhee-Frank crawl wave sequence (`RL -> FL -> RR -> FR`),
 * which maximizes static stability margin and minimizes lateral CoM travel.
 */
export const CRAWL_LEG_SEQUENCE: readonly LegId[] = [
  "RL",
  "FL",
  "RR",
  "FR",
] as const;

export interface WalkEnvelope {
  /** Optimal body Z height for walking (studs). */
  readonly walkHeight: number;
  /** Recommended foot lift clearance during swing (studs). */
  readonly stepHeight: number;
  /** Recommended fore-aft step displacement per leg cycle (studs). */
  readonly stepLengthX: number;
  /** Recommended lateral step displacement per leg cycle (studs). */
  readonly stepLengthY: number;
  /** Recommended yaw turn per full 4-leg cycle (degrees). */
  readonly stepYawDeg: number;
  /** Target lateral shift reference used when computing workspace (studs). */
  readonly shiftReferenceY: number;
}

export function isGaitCommandZero(command: GaitCommand): boolean {
  return (
    Math.abs(command.vx) < 1e-4 &&
    Math.abs(command.vy) < 1e-4 &&
    Math.abs(command.yawRate) < 1e-4
  );
}

/**
 * Builds a descending list of foot lift clearances (studs) starting at
 * `stepHeight` and degrading smoothly down to `minLift` so stretched legs keep
 * the highest feasible clearance instead of dropping abruptly.
 */
export function buildLiftCandidates(
  stepHeight: number,
  minLift = 0.6
): readonly number[] {
  const candidates: number[] = [];
  const pushUnique = (value: number) => {
    const rounded = Number(value.toFixed(2));
    if (rounded >= minLift - 1e-6 && !candidates.includes(rounded)) {
      candidates.push(rounded);
    }
  };

  for (const frac of [1, 0.9, 0.8, 0.7, 0.6]) {
    pushUnique(stepHeight * frac);
  }
  for (const fallback of [0.8, 0.6, minLift]) {
    pushUnique(fallback);
  }

  candidates.sort((a, b) => b - a);
  return candidates;
}

/**
 * Derives the optimal walking height and step envelope directly from `RobotConfig`
 * by sweeping candidate standing heights and balancing lift clearance and stride.
 *
 * Crawl (and single-leg square-up recovery) prioritizes higher lift clearance to
 * absorb mechanical slack and static 3-leg sag, while Trot keeps a lower stance
 * with longer stride.
 */
export function computeWalkEnvelope(
  config: RobotConfig,
  gaitType: GaitType = "crawl"
): WalkEnvelope {
  const range = computeStandingHeightRange(config);
  const isCrawl = gaitType === "crawl";
  const shiftRefY = isCrawl ? 2.5 : 0.8;
  const minHeight = range.min + 0.5;
  const maxHeight = range.max - (isCrawl ? 0.4 : 0.35);
  const heightStep = isCrawl ? 0.05 : 0.1;

  let bestHeight = clamp(config.body.nominalHeight + 0.3, minHeight, maxHeight);
  let bestScore = -Infinity;
  let bestLift = 1.0;
  let bestStrideX = 2.0;

  for (let z = minHeight; z <= maxHeight + 1e-6; z += heightStep) {
    let maxLift = 0;
    for (let dz = 0.1; dz <= 3.5; dz += 0.1) {
      const ok = solveLegIk(
        { x: 0, y: shiftRefY, z: config.leg.tireRadius + dz - z },
        config.leg,
        config.drive
      ).reachable;
      if (ok) maxLift = dz;
      else break;
    }

    const probeLift = isCrawl
      ? Math.min(1.5, maxLift * 0.7)
      : Math.min(1.0, maxLift * 0.65);
    const swingProbeFactor = isCrawl ? 0.75 : 0.5;
    let maxX = 0;
    for (let dx = 0.1; dx <= 5.0; dx += 0.1) {
      const okStance = solveLegIk(
        { x: dx, y: shiftRefY, z: config.leg.tireRadius - z },
        config.leg,
        config.drive
      ).reachable;
      const okSwing = solveLegIk(
        {
          x: dx * swingProbeFactor,
          y: shiftRefY,
          z: config.leg.tireRadius + probeLift - z,
        },
        config.leg,
        config.drive
      ).reachable;
      if (okStance && okSwing) maxX = dx;
      else break;
    }

    const liftTerm = isCrawl ? Math.min(maxLift, 2.2) : Math.min(maxLift, 1.6);
    const score = isCrawl ? liftTerm * 2.2 + maxX : liftTerm * 1.4 + maxX;
    if (score > bestScore) {
      bestScore = score;
      bestHeight = Number(z.toFixed(2));
      bestLift = maxLift;
      bestStrideX = maxX;
    }
  }

  const stepHeight = Number(
    (isCrawl
      ? clamp(bestLift * 0.68, 0.9, 1.5)
      : clamp(bestLift * 0.55, 0.75, 1.1)
    ).toFixed(2)
  );
  // Keep comfortable margin inside the raw IK boundary across multi-step cycles
  const stepLengthX = Number(
    clamp(bestStrideX * 0.85, isCrawl ? 1.5 : 1.4, 2.2).toFixed(2)
  );
  const stepLengthY = Number(clamp(stepLengthX * 0.75, 1.0, 1.8).toFixed(2));
  const stepYawDeg = 10;

  return {
    walkHeight: bestHeight,
    stepHeight,
    stepLengthX,
    stepLengthY,
    stepYawDeg,
    shiftReferenceY: shiftRefY,
  };
}

/**
 * Computes the 4 nominal world foot positions (on `z = tireRadius`) for an
 * arbitrary planar body pose `(x, y, yaw)`.
 */
export function computeWorldFeetForBodyPose(
  config: RobotConfig,
  bodyPose: Pick<BodyPose, "position" | "orientation">
): Record<LegId, Vec3> {
  const yawRad = degToRad(bodyPose.orientation.yaw);
  const cosY = Math.cos(yawRad);
  const sinY = Math.sin(yawRad);
  const tireZ = config.leg.tireRadius;
  const result = {} as Record<LegId, Vec3>;

  for (const id of LEG_IDS) {
    const mount = config.mounts[id];
    const localX = mount.position.x + config.body.nominalStanceForeAft;
    const localY =
      mount.position.y + mount.side * config.body.nominalStanceOutward;
    result[id] = {
      x: bodyPose.position.x + localX * cosY - localY * sinY,
      y: bodyPose.position.y + localX * sinY + localY * cosY,
      z: tireZ,
    };
  }

  return result;
}

/**
 * Computes the planar centroid `(x, y)` and average heading (yaw) of the 4 world feet.
 */
export function estimateStanceCenterPose(
  worldFeet: Record<LegId, Vec3>,
  walkHeight: number
): BodyPose {
  let sumX = 0;
  let sumY = 0;
  for (const id of LEG_IDS) {
    sumX += worldFeet[id].x;
    sumY += worldFeet[id].y;
  }

  const frontMidX = (worldFeet.FL.x + worldFeet.FR.x) / 2;
  const frontMidY = (worldFeet.FL.y + worldFeet.FR.y) / 2;
  const rearMidX = (worldFeet.RL.x + worldFeet.RR.x) / 2;
  const rearMidY = (worldFeet.RL.y + worldFeet.RR.y) / 2;
  const yawDeg =
    (Math.atan2(frontMidY - rearMidY, frontMidX - rearMidX) * 180) / Math.PI;

  return {
    position: {
      x: sumX / LEG_IDS.length,
      y: sumY / LEG_IDS.length,
      z: walkHeight,
    },
    orientation: { roll: 0, pitch: 0, yaw: yawDeg },
  };
}

export function legDisplacementFromNominal(
  actual: Vec3,
  nominal: Vec3
): number {
  return Math.hypot(actual.x - nominal.x, actual.y - nominal.y);
}
