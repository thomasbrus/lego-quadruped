import { computeStandingHeightRange, solveRobotBodyPose } from "./body-pose";
import { solveLegIk } from "./leg-kinematics";
import { clamp, degToRad } from "./math";
import { analyzeRobotStability, computeTriangleIncenter } from "./stability";
import {
  LEG_IDS,
  type BodyPose,
  type LegId,
  type RobotConfig,
  type RobotPoseSolution,
  type Vec2XY,
  type Vec3,
} from "./types";

export type GaitType = "crawl" | "trot";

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
 * Derives the optimal walking height and step envelope directly from `RobotConfig`
 * by sweeping candidate standing heights and maximizing combined lift clearance
 * and stride under a realistic lateral weight shift.
 */
export function computeWalkEnvelope(config: RobotConfig): WalkEnvelope {
  const range = computeStandingHeightRange(config);
  const shiftRefY = 0.8;
  const minHeight = range.min + 0.5;
  const maxHeight = range.max - 0.35;

  let bestHeight = clamp(config.body.nominalHeight + 0.3, minHeight, maxHeight);
  let bestScore = -Infinity;
  let bestLift = 1.0;
  let bestStrideX = 2.0;

  for (let z = minHeight; z <= maxHeight + 1e-6; z += 0.1) {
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

    const probeLift = Math.min(1.0, maxLift * 0.65);
    let maxX = 0;
    for (let dx = 0.1; dx <= 5.0; dx += 0.1) {
      const okStance = solveLegIk(
        { x: dx, y: shiftRefY, z: config.leg.tireRadius - z },
        config.leg,
        config.drive
      ).reachable;
      const okSwing = solveLegIk(
        { x: dx * 0.5, y: shiftRefY, z: config.leg.tireRadius + probeLift - z },
        config.leg,
        config.drive
      ).reachable;
      if (okStance && okSwing) maxX = dx;
      else break;
    }

    // Balance clean lift clearance with strong fore-aft stride at minimal lateral sway
    const liftTerm = Math.min(maxLift, 1.6);
    const score = liftTerm * 1.4 + maxX;
    if (score > bestScore) {
      bestScore = score;
      bestHeight = Number(z.toFixed(2));
      bestLift = maxLift;
      bestStrideX = maxX;
    }
  }

  const stepHeight = Number(clamp(bestLift * 0.55, 0.75, 1.1).toFixed(2));
  // Keep comfortable margin inside the raw IK boundary across multi-step cycles
  const stepLengthX = Number(clamp(bestStrideX * 0.85, 1.4, 2.2).toFixed(2));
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

/**
 * Computes a feasible body pose that places the robot's CoM just inside the
 * 3-foot support triangle opposite `liftLegId` (`margin >= targetMarginStuds`),
 * minimizing body displacement from `currentBodyPose` so weight shifts stay
 * subtle and natural.
 */
export function computeWeightShiftPose(
  config: RobotConfig,
  currentBodyPose: BodyPose,
  worldFeet: Record<LegId, Vec3>,
  liftLegId: LegId,
  walkHeight: number,
  stepHeight = 1.0,
  targetMarginStuds = 0.5
): {
  bodyPose: BodyPose;
  solution: RobotPoseSolution;
  marginStuds: number;
  alreadyStable: boolean;
} | null {
  const stanceIds = LEG_IDS.filter((id) => id !== liftLegId);
  const pA: Vec2XY = {
    x: worldFeet[stanceIds[0]!].x,
    y: worldFeet[stanceIds[0]!].y,
  };
  const pB: Vec2XY = {
    x: worldFeet[stanceIds[1]!].x,
    y: worldFeet[stanceIds[1]!].y,
  };
  const pC: Vec2XY = {
    x: worldFeet[stanceIds[2]!].x,
    y: worldFeet[stanceIds[2]!].y,
  };

  const { center: incenter } = computeTriangleIncenter(pA, pB, pC);
  const groundedMask: Record<LegId, boolean> = {
    FL: liftLegId !== "FL",
    FR: liftLegId !== "FR",
    RL: liftLegId !== "RL",
    RR: liftLegId !== "RR",
  };

  const evaluateCandidate = (
    pose: BodyPose
  ): {
    bodyPose: BodyPose;
    solution: RobotPoseSolution;
    marginStuds: number;
  } | null => {
    const solution = solveRobotBodyPose(config, pose, worldFeet);
    if (!solution.feasible) return null;

    const canLift = [stepHeight, 0.6].some(
      (dz) =>
        solveRobotBodyPose(config, pose, {
          ...worldFeet,
          [liftLegId]: {
            ...worldFeet[liftLegId],
            z: config.leg.tireRadius + dz,
          },
        }).feasible
    );
    if (!canLift) return null;

    const stability = analyzeRobotStability(config, solution, {
      groundedFeet: groundedMask,
    });
    return { bodyPose: pose, solution, marginStuds: stability.marginStuds };
  };

  // First check if the current body pose (at walkHeight) is already inside the 3-foot triangle
  const currentAtWalkHeight: BodyPose = {
    position: {
      x: currentBodyPose.position.x,
      y: currentBodyPose.position.y,
      z: walkHeight,
    },
    orientation: {
      roll: 0,
      pitch: 0,
      yaw: currentBodyPose.orientation.yaw,
    },
  };
  const currentEval = evaluateCandidate(currentAtWalkHeight);
  if (currentEval && currentEval.marginStuds >= targetMarginStuds) {
    return { ...currentEval, alreadyStable: true };
  }

  const stanceCenter = estimateStanceCenterPose(worldFeet, walkHeight);
  const stanceAtYaw: BodyPose = {
    position: stanceCenter.position,
    orientation: currentAtWalkHeight.orientation,
  };

  let bestMeetingTarget: {
    bodyPose: BodyPose;
    solution: RobotPoseSolution;
    marginStuds: number;
    dist: number;
  } | null = null;
  let bestFallback: {
    bodyPose: BodyPose;
    solution: RobotPoseSolution;
    marginStuds: number;
  } | null = null;

  const yawRad = degToRad(currentAtWalkHeight.orientation.yaw);
  const cosY = Math.cos(yawRad);
  const sinY = Math.sin(yawRad);
  const fracs = [0, 0.05, 0.1, 0.15, 0.22, 0.3, 0.4, 0.55, 0.7, 0.85, 1.0];

  // Search from both current body position (for minimal motion) and stanceCenter
  // (as a self-centering fallback so multi-cycle walks never drift out of reach).
  for (const anchor of [currentAtWalkHeight, stanceAtYaw]) {
    const dxToIncenter = incenter.x - anchor.position.x;
    const dyToIncenter = incenter.y - anchor.position.y;
    const localDx = dxToIncenter * cosY + dyToIncenter * sinY;
    const localDy = -dxToIncenter * sinY + dyToIncenter * cosY;

    for (const fx of fracs) {
      for (const fy of fracs) {
        const shiftLocalX = localDx * fx;
        const shiftLocalY = localDy * fy;
        const candidatePose: BodyPose = {
          position: {
            x: anchor.position.x + shiftLocalX * cosY - shiftLocalY * sinY,
            y: anchor.position.y + shiftLocalX * sinY + shiftLocalY * cosY,
            z: walkHeight,
          },
          orientation: currentAtWalkHeight.orientation,
        };

        const evaluated = evaluateCandidate(candidatePose);
        if (!evaluated) continue;

        if (!bestFallback || evaluated.marginStuds > bestFallback.marginStuds) {
          bestFallback = evaluated;
        }

        if (evaluated.marginStuds >= targetMarginStuds) {
          const dist = Math.hypot(
            candidatePose.position.x - currentAtWalkHeight.position.x,
            candidatePose.position.y - currentAtWalkHeight.position.y
          );
          if (!bestMeetingTarget || dist < bestMeetingTarget.dist) {
            bestMeetingTarget = { ...evaluated, dist };
          }
        }
      }
    }
  }

  if (bestMeetingTarget) {
    return {
      bodyPose: bestMeetingTarget.bodyPose,
      solution: bestMeetingTarget.solution,
      marginStuds: bestMeetingTarget.marginStuds,
      alreadyStable: false,
    };
  }

  return bestFallback ? { ...bestFallback, alreadyStable: false } : null;
}

/**
 * Advances the body smoothly by a fraction of the stride during a leg's swing
 * phase while keeping the CoM strictly inside the 3-foot stance triangle and
 * verifying both swing and landing IK feasibility.
 */
export function computeSwingBodyPose(
  config: RobotConfig,
  shiftedBodyPose: BodyPose,
  worldFeet: Record<LegId, Vec3>,
  legId: LegId,
  liftedTargetFoot: Vec3,
  landingFoot: Vec3,
  command: GaitCommand,
  envelope: WalkEnvelope,
  minMarginStuds = 0.35
): BodyPose {
  const vx = clamp(command.vx, -1, 1);
  const vy = clamp(command.vy, -1, 1);
  const yawRate = clamp(command.yawRate, -1, 1);

  const yawRad = degToRad(shiftedBodyPose.orientation.yaw);
  const cosY = Math.cos(yawRad);
  const sinY = Math.sin(yawRad);

  // One quarter of a full 4-leg cycle displacement per leg swing
  const dxLocal = (vx * envelope.stepLengthX) / 4;
  const dyLocal = (vy * envelope.stepLengthY) / 4;
  const dYawDeg = (yawRate * envelope.stepYawDeg) / 4;

  const groundedMask: Record<LegId, boolean> = {
    FL: legId !== "FL",
    FR: legId !== "FR",
    RL: legId !== "RL",
    RR: legId !== "RR",
  };

  for (const frac of [1, 0.75, 0.5, 0.25]) {
    const candidate: BodyPose = {
      position: {
        x:
          shiftedBodyPose.position.x + (dxLocal * cosY - dyLocal * sinY) * frac,
        y:
          shiftedBodyPose.position.y + (dxLocal * sinY + dyLocal * cosY) * frac,
        z: shiftedBodyPose.position.z,
      },
      orientation: {
        roll: shiftedBodyPose.orientation.roll,
        pitch: shiftedBodyPose.orientation.pitch,
        yaw: shiftedBodyPose.orientation.yaw + dYawDeg * frac,
      },
    };

    const swingSol = solveRobotBodyPose(config, candidate, {
      ...worldFeet,
      [legId]: liftedTargetFoot,
    });
    if (!swingSol.feasible) continue;

    const placeSol = solveRobotBodyPose(config, candidate, {
      ...worldFeet,
      [legId]: landingFoot,
    });
    if (!placeSol.feasible) continue;

    const stability = analyzeRobotStability(config, swingSol, {
      groundedFeet: groundedMask,
    });
    if (stability.marginStuds >= minMarginStuds) {
      return candidate;
    }
  }

  return shiftedBodyPose;
}

/**
 * Computes the next world-space foothold for `legId` given the current stance
 * body frame and an omnidirectional `GaitCommand`, scaling back automatically
 * if needed so both the swing apex and landing stay strictly IK-feasible.
 */
export function computeNextFootholdWorld(
  config: RobotConfig,
  shiftedBodyPose: BodyPose,
  cycleStartPose: BodyPose,
  worldFeet: Record<LegId, Vec3>,
  legId: LegId,
  command: GaitCommand,
  envelope: WalkEnvelope
): {
  landingFoot: Vec3;
  liftedStartFoot: Vec3;
  liftedTargetFoot: Vec3;
} | null {
  const vx = clamp(command.vx, -1, 1);
  const vy = clamp(command.vy, -1, 1);
  const yawRate = clamp(command.yawRate, -1, 1);

  const yawRad = degToRad(cycleStartPose.orientation.yaw);
  const cosY = Math.cos(yawRad);
  const sinY = Math.sin(yawRad);

  const dxLocal = vx * envelope.stepLengthX;
  const dyLocal = vy * envelope.stepLengthY;
  const dYawDeg = yawRate * envelope.stepYawDeg;

  const targetBodyPose: BodyPose = {
    position: {
      x: cycleStartPose.position.x + dxLocal * cosY - dyLocal * sinY,
      y: cycleStartPose.position.y + dxLocal * sinY + dyLocal * cosY,
      z: envelope.walkHeight,
    },
    orientation: {
      roll: 0,
      pitch: 0,
      yaw: cycleStartPose.orientation.yaw + dYawDeg,
    },
  };

  const fullTargetFeet = computeWorldFeetForBodyPose(config, targetBodyPose);
  const currentFoot = worldFeet[legId];
  const fullLanding = fullTargetFeet[legId];
  const liftCandidates = [
    envelope.stepHeight,
    Number((envelope.stepHeight * 0.75).toFixed(2)),
    0.8,
    0.6,
  ];

  // Back off stride fraction (and lift height if needed) so lift, swing, and landing stay feasible
  for (const liftHeight of liftCandidates) {
    const liftZ = config.leg.tireRadius + liftHeight;
    for (const frac of [1, 0.85, 0.7, 0.55, 0.4, 0.25]) {
      const landingFoot: Vec3 = {
        x: currentFoot.x + (fullLanding.x - currentFoot.x) * frac,
        y: currentFoot.y + (fullLanding.y - currentFoot.y) * frac,
        z: config.leg.tireRadius,
      };
      const liftedStartFoot: Vec3 = {
        x: currentFoot.x,
        y: currentFoot.y,
        z: liftZ,
      };
      const liftedTargetFoot: Vec3 = {
        x: landingFoot.x,
        y: landingFoot.y,
        z: liftZ,
      };

      const checkLift = solveRobotBodyPose(config, shiftedBodyPose, {
        ...worldFeet,
        [legId]: liftedStartFoot,
      });
      const checkSwing = solveRobotBodyPose(config, shiftedBodyPose, {
        ...worldFeet,
        [legId]: liftedTargetFoot,
      });
      const checkPlace = solveRobotBodyPose(config, shiftedBodyPose, {
        ...worldFeet,
        [legId]: landingFoot,
      });

      if (checkLift.feasible && checkSwing.feasible && checkPlace.feasible) {
        return { landingFoot, liftedStartFoot, liftedTargetFoot };
      }
    }
  }

  return null;
}

/**
 * Plans feasible lift, swing, and landing footholds for a diagonal leg pair
 * during a trot gait, keeping both legs strictly within IK limits.
 */
export function computeTrotPairFootholds(
  config: RobotConfig,
  bodyPose: BodyPose,
  cycleStartPose: BodyPose,
  worldFeet: Record<LegId, Vec3>,
  pair: DiagonalPair,
  command: GaitCommand,
  envelope: WalkEnvelope
): {
  landingFeet: Record<LegId, Vec3>;
  liftedStartFeet: Record<LegId, Vec3>;
  liftedTargetFeet: Record<LegId, Vec3>;
} | null {
  const vx = clamp(command.vx, -1, 1);
  const vy = clamp(command.vy, -1, 1);
  const yawRate = clamp(command.yawRate, -1, 1);

  const yawRad = degToRad(cycleStartPose.orientation.yaw);
  const cosY = Math.cos(yawRad);
  const sinY = Math.sin(yawRad);

  const dxLocal = vx * envelope.stepLengthX;
  const dyLocal = vy * envelope.stepLengthY;
  const dYawDeg = yawRate * envelope.stepYawDeg;

  const targetBodyPose: BodyPose = {
    position: {
      x: cycleStartPose.position.x + dxLocal * cosY - dyLocal * sinY,
      y: cycleStartPose.position.y + dxLocal * sinY + dyLocal * cosY,
      z: envelope.walkHeight,
    },
    orientation: {
      roll: bodyPose.orientation.roll,
      pitch: bodyPose.orientation.pitch,
      yaw: cycleStartPose.orientation.yaw + dYawDeg,
    },
  };

  const fullTargetFeet = computeWorldFeetForBodyPose(config, targetBodyPose);
  const [legA, legB] = pair;
  const liftCandidates = [
    envelope.stepHeight,
    Number((envelope.stepHeight * 0.75).toFixed(2)),
    0.8,
    0.6,
  ];

  for (const liftHeight of liftCandidates) {
    const liftZ = config.leg.tireRadius + liftHeight;
    for (const frac of [1, 0.85, 0.7, 0.55, 0.4, 0.25]) {
      const landingA: Vec3 = {
        x:
          worldFeet[legA].x +
          (fullTargetFeet[legA].x - worldFeet[legA].x) * frac,
        y:
          worldFeet[legA].y +
          (fullTargetFeet[legA].y - worldFeet[legA].y) * frac,
        z: config.leg.tireRadius,
      };
      const landingB: Vec3 = {
        x:
          worldFeet[legB].x +
          (fullTargetFeet[legB].x - worldFeet[legB].x) * frac,
        y:
          worldFeet[legB].y +
          (fullTargetFeet[legB].y - worldFeet[legB].y) * frac,
        z: config.leg.tireRadius,
      };

      const liftedStartFeet: Record<LegId, Vec3> = {
        ...worldFeet,
        [legA]: { x: worldFeet[legA].x, y: worldFeet[legA].y, z: liftZ },
        [legB]: { x: worldFeet[legB].x, y: worldFeet[legB].y, z: liftZ },
      };
      const liftedTargetFeet: Record<LegId, Vec3> = {
        ...worldFeet,
        [legA]: { x: landingA.x, y: landingA.y, z: liftZ },
        [legB]: { x: landingB.x, y: landingB.y, z: liftZ },
      };
      const landingFeet: Record<LegId, Vec3> = {
        ...worldFeet,
        [legA]: landingA,
        [legB]: landingB,
      };

      const checkLift = solveRobotBodyPose(config, bodyPose, liftedStartFeet);
      const checkSwing = solveRobotBodyPose(config, bodyPose, liftedTargetFeet);
      const checkPlace = solveRobotBodyPose(config, bodyPose, landingFeet);

      if (checkLift.feasible && checkSwing.feasible && checkPlace.feasible) {
        return { landingFeet, liftedStartFeet, liftedTargetFeet };
      }
    }
  }

  return null;
}

/**
 * Selects the crawl leg sequence adapted to the primary motion direction so
 * trailing legs step forward first.
 */
export function selectCrawlLegSequence(command: GaitCommand): readonly LegId[] {
  if (command.vx < -0.25 && Math.abs(command.vx) >= Math.abs(command.vy)) {
    return ["FL", "RL", "FR", "RR"];
  }
  return CRAWL_LEG_SEQUENCE;
}
