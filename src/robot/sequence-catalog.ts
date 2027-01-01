import type { BodyPoseOffset } from "./pose-presets";
import type { LegId } from "./types";

export type SequenceGroupId = "greetings" | "moves" | "idle";

export type SequenceId =
  | "wave"
  | "handshake"
  | "nod-yes"
  | "shake-no"
  | "stretch"
  | "push-ups"
  | "wiggle"
  | "square-sway"
  | "orbit"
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
  | "handshake-offer"
  | "handshake-down"
  | "handshake-up"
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
  readonly liftZ: number | "max";
  readonly offsetX?: number;
  readonly offsetY?: number;
  readonly bodyOffset?: BodyPoseOffset;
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

const NEUTRAL_OFFSET: BodyPoseOffset = {
  x: 0,
  y: 0,
  z: 0,
  roll: 0,
  pitch: 0,
  yaw: 0,
};

const PAW_LIFT_BODY_OFFSET: BodyPoseOffset = {
  x: -0.8,
  y: -2.4,
  z: 0.8,
  roll: 0,
  pitch: 0,
  yaw: 0,
};

const HANDSHAKE_BACK_OFFSET: BodyPoseOffset = {
  x: -2.4,
  y: -1.2,
  z: 0.4,
  roll: 0,
  pitch: 0,
  yaw: 0,
};

const HANDSHAKE_FORWARD_OFFSET: BodyPoseOffset = {
  x: 0,
  y: -2.0,
  z: 0.8,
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

function createOrbitSteps(): readonly SequenceBodyPoseStep[] {
  const orbitLights = [
    LIGHT_CYAN,
    LIGHT_MAGENTA,
    LIGHT_AMBER,
    LIGHT_GREEN,
  ] as const;
  const orbitSounds: readonly SoundCue[] = [
    "sway-low",
    "sway-mid",
    "sway-high",
    "sway-mid",
  ];
  const waypointCount = 16;
  const steps: SequenceBodyPoseStep[] = [];

  for (let i = 0; i < waypointCount; i++) {
    const phase = (i * Math.PI) / 4;
    const quarterIndex = i % 4 === 0 ? (i / 4) % 4 : -1;
    steps.push({
      kind: "body-pose",
      offset: {
        x: Math.sin(phase) * 0.52,
        y: Math.cos(phase) * 0.85,
        z: Math.sin(phase * 2) * 0.3,
        roll: Math.cos(phase) * 2.1,
        pitch: Math.sin(phase) * 1.2,
        yaw: Math.sin(phase * 1.4) * 3.4,
      },
      holdMs: 0,
      ...(quarterIndex >= 0
        ? {
            effects: {
              light: orbitLights[quarterIndex],
              ...(i === 0 ? { matrix: "playful" as const } : {}),
              sound: orbitSounds[quarterIndex],
            },
          }
        : {}),
    });
  }

  steps.push({
    kind: "body-pose",
    offset: NEUTRAL_OFFSET,
    effects: { sound: "sway-low" },
  });

  return steps;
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
            kind: "body-pose",
            offset: PAW_LIFT_BODY_OFFSET,
            holdMs: 140,
            speedScale: 0.75,
            effects: {
              light: LIGHT_GREEN,
              matrix: "happy",
            },
          },
          {
            kind: "paw-lift",
            legId: "FL",
            liftZ: "max",
            offsetX: -0.8,
            offsetY: -2.4,
            holdMs: 120,
            effects: {
              sound: "wave-lift",
            },
          },
          {
            kind: "paw-lift",
            legId: "FL",
            liftZ: "max",
            offsetX: -0.8,
            offsetY: 2.5,
            holdMs: 140,
            effects: { sound: "wave-a" },
          },
          {
            kind: "paw-lift",
            legId: "FL",
            liftZ: "max",
            offsetX: -0.8,
            offsetY: -7.0,
            holdMs: 140,
            effects: { sound: "wave-b" },
          },
          {
            kind: "paw-lift",
            legId: "FL",
            liftZ: "max",
            offsetX: -0.8,
            offsetY: 2.5,
            holdMs: 140,
            effects: { sound: "wave-a" },
          },
          {
            kind: "paw-lift",
            legId: "FL",
            liftZ: 0.8,
            offsetX: 0,
            offsetY: 0,
            holdMs: 80,
          },
          {
            kind: "body-pose",
            offset: NEUTRAL_OFFSET,
            speedScale: 0.8,
          },
        ],
      },
      {
        id: "handshake",
        group: "greetings",
        loop: false,
        steps: [
          {
            kind: "body-pose",
            offset: HANDSHAKE_BACK_OFFSET,
            holdMs: 140,
            speedScale: 0.75,
            effects: {
              light: LIGHT_AMBER,
              matrix: "happy",
            },
          },
          {
            kind: "paw-lift",
            legId: "FL",
            liftZ: 1.0,
            offsetX: -1.6,
            offsetY: -1.2,
            holdMs: 160,
            effects: { sound: "handshake-offer" },
          },
          {
            kind: "paw-lift",
            legId: "FL",
            liftZ: 0.6,
            offsetX: -2.0,
            offsetY: -2.0,
            bodyOffset: HANDSHAKE_FORWARD_OFFSET,
            holdMs: 180,
            speedScale: 0.6,
            effects: { sound: "handshake-down" },
          },
          {
            kind: "paw-lift",
            legId: "FL",
            liftZ: "max",
            offsetX: 0.8,
            offsetY: -2.0,
            bodyOffset: HANDSHAKE_FORWARD_OFFSET,
            holdMs: 160,
            effects: { sound: "handshake-up" },
          },
          {
            kind: "paw-lift",
            legId: "FL",
            liftZ: "max",
            offsetX: 0.8,
            offsetY: 1.8,
            bodyOffset: HANDSHAKE_FORWARD_OFFSET,
            holdMs: 140,
            effects: { sound: "wave-a" },
          },
          {
            kind: "paw-lift",
            legId: "FL",
            liftZ: "max",
            offsetX: 0.8,
            offsetY: -5.8,
            bodyOffset: HANDSHAKE_FORWARD_OFFSET,
            holdMs: 140,
            effects: { sound: "wave-b" },
          },
          {
            kind: "paw-lift",
            legId: "FL",
            liftZ: "max",
            offsetX: 0.8,
            offsetY: 1.8,
            bodyOffset: HANDSHAKE_FORWARD_OFFSET,
            holdMs: 140,
            effects: { sound: "wave-a" },
          },
          {
            kind: "paw-lift",
            legId: "FL",
            liftZ: 0.6,
            offsetX: -1.2,
            offsetY: -1.2,
            holdMs: 80,
          },
          {
            kind: "body-pose",
            offset: NEUTRAL_OFFSET,
            speedScale: 0.8,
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
            offset: { x: -0.95, y: 0, z: -0.05, roll: 0, pitch: -5.2, yaw: 0 },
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
            offset: { x: -0.95, y: 0, z: -0.05, roll: 0, pitch: -5.2, yaw: 0 },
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
        id: "square-sway",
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
      {
        id: "orbit",
        group: "moves",
        loop: false,
        steps: createOrbitSteps(),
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
