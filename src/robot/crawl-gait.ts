import { solveRobotBodyPose } from "./body-pose";
import {
  CRAWL_LEG_SEQUENCE,
  buildLiftCandidates,
  computeWorldFeetForBodyPose,
  estimateStanceCenterPose,
  legDisplacementFromNominal,
  type GaitCommand,
  type WalkEnvelope,
} from "./gait-envelope";
import { createGroundedFeetExcept } from "./leg-helpers";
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

/**
 * Default target static stability margin (studs) inside the 3-foot support
 * triangle before lifting a crawl leg. Balances level stability (~13 mm at
 * 1.65 studs) against moderate lateral body sway.
 */
export const DEFAULT_CRAWL_TARGET_MARGIN_STUDS = 1.65;

/**
 * Default minimum static stability margin (studs) preserved throughout the
 * crawl swing phase (during body glide and next-leg lateral pre-shift).
 */
export const DEFAULT_CRAWL_MIN_SWING_MARGIN_STUDS = 1.25;

export interface CrawlFootholdOptions {
  /**
   * Next leg in the crawl sequence. When provided, the body gently pre-shifts
   * laterally toward the upcoming 3-foot support triangle during swing while
   * staying safely inside the current support triangle.
   */
  readonly nextLegId?: LegId;
}

/**
 * Computes a feasible body pose that places the robot's CoM well inside the
 * 3-foot support triangle opposite `liftLegId` (`margin >= targetMarginStuds`),
 * minimizing excess body displacement from `currentBodyPose`.
 */
