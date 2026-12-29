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
 * Plans a steady-state staggered symmetric crawl step for `legId`:
 * while `legId` swings forward to `+halfStride` ahead of the post-swing body,
 * the body glides smoothly forward by `1/4` of a full stride (keeping the CoM
 * strictly inside the 3-foot stance triangle) so all 4 legs remain evenly
 * staggered across `-halfStride .. +halfStride`.
 */
export function computeNextFootholdWorld(
  config: RobotConfig,
  shiftedBodyPose: BodyPose,
  worldFeet: Record<LegId, Vec3>,
  legId: LegId,
  command: GaitCommand,
  envelope: WalkEnvelope,
  minSwingMarginStuds = 0.35
): {
  swingBodyPose: BodyPose;
  landingFoot: Vec3;
  liftedStartFoot: Vec3;
  liftedTargetFoot: Vec3;
} | null {
  const vx = clamp(command.vx, -1, 1);
  const vy = clamp(command.vy, -1, 1);
  const yawRate = clamp(command.yawRate, -1, 1);

  const yawRad = degToRad(shiftedBodyPose.orientation.yaw);
  const cosY = Math.cos(yawRad);
  const sinY = Math.sin(yawRad);

  const halfDxLocal = vx * envelope.stepLengthX * 0.75;
  const halfDyLocal = vy * envelope.stepLengthY * 0.75;
  const halfDYawDeg = yawRate * envelope.stepYawDeg * 0.75;

  // Body advances 1/4 of a full stride (= 0.5 * halfStride) per leg swing
  const bodyDxLocal = halfDxLocal * 0.5;
  const bodyDyLocal = halfDyLocal * 0.5;
  const bodyDYawDeg = halfDYawDeg * 0.5;

  const groundedMask: Record<LegId, boolean> = {
    FL: legId !== "FL",
    FR: legId !== "FR",
    RL: legId !== "RL",
    RR: legId !== "RR",
  };

  const currentFoot = worldFeet[legId];
  const liftCandidates = [
    envelope.stepHeight,
    Number((envelope.stepHeight * 0.75).toFixed(2)),
    0.8,
    0.6,
  ];

  for (const liftHeight of liftCandidates) {
    const liftZ = config.leg.tireRadius + liftHeight;
    const liftedStartFoot: Vec3 = {
      x: currentFoot.x,
      y: currentFoot.y,
      z: liftZ,
    };
    if (
      !solveRobotBodyPose(config, shiftedBodyPose, {
        ...worldFeet,
        [legId]: liftedStartFoot,
      }).feasible
    ) {
      continue;
    }

    for (const frac of [1, 0.85, 0.7, 0.55, 0.4, 0.25]) {
      // Try advancing the body smoothly during swing; scale back body glide if
      // needed to preserve the 3-foot stability margin and stance leg reach.
      for (const bodyFrac of [1, 0.75, 0.5, 0.25, 0]) {
        const bf = frac * bodyFrac;
        const swingBodyPose: BodyPose = {
          position: {
            x:
              shiftedBodyPose.position.x +
              (bodyDxLocal * cosY - bodyDyLocal * sinY) * bf,
            y:
              shiftedBodyPose.position.y +
              (bodyDxLocal * sinY + bodyDyLocal * cosY) * bf,
            z: shiftedBodyPose.position.z,
          },
          orientation: {
            roll: shiftedBodyPose.orientation.roll,
            pitch: shiftedBodyPose.orientation.pitch,
            yaw: shiftedBodyPose.orientation.yaw + bodyDYawDeg * bf,
          },
        };

        // Place the swinging leg at `+halfStride` ahead of `swingBodyPose`
        const swingYawRad = degToRad(swingBodyPose.orientation.yaw);
        const swingCos = Math.cos(swingYawRad);
        const swingSin = Math.sin(swingYawRad);
        const footLeadPose: BodyPose = {
          position: {
            x:
              swingBodyPose.position.x +
              (halfDxLocal * swingCos - halfDyLocal * swingSin) * frac,
            y:
              swingBodyPose.position.y +
              (halfDxLocal * swingSin + halfDyLocal * swingCos) * frac,
            z: swingBodyPose.position.z,
          },
          orientation: {
            roll: 0,
            pitch: 0,
            yaw: swingBodyPose.orientation.yaw + halfDYawDeg * frac,
          },
        };
        const landingFoot = computeWorldFeetForBodyPose(config, footLeadPose)[
          legId
        ];
        const liftedTargetFoot: Vec3 = {
          x: landingFoot.x,
          y: landingFoot.y,
          z: liftZ,
        };

        const swingSol = solveRobotBodyPose(config, swingBodyPose, {
          ...worldFeet,
          [legId]: liftedTargetFoot,
        });
        if (!swingSol.feasible) continue;

        const placeSol = solveRobotBodyPose(config, swingBodyPose, {
          ...worldFeet,
          [legId]: landingFoot,
        });
        if (!placeSol.feasible) continue;

        if (bodyFrac > 0) {
          const stability = analyzeRobotStability(config, swingSol, {
            groundedFeet: groundedMask,
          });
          if (stability.marginStuds < minSwingMarginStuds) continue;
        }

        return {
          swingBodyPose,
          landingFoot,
          liftedStartFoot,
          liftedTargetFoot,
        };
      }
    }
  }

  return null;
}

