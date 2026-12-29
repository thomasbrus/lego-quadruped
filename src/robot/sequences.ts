import {
  computeNominalWorldFeet,
  computeStandingHeightRange,
  createNeutralBodyPose,
  solveRobotBodyPose,
} from "./body-pose";
import { computeWalkEnvelope, computeWeightShiftPose } from "./gait";
import {
  ALL_GROUNDED_FEET,
  cloneWorldFeet,
  createGroundedFeetExcept,
} from "./leg-helpers";
import type { BodyPoseOffset } from "./pose-presets";
import type {
  SequenceDefinition,
  SequenceHubEffects,
} from "./sequence-catalog";
import type {
  BodyPose,
  LegId,
  RobotConfig,
  RobotPoseSolution,
  Vec3,
} from "./types";

export {
  SEQUENCES,
  SEQUENCE_GROUPS,
  getSequenceDefinition,
  type HubLightColor,
  type MatrixExpression,
  type SequenceBodyPoseStep,
  type SequenceDefinition,
  type SequenceGroup,
  type SequenceGroupId,
  type SequenceHubEffects,
  type SequenceId,
  type SequencePawLiftStep,
  type SequenceStepSpec,
  type SoundCue,
} from "./sequence-catalog";

export interface ResolvedSequenceStep {
  readonly index: number;
  readonly totalSteps: number;
  readonly bodyPose: BodyPose;
  readonly worldFeet: Record<LegId, Vec3>;
  readonly groundedFeet: Record<LegId, boolean>;
  readonly solution: RobotPoseSolution;
  readonly holdMs: number;
  readonly speedScale: number;
  readonly effects?: SequenceHubEffects;
}

function resolveBodyPoseOffset(
  config: RobotConfig,
  offset: BodyPoseOffset
): BodyPose {
  const { x, y, z, roll, pitch, yaw } = offset;
  let resolvedZ: number;
  if (z === "min" || z === "max") {
    resolvedZ = computeStandingHeightRange(config)[z];
  } else {
    resolvedZ = config.body.nominalHeight + z;
  }
  return {
    position: { x, y, z: resolvedZ },
    orientation: { roll, pitch, yaw },
  };
}

interface DraftResolvedStep {
  readonly bodyPose: BodyPose;
  readonly worldFeet: Record<LegId, Vec3>;
  readonly groundedFeet: Record<LegId, boolean>;
  readonly solution: RobotPoseSolution;
  readonly holdMs: number;
  readonly speedScale: number;
  readonly effects?: SequenceHubEffects;
}

/**
 * Resolves a declarative `SequenceDefinition` into an ordered list of IK-verified
 * steps. Automatically inserts safe 3-foot weight shifts before paw-lift steps and
 * places lifted paws back down before transitioning to another leg or body pose.
 */
export function resolveSequenceSteps(
  config: RobotConfig,
  sequence: SequenceDefinition,
  baseWorldFeet?: Record<LegId, Vec3>
): ResolvedSequenceStep[] | null {
  const nominalFeet = baseWorldFeet
    ? cloneWorldFeet(baseWorldFeet)
    : computeNominalWorldFeet(config);
  const walkEnvelope = computeWalkEnvelope(config);
  const drafts: DraftResolvedStep[] = [];

  let currentBodyPose = createNeutralBodyPose(config);
  let activeLiftLeg: LegId | null = null;
  let activeShiftPose: BodyPose | null = null;

  const appendPlaceDown = (speedScale: number) => {
    if (!activeLiftLeg || !activeShiftPose) return true;
    const placeSol = solveRobotBodyPose(config, activeShiftPose, nominalFeet);
    if (!placeSol.feasible) return false;
    drafts.push({
      bodyPose: activeShiftPose,
      worldFeet: cloneWorldFeet(nominalFeet),
      groundedFeet: { ...ALL_GROUNDED_FEET },
      solution: placeSol,
      holdMs: 0,
      speedScale,
    });
    currentBodyPose = activeShiftPose;
    activeLiftLeg = null;
    activeShiftPose = null;
    return true;
  };

  for (const step of sequence.steps) {
    const stepSpeed = step.speedScale ?? 1;

    if (step.kind === "body-pose") {
      if (!appendPlaceDown(stepSpeed)) return null;

      const targetPose = resolveBodyPoseOffset(config, step.offset);
      const solution = solveRobotBodyPose(config, targetPose, nominalFeet);
      if (!solution.feasible) return null;

      drafts.push({
        bodyPose: targetPose,
        worldFeet: cloneWorldFeet(nominalFeet),
        groundedFeet: { ...ALL_GROUNDED_FEET },
        solution,
        holdMs: step.holdMs ?? 0,
        speedScale: stepSpeed,
        effects: step.effects,
      });
      currentBodyPose = targetPose;
      continue;
    }

    // Paw-lift step
    if (activeLiftLeg !== step.legId) {
      if (!appendPlaceDown(stepSpeed)) return null;

      const shifted = computeWeightShiftPose(
        config,
        currentBodyPose,
        nominalFeet,
        step.legId,
        walkEnvelope.walkHeight,
        step.liftZ
      );
      if (!shifted) return null;

      drafts.push({
        bodyPose: shifted.bodyPose,
        worldFeet: cloneWorldFeet(nominalFeet),
        groundedFeet: { ...ALL_GROUNDED_FEET },
        solution: shifted.solution,
        holdMs: 0,
        speedScale: stepSpeed,
      });
      currentBodyPose = shifted.bodyPose;
      activeLiftLeg = step.legId;
      activeShiftPose = shifted.bodyPose;
    }

    const shiftPose = activeShiftPose!;
    const baseFoot = nominalFeet[step.legId];
    const reqDx = step.offsetX ?? 0;
    const reqDy = step.offsetY ?? 0;

    let resolvedSolution: RobotPoseSolution | null = null;
    let resolvedFeet: Record<LegId, Vec3> | null = null;

    for (const frac of [1, 0.85, 0.7, 0.55, 0.4, 0]) {
      const candidateFeet = cloneWorldFeet(nominalFeet);
      candidateFeet[step.legId] = {
        x: baseFoot.x + reqDx * frac,
        y: baseFoot.y + reqDy * frac,
        z: config.leg.tireRadius + step.liftZ * (frac === 0 ? 0.65 : 1),
      };
      const sol = solveRobotBodyPose(config, shiftPose, candidateFeet);
      if (sol.feasible) {
        resolvedSolution = sol;
        resolvedFeet = candidateFeet;
        break;
      }
    }

    if (!resolvedSolution || !resolvedFeet) return null;

    drafts.push({
      bodyPose: shiftPose,
      worldFeet: resolvedFeet,
      groundedFeet: createGroundedFeetExcept([step.legId]),
      solution: resolvedSolution,
      holdMs: step.holdMs ?? 0,
      speedScale: stepSpeed,
      effects: step.effects,
    });
  }

  // Ensure a non-looping sequence never ends with a paw in the air
  if (!sequence.loop && activeLiftLeg) {
    if (!appendPlaceDown(1)) return null;
  }

  const totalSteps = drafts.length;
  return drafts.map((draft, index) => ({
    ...draft,
    index,
    totalSteps,
  }));
}