export function computeWeightShiftPose(
  config: RobotConfig,
  currentBodyPose: BodyPose,
  worldFeet: Record<LegId, Vec3>,
  liftLegId: LegId,
  walkHeight: number,
  stepHeight = 1.0,
  targetMarginStuds = DEFAULT_CRAWL_TARGET_MARGIN_STUDS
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
  const groundedMask = createGroundedFeetExcept([liftLegId]);
  const liftCandidates = buildLiftCandidates(stepHeight, 0.6);

  const evaluateCandidate = (
    pose: BodyPose
  ): {
    bodyPose: BodyPose;
    solution: RobotPoseSolution;
    marginStuds: number;
    achievableLift: number;
  } | null => {
    const solution = solveRobotBodyPose(config, pose, worldFeet);
    if (!solution.feasible) return null;

    let achievableLift: number | null = null;
    for (const dz of liftCandidates) {
      if (
        solveRobotBodyPose(config, pose, {
          ...worldFeet,
          [liftLegId]: {
            ...worldFeet[liftLegId],
            z: config.leg.tireRadius + dz,
          },
        }).feasible
      ) {
        achievableLift = dz;
        break;
      }
    }
    if (achievableLift === null) return null;

    const stability = analyzeRobotStability(config, solution, {
      groundedFeet: groundedMask,
    });
    return {
      bodyPose: pose,
      solution,
      marginStuds: stability.marginStuds,
      achievableLift,
    };
  };

  // First check if the current body pose (at walkHeight) is already inside the
  // 3-foot triangle with full target lift clearance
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
  if (
    currentEval &&
    currentEval.marginStuds >= targetMarginStuds &&
    currentEval.achievableLift >= stepHeight - 1e-6
  ) {
    return {
      bodyPose: currentEval.bodyPose,
      solution: currentEval.solution,
      marginStuds: currentEval.marginStuds,
      alreadyStable: true,
    };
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
    achievableLift: number;
    dist: number;
  } | null = null;
  let bestFallback: {
    bodyPose: BodyPose;
    solution: RobotPoseSolution;
    marginStuds: number;
    achievableLift: number;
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

        if (
          !bestFallback ||
          evaluated.marginStuds > bestFallback.marginStuds + 0.05 ||
          (Math.abs(evaluated.marginStuds - bestFallback.marginStuds) <= 0.05 &&
            evaluated.achievableLift > bestFallback.achievableLift)
        ) {
          bestFallback = evaluated;
        }

        if (evaluated.marginStuds >= targetMarginStuds) {
          const dist = Math.hypot(
            candidatePose.position.x - currentAtWalkHeight.position.x,
            candidatePose.position.y - currentAtWalkHeight.position.y
          );
          if (
            !bestMeetingTarget ||
            evaluated.achievableLift >
              bestMeetingTarget.achievableLift + 0.05 ||
            (Math.abs(
              evaluated.achievableLift - bestMeetingTarget.achievableLift
            ) <= 0.05 &&
              dist < bestMeetingTarget.dist)
          ) {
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
      alreadyStable: bestMeetingTarget.dist < 1e-4,
    };
  }

  return bestFallback
    ? {
        bodyPose: bestFallback.bodyPose,
        solution: bestFallback.solution,
        marginStuds: bestFallback.marginStuds,
        alreadyStable: false,
      }
    : null;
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
  minSwingMarginStuds = DEFAULT_CRAWL_MIN_SWING_MARGIN_STUDS,
  options: CrawlFootholdOptions = {}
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

  const groundedMask = createGroundedFeetExcept([legId]);
  const currentFoot = worldFeet[legId];
  const liftCandidates = buildLiftCandidates(envelope.stepHeight, 0.6);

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

        // Pre-shift laterally toward the upcoming leg's support triangle while
        // preserving full reachability and current 3-foot stability margin.
        let finalSwingBodyPose = swingBodyPose;
        const nextLegId = options.nextLegId;
        if (nextLegId && nextLegId !== legId) {
          const postLandFeet: Record<LegId, Vec3> = {
            ...worldFeet,
            [legId]: landingFoot,
          };
          const nextStanceIds = LEG_IDS.filter((id) => id !== nextLegId);
          const { center: nextIncenter } = computeTriangleIncenter(
            {
              x: postLandFeet[nextStanceIds[0]!].x,
              y: postLandFeet[nextStanceIds[0]!].y,
            },
            {
              x: postLandFeet[nextStanceIds[1]!].x,
              y: postLandFeet[nextStanceIds[1]!].y,
            },
            {
              x: postLandFeet[nextStanceIds[2]!].x,
              y: postLandFeet[nextStanceIds[2]!].y,
            }
          );

          const dxNext = nextIncenter.x - swingBodyPose.position.x;
          const dyNext = nextIncenter.y - swingBodyPose.position.y;
          const localDyNext = -dxNext * swingSin + dyNext * swingCos;

          if (Math.abs(localDyNext) > 0.15) {
            for (const preFrac of [0.6, 0.4, 0.2, 0.1, 0.05]) {
              const preDy = localDyNext * preFrac;
              const candidateBody: BodyPose = {
                position: {
                  x: swingBodyPose.position.x - preDy * swingSin,
                  y: swingBodyPose.position.y + preDy * swingCos,
                  z: swingBodyPose.position.z,
                },
                orientation: swingBodyPose.orientation,
              };
              const preSwingSol = solveRobotBodyPose(config, candidateBody, {
                ...worldFeet,
                [legId]: liftedTargetFoot,
              });
              if (!preSwingSol.feasible) continue;

              const prePlaceSol = solveRobotBodyPose(config, candidateBody, {
                ...worldFeet,
                [legId]: landingFoot,
              });
              if (!prePlaceSol.feasible) continue;

              const preStability = analyzeRobotStability(config, preSwingSol, {
                groundedFeet: groundedMask,
              });
              if (preStability.marginStuds < minSwingMarginStuds) continue;

              finalSwingBodyPose = candidateBody;
              break;
            }
          }
        }

        return {
          swingBodyPose: finalSwingBodyPose,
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
 * Selects the crawl leg sequence adapted to the primary motion direction so
 * trailing legs step forward first.
 */
export function selectCrawlLegSequence(command: GaitCommand): readonly LegId[] {
  if (command.vx < -0.25 && Math.abs(command.vx) >= Math.abs(command.vy)) {
    return ["FL", "RL", "FR", "RR"];
  }
  return CRAWL_LEG_SEQUENCE;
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
