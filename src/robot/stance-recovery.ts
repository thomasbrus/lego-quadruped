import { solveRobotBodyPose } from "./body-pose";
import {
  computeWorldFeetForBodyPose,
  estimateStanceCenterPose,
  legDisplacementFromNominal,
  type WalkEnvelope,
} from "./gait-envelope";
import { createGroundedFeetExcept } from "./leg-helpers";
import { analyzeRobotStability } from "./stability";
import {
  LEG_IDS,
  type BodyPose,
  type LegId,
  type RobotConfig,
  type Vec3,
} from "./types";

/**
 * Maximum horizontal foot error (studs) from the nominal rectangle before the
 * stance is considered out of square and needs single-leg recovery steps.
 */
export const STANCE_SQUARE_TOLERANCE_STUDS = 0.25;

export interface StanceSquareAnalysis {
  readonly isSquare: boolean;
  readonly maxErrorStuds: number;
  readonly errorsByLeg: Record<LegId, number>;
  readonly centerPose: BodyPose;
  readonly nominalFeet: Record<LegId, Vec3>;
}

export interface RecoveryFootStepPlan {
  readonly swingBodyPose: BodyPose;
  readonly landingFoot: Vec3;
  readonly liftedStartFoot: Vec3;
  readonly liftedTargetFoot: Vec3;
}

/**
 * Evaluates how close the 4 world feet are to the nominal standing rectangle
 * centered at `referencePose` (or the feet's own planar centroid and heading).
 */
export function analyzeStanceSquareness(
  config: RobotConfig,
  worldFeet: Record<LegId, Vec3>,
  options?: {
    referencePose?: BodyPose;
    toleranceStuds?: number;
  }
): StanceSquareAnalysis {
  const tolerance = options?.toleranceStuds ?? STANCE_SQUARE_TOLERANCE_STUDS;
  const centerPose =
    options?.referencePose ??
    estimateStanceCenterPose(worldFeet, config.body.nominalHeight);
  const nominalFeet = computeWorldFeetForBodyPose(config, centerPose);

  const errorsByLeg = {} as Record<LegId, number>;
  let maxErrorStuds = 0;

  for (const id of LEG_IDS) {
    const err = legDisplacementFromNominal(worldFeet[id], nominalFeet[id]);
    errorsByLeg[id] = err;
    if (err > maxErrorStuds) {
      maxErrorStuds = err;
    }
  }

  return {
    isSquare: maxErrorStuds <= tolerance,
    maxErrorStuds,
    errorsByLeg,
    centerPose,
    nominalFeet,
  };
}

export function isStanceSquare(
  config: RobotConfig,
  worldFeet: Record<LegId, Vec3>,
  toleranceStuds = STANCE_SQUARE_TOLERANCE_STUDS
): boolean {
  return analyzeStanceSquareness(config, worldFeet, { toleranceStuds })
    .isSquare;
}

/**
 * Picks the leg farthest from its target nominal foothold (above `toleranceStuds`)
 * so recovery immediately improves the remaining 3-foot support triangles.
 */
export function selectNextRecoveryLeg(
  worldFeet: Record<LegId, Vec3>,
  targetFeet: Record<LegId, Vec3>,
  toleranceStuds = STANCE_SQUARE_TOLERANCE_STUDS,
  excludeLegs?: ReadonlySet<LegId>
): LegId | null {
  let bestLeg: LegId | null = null;
  let maxDist = toleranceStuds;

  for (const id of LEG_IDS) {
    if (excludeLegs?.has(id)) continue;
    const dist = legDisplacementFromNominal(worldFeet[id], targetFeet[id]);
    if (dist > maxDist) {
      maxDist = dist;
      bestLeg = id;
    }
  }

  return bestLeg;
}

/**
 * Plans a statically stable single-leg recovery step that lifts `legId`, swings
 * it toward `targetFoot` on the nominal rectangle, and places it down while
 * keeping the body stationary over the 3-foot support triangle.
 */
export function planRecoveryFootStep(
  config: RobotConfig,
  shiftedBodyPose: BodyPose,
  worldFeet: Record<LegId, Vec3>,
  legId: LegId,
  targetFoot: Vec3,
  envelope: WalkEnvelope,
  minSwingMarginStuds = 0.2
): RecoveryFootStepPlan | null {
  const currentFoot = worldFeet[legId];
  const groundedMask = createGroundedFeetExcept([legId]);
  const liftCandidates = [
    envelope.stepHeight,
    Number((envelope.stepHeight * 0.75).toFixed(2)),
    0.8,
    0.6,
    0.4,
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
      const landingFoot: Vec3 = {
        x: currentFoot.x + (targetFoot.x - currentFoot.x) * frac,
        y: currentFoot.y + (targetFoot.y - currentFoot.y) * frac,
        z: config.leg.tireRadius,
      };
      const liftedTargetFoot: Vec3 = {
        x: landingFoot.x,
        y: landingFoot.y,
        z: liftZ,
      };

      const swingSol = solveRobotBodyPose(config, shiftedBodyPose, {
        ...worldFeet,
        [legId]: liftedTargetFoot,
      });
      if (!swingSol.feasible) continue;

      const placeSol = solveRobotBodyPose(config, shiftedBodyPose, {
        ...worldFeet,
        [legId]: landingFoot,
      });
      if (!placeSol.feasible) continue;

      const stability = analyzeRobotStability(config, swingSol, {
        groundedFeet: groundedMask,
      });
      if (stability.marginStuds < minSwingMarginStuds) continue;

      return {
        swingBodyPose: shiftedBodyPose,
        landingFoot,
        liftedStartFoot,
        liftedTargetFoot,
      };
    }
  }

  return null;
}