/**
 * Plans a full symmetric trot half-cycle for a diagonal leg pair:
 * while the lifted pair swings forward to `+halfStride` ahead of the body,
 * the body glides forward so the grounded stance pair sweeps smoothly from
 * ahead of the body (`+halfStride`) all the way behind it (`-halfStride`).
 */
export function computeTrotPairFootholds(
  config: RobotConfig,
  currentBodyPose: BodyPose,
  worldFeet: Record<LegId, Vec3>,
  pair: DiagonalPair,
  command: GaitCommand,
  envelope: WalkEnvelope
): {
  swingBodyPose: BodyPose;
  landingFeet: Record<LegId, Vec3>;
  liftedStartFeet: Record<LegId, Vec3>;
  liftedTargetFeet: Record<LegId, Vec3>;
} | null {
  const vx = clamp(command.vx, -1, 1);
  const vy = clamp(command.vy, -1, 1);
  const yawRate = clamp(command.yawRate, -1, 1);

  const yawRad = degToRad(currentBodyPose.orientation.yaw);
  const cosY = Math.cos(yawRad);
  const sinY = Math.sin(yawRad);

  const [legA, legB] = pair;
  const stancePair = LEG_IDS.filter((id) => id !== legA && id !== legB);
  const [stanceA, stanceB] = stancePair as [LegId, LegId];

  // Measure the stance pair's midpoint relative to the body so the body sweeps
  // from whatever stance lead it currently has (0 on first step, +half on steady-state)
  // all the way to -half behind the body.
  const stanceMidX = (worldFeet[stanceA].x + worldFeet[stanceB].x) / 2;
  const stanceMidY = (worldFeet[stanceA].y + worldFeet[stanceB].y) / 2;

  const halfDxLocal = vx * envelope.stepLengthX * 0.75;
  const halfDyLocal = vy * envelope.stepLengthY * 0.75;
  const halfDYawDeg = yawRate * envelope.stepYawDeg * 0.75;

  const liftCandidates = [
    envelope.stepHeight,
    Number((envelope.stepHeight * 0.75).toFixed(2)),
    0.8,
    0.6,
  ];
  const minNextLiftZ = config.leg.tireRadius + 0.6;

  for (const liftHeight of liftCandidates) {
    const liftZ = config.leg.tireRadius + liftHeight;
    const liftedStartFeet: Record<LegId, Vec3> = {
      ...worldFeet,
      [legA]: { x: worldFeet[legA].x, y: worldFeet[legA].y, z: liftZ },
      [legB]: { x: worldFeet[legB].x, y: worldFeet[legB].y, z: liftZ },
    };
    if (
      !solveRobotBodyPose(config, currentBodyPose, liftedStartFeet).feasible
    ) {
      continue;
    }

    for (const frac of [1, 0.85, 0.7, 0.55, 0.4, 0.25, 0]) {
      const leadX = (halfDxLocal * cosY - halfDyLocal * sinY) * frac;
      const leadY = (halfDxLocal * sinY + halfDyLocal * cosY) * frac;
      const leadYaw = halfDYawDeg * frac;

      // Advance body to `+halfStride` past the grounded stance midpoint
      // (so the stance pair ends at `-halfStride` behind the body).
      // When `frac === 0`, stay at `currentBodyPose` to square up staggered feet in place.
      const swingBodyPose: BodyPose =
        frac === 0
          ? currentBodyPose
          : {
              position: {
                x: stanceMidX + leadX,
                y: stanceMidY + leadY,
                z: currentBodyPose.position.z,
              },
              orientation: {
                roll: currentBodyPose.orientation.roll,
                pitch: currentBodyPose.orientation.pitch,
                yaw: currentBodyPose.orientation.yaw + leadYaw,
              },
            };

      // Place the swinging diagonal pair at `+halfStride` ahead of `swingBodyPose`
      const swingYawRad = degToRad(swingBodyPose.orientation.yaw);
      const swingCos = Math.cos(swingYawRad);
      const swingSin = Math.sin(swingYawRad);
      const footLeadPose: BodyPose = {
        position: {
          x:
            swingBodyPose.position.x +
            (halfDxLocal * swingCos - halfDyLocal * swingSin) * frac,
          y:
            swingBodyPose.position.y +
            (halfDxLocal * swingSin + halfDyLocal * swingCos) * frac,
          z: swingBodyPose.position.z,
        },
        orientation: {
          roll: 0,
          pitch: 0,
          yaw: swingBodyPose.orientation.yaw + leadYaw,
        },
      };
      const targetFeet = computeWorldFeetForBodyPose(config, footLeadPose);

      const landingA = targetFeet[legA];
      const landingB = targetFeet[legB];
      const bodyMove = Math.hypot(
        swingBodyPose.position.x - currentBodyPose.position.x,
        swingBodyPose.position.y - currentBodyPose.position.y
      );
      const yawMove = Math.abs(
        swingBodyPose.orientation.yaw - currentBodyPose.orientation.yaw
      );
      const moveA = Math.hypot(
        landingA.x - worldFeet[legA].x,
        landingA.y - worldFeet[legA].y
      );
      const moveB = Math.hypot(
        landingB.x - worldFeet[legB].x,
        landingB.y - worldFeet[legB].y
      );
      if (bodyMove < 0.1 && yawMove < 0.5 && moveA < 0.15 && moveB < 0.15) {
        continue;
      }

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
      // Ensure the grounded stance pair remains liftable at the end of this
      // half-cycle so staggered transitions (e.g. crawl -> trot) never drag a
      // trailing leg out of its lift envelope.
      const nextLiftFeet: Record<LegId, Vec3> = {
        ...landingFeet,
        [stanceA]: {
          x: landingFeet[stanceA].x,
          y: landingFeet[stanceA].y,
          z: minNextLiftZ,
        },
        [stanceB]: {
          x: landingFeet[stanceB].x,
          y: landingFeet[stanceB].y,
          z: minNextLiftZ,
        },
      };

      const checkSwing = solveRobotBodyPose(
        config,
        swingBodyPose,
        liftedTargetFeet
      );
      const checkPlace = solveRobotBodyPose(config, swingBodyPose, landingFeet);
      const checkNextLift = solveRobotBodyPose(
        config,
        swingBodyPose,
        nextLiftFeet
      );

      if (
        checkSwing.feasible &&
        checkPlace.feasible &&
        checkNextLift.feasible
      ) {
        return {
          swingBodyPose,
          landingFeet,
          liftedStartFeet,
          liftedTargetFeet,
        };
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

function legDisplacementFromNominal(actual: Vec3, nominal: Vec3): number {
  return Math.hypot(actual.x - nominal.x, actual.y - nominal.y);
}

/**
 * Picks the index in `sequence` whose leg is currently farthest from its nominal
 * stance position so Crawl self-heals immediately from any staggered start.
 */
export function selectInitialCrawlLegIndex(
  config: RobotConfig,
  worldFeet: Record<LegId, Vec3>,
  bodyPose: BodyPose,
  sequence: readonly LegId[]
): number {
  const nominal = computeWorldFeetForBodyPose(config, bodyPose);
  let bestIndex = 0;
  let maxDist = 0.3;
  for (let i = 0; i < sequence.length; i++) {
    const id = sequence[i]!;
    const dist = legDisplacementFromNominal(worldFeet[id], nominal[id]);
    if (dist > maxDist) {
      maxDist = dist;
      bestIndex = i;
    }
  }
  return bestIndex;
}

/**
 * Picks the diagonal pair in `TROT_DIAGONAL_PAIRS` that is currently farthest
 * from its nominal stance positions so Trot lifts the most-stretched pair first.
 */
export function selectInitialTrotPairIndex(
  config: RobotConfig,
  worldFeet: Record<LegId, Vec3>,
  bodyPose: BodyPose
): number {
  const nominal = computeWorldFeetForBodyPose(config, bodyPose);
  let bestIndex = 0;
  let bestScore = -1;
  for (let i = 0; i < TROT_DIAGONAL_PAIRS.length; i++) {
    const [legA, legB] = TROT_DIAGONAL_PAIRS[i]!;
    const score =
      legDisplacementFromNominal(worldFeet[legA], nominal[legA]) +
      legDisplacementFromNominal(worldFeet[legB], nominal[legB]);
    if (score > bestScore + 1e-4) {
      bestScore = score;
      bestIndex = i;
    }
  }
  return bestIndex;
}
