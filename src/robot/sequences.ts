import {
  computeNominalWorldFeet,
  computeStandingHeightRange,
  createNeutralBodyPose,
  solveRobotBodyPose,
} from "./body-pose";
import { computeWalkEnvelope, computeWeightShiftPose } from "./gait";
import type { BodyPoseOffset } from "./pose-presets";
import {
  LEG_IDS,
  type BodyPose,
  type LegId,
  type RobotConfig,
  type RobotPoseSolution,
  type Vec3,
} from "./types";

export type SequenceGroupId = "greetings" | "moves" | "idle";

export type SequenceId =
  | "wave"
  | "play-bow"
  | "nod-yes"
  | "shake-no"
  | "stretch"
  | "push-ups"
  | "wiggle"
  | "circle-sway"
  | "breathing"
  | "look-around";

export interface HubLightColor {
  readonly h: number;
  readonly s: number;
  readonly v: number;
}

export type MatrixExpression =
  "neutral" | "happy" | "wink" | "sleepy" | "playful" | "alert";

export type SoundCue =
  | "wave-lift"
  | "wave-a"
  | "wave-b"
  | "bark"
  | "wag-left"
  | "wag-right"
  | "nod-down"
  | "nod-up"
  | "nod-confirm"
  | "no-a"
  | "no-b"
  | "no-end"
  | "stretch-out"
  | "yawn"
  | "dip"
  | "lift"
  | "done"
  | "wiggle-left"
  | "wiggle-right"
  | "sway-low"
  | "sway-mid"
  | "sway-high"
  | "inhale"
  | "exhale"
  | "scan-left"
  | "scan-right";

export interface SequenceHubEffects {
  readonly light?:
    | HubLightColor
    | {
        readonly front?: HubLightColor;
        readonly rear?: HubLightColor;
      };
  readonly matrix?: MatrixExpression;
  readonly sound?: SoundCue;
}

export interface SequenceBodyPoseStep {
  readonly kind: "body-pose";
  readonly offset: BodyPoseOffset;
  readonly holdMs?: number;
  readonly speedScale?: number;
  readonly effects?: SequenceHubEffects;
}

export interface SequencePawLiftStep {
  readonly kind: "paw-lift";
  readonly legId: LegId;
  readonly liftZ: number;
  readonly offsetX?: number;
  readonly offsetY?: number;
  readonly holdMs?: number;
  readonly speedScale?: number;
  readonly effects?: SequenceHubEffects;
}

export type SequenceStepSpec = SequenceBodyPoseStep | SequencePawLiftStep;

export interface SequenceDefinition {
  readonly id: SequenceId;
  readonly group: SequenceGroupId;
  readonly loop: boolean;
  readonly steps: readonly SequenceStepSpec[];
}

export interface SequenceGroup {
  readonly id: SequenceGroupId;
  readonly sequences: readonly SequenceDefinition[];
}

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

const NEUTRAL_OFFSET: BodyPoseOffset = {
  x: 0,
  y: 0,
  z: 0,
  roll: 0,
  pitch: 0,
  yaw: 0,
};

const LIGHT_GREEN: HubLightColor = { h: 135, s: 90, v: 90 };
const LIGHT_AMBER: HubLightColor = { h: 36, s: 95, v: 95 };
const LIGHT_CYAN: HubLightColor = { h: 195, s: 85, v: 80 };
const LIGHT_CYAN_DIM: HubLightColor = { h: 195, s: 85, v: 35 };
const LIGHT_MAGENTA: HubLightColor = { h: 310, s: 85, v: 90 };
const LIGHT_BLUE: HubLightColor = { h: 220, s: 90, v: 90 };
const LIGHT_RED: HubLightColor = { h: 0, s: 95, v: 90 };

const ALL_GROUNDED: Record<LegId, boolean> = {
  FL: true,
  FR: true,
  RL: true,
  RR: true,
};

function groundedExcept(legId: LegId): Record<LegId, boolean> {
  return {
    FL: legId !== "FL",
    FR: legId !== "FR",
    RL: legId !== "RL",
    RR: legId !== "RR",
  };
}

export const SEQUENCE_GROUPS: readonly SequenceGroup[] = [
  {
    id: "greetings",
    sequences: [
      {
        id: "wave",
        group: "greetings",
        loop: false,
        steps: [
          {
            kind: "paw-lift",
            legId: "FR",
            liftZ: 1.0,
            offsetX: 0.7,
            offsetY: 0,
            holdMs: 120,
            effects: {
              light: LIGHT_GREEN,
              matrix: "happy",
              sound: "wave-lift",
            },
          },
          {
            kind: "paw-lift",
            legId: "FR",
            liftZ: 1.0,
            offsetX: 0.7,
            offsetY: -0.7,
            holdMs: 140,
            effects: { sound: "wave-a" },
          },
          {
            kind: "paw-lift",
            legId: "FR",
            liftZ: 1.0,
            offsetX: 0.7,
            offsetY: 0.7,
            holdMs: 140,
            effects: { sound: "wave-b" },
          },
          {
            kind: "paw-lift",
            legId: "FR",
            liftZ: 1.0,
            offsetX: 0.7,
            offsetY: -0.7,
            holdMs: 140,
            effects: { sound: "wave-a" },
          },
          {
            kind: "paw-lift",
            legId: "FR",
            liftZ: 1.0,
            offsetX: 0,
            offsetY: 0,
            holdMs: 80,
          },
          {
            kind: "body-pose",
            offset: NEUTRAL_OFFSET,
          },
        ],
      },
      {
        id: "play-bow",
        group: "greetings",
        loop: false,
        steps: [
          {
            kind: "body-pose",
            offset: { x: 0.9, y: 0, z: -0.05, roll: 0, pitch: 5.0, yaw: 0 },
            holdMs: 220,
            effects: { light: LIGHT_AMBER, matrix: "playful", sound: "bark" },
          },
          {
            kind: "body-pose",
            offset: {
              x: 0.6,
              y: 0.6,
              z: 0,
              roll: 0,
              pitch: 2.5,
              yaw: 4,
            },
            holdMs: 140,
            effects: { sound: "wag-left" },
          },
          {
            kind: "body-pose",
            offset: {
              x: 0.6,
              y: -0.6,
              z: 0,
              roll: 0,
              pitch: 2.5,
              yaw: -4,
            },
            holdMs: 140,
            effects: { sound: "wag-right" },
          },
          {
            kind: "body-pose",
            offset: {
              x: 0.6,
              y: 0.6,
              z: 0,
              roll: 0,
              pitch: 2.5,
              yaw: 4,
            },
            holdMs: 140,
            effects: { sound: "wag-left" },
          },
          {
            kind: "body-pose",
            offset: NEUTRAL_OFFSET,
          },
        ],
      },
      {
        id: "nod-yes",
        group: "greetings",
        loop: false,
        steps: [
          {
            kind: "body-pose",
            offset: { x: 0, y: 0, z: 0, roll: 0, pitch: 3.0, yaw: 0 },
            holdMs: 130,
            effects: { light: LIGHT_GREEN, matrix: "happy", sound: "nod-down" },
          },
          {
            kind: "body-pose",
            offset: { x: 0, y: 0, z: 0, roll: 0, pitch: -2.5, yaw: 0 },
            holdMs: 130,
            effects: { sound: "nod-up" },
          },
          {
            kind: "body-pose",
            offset: { x: 0, y: 0, z: 0, roll: 0, pitch: 3.0, yaw: 0 },
            holdMs: 160,
            effects: { sound: "nod-confirm" },
          },
          {
            kind: "body-pose",
            offset: NEUTRAL_OFFSET,
          },
        ],
      },
      {
        id: "shake-no",
        group: "greetings",
        loop: false,
        steps: [
          {
            kind: "body-pose",
            offset: { x: 0, y: 0, z: 0, roll: 0, pitch: 0, yaw: 9 },
            holdMs: 130,
            effects: { light: LIGHT_RED, matrix: "alert", sound: "no-a" },
          },
          {
            kind: "body-pose",
            offset: { x: 0, y: 0, z: 0, roll: 0, pitch: 0, yaw: -9 },
            holdMs: 130,
            effects: { sound: "no-b" },
          },
          {
            kind: "body-pose",
            offset: { x: 0, y: 0, z: 0, roll: 0, pitch: 0, yaw: 9 },
            holdMs: 160,
            effects: { sound: "no-end" },
          },
          {
            kind: "body-pose",
            offset: NEUTRAL_OFFSET,
          },
        ],
      },
    ],
  },
  {
    id: "moves",
    sequences: [
      {
        id: "stretch",
        group: "moves",
        loop: false,
        steps: [
          {
            kind: "body-pose",
            offset: { x: 0.96, y: 0, z: -0.05, roll: 0, pitch: 5.0, yaw: 0 },
            holdMs: 700,
            speedScale: 0.65,
            effects: {
              light: LIGHT_CYAN,
              matrix: "sleepy",
              sound: "stretch-out",
            },
          },
          {
            kind: "body-pose",
            offset: { x: -0.96, y: 0, z: -0.05, roll: 0, pitch: -5.0, yaw: 0 },
            holdMs: 700,
            speedScale: 0.65,
            effects: { light: LIGHT_BLUE, matrix: "sleepy", sound: "yawn" },
          },
          {
            kind: "body-pose",
            offset: NEUTRAL_OFFSET,
            speedScale: 0.8,
          },
        ],
      },
      {
        id: "push-ups",
        group: "moves",
        loop: false,
        steps: [
          {
            kind: "body-pose",
            offset: { x: 0, y: 0, z: "min", roll: 0, pitch: 0, yaw: 0 },
            holdMs: 140,
            effects: { light: LIGHT_AMBER, matrix: "alert", sound: "dip" },
          },
          {
            kind: "body-pose",
            offset: { x: 0, y: 0, z: "max", roll: 0, pitch: 0, yaw: 0 },
            holdMs: 140,
            effects: { light: LIGHT_GREEN, sound: "lift" },
          },
          {
            kind: "body-pose",
            offset: { x: 0, y: 0, z: "min", roll: 0, pitch: 0, yaw: 0 },
            holdMs: 140,
            effects: { light: LIGHT_AMBER, sound: "dip" },
          },
          {
            kind: "body-pose",
            offset: { x: 0, y: 0, z: "max", roll: 0, pitch: 0, yaw: 0 },
            holdMs: 140,
            effects: { light: LIGHT_GREEN, sound: "lift" },
          },
          {
            kind: "body-pose",
            offset: { x: 0, y: 0, z: "min", roll: 0, pitch: 0, yaw: 0 },
            holdMs: 140,
            effects: { light: LIGHT_AMBER, sound: "dip" },
          },
          {
            kind: "body-pose",
            offset: NEUTRAL_OFFSET,
            effects: { light: LIGHT_GREEN, matrix: "happy", sound: "done" },
          },
        ],
      },
      {
        id: "wiggle",
        group: "moves",
        loop: false,
        steps: [
          {
            kind: "body-pose",
            offset: { x: 0, y: 1.5, z: -0.1, roll: -5.5, pitch: 0, yaw: 0 },
            holdMs: 120,
            effects: {
              light: LIGHT_MAGENTA,
              matrix: "playful",
              sound: "wiggle-left",
            },
          },
          {
            kind: "body-pose",
            offset: { x: 0, y: -1.5, z: -0.1, roll: 5.5, pitch: 0, yaw: 0 },
            holdMs: 120,
            effects: { light: LIGHT_CYAN, sound: "wiggle-right" },
          },
          {
            kind: "body-pose",
            offset: { x: 0, y: 1.5, z: -0.1, roll: -5.5, pitch: 0, yaw: 0 },
            holdMs: 120,
            effects: { light: LIGHT_MAGENTA, sound: "wiggle-left" },
          },
          {
            kind: "body-pose",
            offset: { x: 0, y: -1.5, z: -0.1, roll: 5.5, pitch: 0, yaw: 0 },
            holdMs: 120,
            effects: { light: LIGHT_CYAN, sound: "wiggle-right" },
          },
          {
            kind: "body-pose",
            offset: NEUTRAL_OFFSET,
          },
        ],
      },
      {
        id: "circle-sway",
        group: "moves",
        loop: false,
        steps: [
          {
            kind: "body-pose",
            offset: { x: 1.5, y: 0, z: 0, roll: 0, pitch: 1.5, yaw: 0 },
            holdMs: 100,
            effects: {
              light: LIGHT_CYAN,
              matrix: "playful",
              sound: "sway-low",
            },
          },
          {
            kind: "body-pose",
            offset: { x: 0, y: -2.0, z: -0.1, roll: 3.5, pitch: 0, yaw: 0 },
            holdMs: 100,
            effects: { light: LIGHT_MAGENTA, sound: "sway-mid" },
          },
          {
            kind: "body-pose",
            offset: { x: -1.5, y: 0, z: 0, roll: 0, pitch: -1.5, yaw: 0 },
            holdMs: 100,
            effects: { light: LIGHT_AMBER, sound: "sway-high" },
          },
          {
            kind: "body-pose",
            offset: { x: 0, y: 2.0, z: -0.1, roll: -3.5, pitch: 0, yaw: 0 },
            holdMs: 100,
            effects: { light: LIGHT_GREEN, sound: "sway-mid" },
          },
          {
            kind: "body-pose",
            offset: NEUTRAL_OFFSET,
            effects: { sound: "sway-low" },
          },
        ],
      },
    ],
  },
  {
    id: "idle",
    sequences: [
      {
        id: "breathing",
        group: "idle",
        loop: true,
        steps: [
          {
            kind: "body-pose",
            offset: { x: 0, y: 0, z: 0.45, roll: 0, pitch: -0.6, yaw: 0 },
            holdMs: 450,
            speedScale: 0.4,
            effects: { light: LIGHT_CYAN, matrix: "neutral", sound: "inhale" },
          },
          {
            kind: "body-pose",
            offset: { x: 0, y: 0, z: -0.35, roll: 0, pitch: 0.4, yaw: 0 },
            holdMs: 450,
            speedScale: 0.4,
            effects: {
              light: LIGHT_CYAN_DIM,
              matrix: "neutral",
              sound: "exhale",
            },
          },
        ],
      },
      {
        id: "look-around",
        group: "idle",
        loop: true,
        steps: [
          {
            kind: "body-pose",
            offset: { x: -0.4, y: -0.8, z: 0.15, roll: 0, pitch: -2.5, yaw: 7 },
            holdMs: 650,
            speedScale: 0.55,
            effects: { light: LIGHT_BLUE, matrix: "wink", sound: "scan-left" },
          },
          {
            kind: "body-pose",
            offset: { x: -0.4, y: 0.8, z: 0.15, roll: 0, pitch: -2.5, yaw: -7 },
            holdMs: 650,
            speedScale: 0.55,
            effects: { light: LIGHT_CYAN, matrix: "wink", sound: "scan-right" },
          },
        ],
      },
    ],
  },
];

export const SEQUENCES: readonly SequenceDefinition[] = SEQUENCE_GROUPS.flatMap(
  (group) => group.sequences
);

export function getSequenceDefinition(
  id: SequenceId
): SequenceDefinition | undefined {
  return SEQUENCES.find((sequence) => sequence.id === id);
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

function cloneFeet(feet: Record<LegId, Vec3>): Record<LegId, Vec3> {
  const copy = {} as Record<LegId, Vec3>;
  for (const id of LEG_IDS) {
    copy[id] = { ...feet[id] };
  }
  return copy;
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
    ? cloneFeet(baseWorldFeet)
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
      worldFeet: cloneFeet(nominalFeet),
      groundedFeet: { ...ALL_GROUNDED },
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
        worldFeet: cloneFeet(nominalFeet),
        groundedFeet: { ...ALL_GROUNDED },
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
        worldFeet: cloneFeet(nominalFeet),
        groundedFeet: { ...ALL_GROUNDED },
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
      const candidateFeet = cloneFeet(nominalFeet);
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
      groundedFeet: groundedExcept(step.legId),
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
