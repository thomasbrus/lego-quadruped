import { computeStandingHeightRange } from "./body-pose";
import type { BodyPose, RobotConfig } from "./types";

export type BodyPosePresetGroupId = "shift" | "rotate" | "compound";

export type BodyPosePresetId =
  | "up"
  | "down"
  | "forward"
  | "back"
  | "left"
  | "right"
  | "tilt-up"
  | "tilt-down"
  | "roll-left"
  | "roll-right"
  | "turn-left"
  | "turn-right"
  | "sway-forward"
  | "sway-back"
  | "sway-left"
  | "sway-right"
  | "lean-forward"
  | "lean-back"
  | "lean-left"
  | "lean-right"
  | "look-left"
  | "look-right";

export interface BodyPoseOffset {
  x: number;
  y: number;
  /** Vertical offset relative to `config.body.nominalHeight` (studs), or `"min"` / `"max"` standing limit. */
  z: number | "min" | "max";
  roll: number;
  pitch: number;
  yaw: number;
}

export interface BodyPosePreset {
  id: BodyPosePresetId;
  group: BodyPosePresetGroupId;
  offset: BodyPoseOffset;
}

export interface BodyPosePresetGroup {
  id: BodyPosePresetGroupId;
  presets: readonly BodyPosePreset[];
}

export const BODY_POSE_PRESET_GROUPS: readonly BodyPosePresetGroup[] = [
  {
    id: "shift",
    presets: [
      {
        id: "up",
        group: "shift",
        offset: { x: 0, y: 0, z: "max", roll: 0, pitch: 0, yaw: 0 },
      },
      {
        id: "down",
        group: "shift",
        offset: { x: 0, y: 0, z: "min", roll: 0, pitch: 0, yaw: 0 },
      },
      {
        id: "forward",
        group: "shift",
        offset: { x: 1.8, y: 0, z: 0, roll: 0, pitch: 0, yaw: 0 },
      },
      {
        id: "back",
        group: "shift",
        offset: { x: -1.8, y: 0, z: 0, roll: 0, pitch: 0, yaw: 0 },
      },
      {
        id: "left",
        group: "shift",
        offset: { x: 0, y: 2.0, z: 0, roll: 0, pitch: 0, yaw: 0 },
      },
      {
        id: "right",
        group: "shift",
        offset: { x: 0, y: -2.0, z: 0, roll: 0, pitch: 0, yaw: 0 },
      },
    ],
  },
  {
    id: "rotate",
    presets: [
      {
        id: "tilt-up",
        group: "rotate",
        offset: { x: 0, y: 0, z: 0, roll: 0, pitch: -3.0, yaw: 0 },
      },
      {
        id: "tilt-down",
        group: "rotate",
        offset: { x: 0, y: 0, z: 0, roll: 0, pitch: 3.0, yaw: 0 },
      },
      {
        id: "roll-left",
        group: "rotate",
        offset: { x: 0, y: 0, z: 0, roll: -5, pitch: 0, yaw: 0 },
      },
      {
        id: "roll-right",
        group: "rotate",
        offset: { x: 0, y: 0, z: 0, roll: 5, pitch: 0, yaw: 0 },
      },
      {
        id: "turn-left",
        group: "rotate",
        offset: { x: 0, y: 0, z: 0, roll: 0, pitch: 0, yaw: 10 },
      },
      {
        id: "turn-right",
        group: "rotate",
        offset: { x: 0, y: 0, z: 0, roll: 0, pitch: 0, yaw: -10 },
      },
    ],
  },
  {
    id: "compound",
    presets: [
      {
        id: "sway-forward",
        group: "compound",
        offset: { x: 2.71, y: 0, z: 0.45, roll: 0, pitch: 0, yaw: 0 },
      },
      {
        id: "sway-back",
        group: "compound",
        offset: { x: -2.71, y: 0, z: 0.45, roll: 0, pitch: 0, yaw: 0 },
      },
      {
        id: "sway-left",
        group: "compound",
        offset: { x: 0, y: 5.96, z: -0.275, roll: 0, pitch: 0, yaw: 0 },
      },
      {
        id: "sway-right",
        group: "compound",
        offset: { x: 0, y: -5.96, z: -0.275, roll: 0, pitch: 0, yaw: 0 },
      },
      {
        id: "lean-forward",
        group: "compound",
        offset: { x: 0.92, y: 0, z: -0.05, roll: 0, pitch: 5.35, yaw: 0 },
      },
      {
        id: "lean-back",
        group: "compound",
        offset: { x: -0.92, y: 0, z: -0.05, roll: 0, pitch: -5.35, yaw: 0 },
      },
      {
        id: "lean-left",
        group: "compound",
        offset: { x: 0, y: 1.5, z: -0.1, roll: -6.88, pitch: 0, yaw: 0 },
      },
      {
        id: "lean-right",
        group: "compound",
        offset: { x: 0, y: -1.5, z: -0.1, roll: 6.88, pitch: 0, yaw: 0 },
      },
      {
        id: "look-left",
        group: "compound",
        offset: { x: -0.5, y: -1.0, z: 0.15, roll: 0, pitch: -3.0, yaw: 7.25 },
      },
      {
        id: "look-right",
        group: "compound",
        offset: { x: -0.5, y: 1.0, z: 0.15, roll: 0, pitch: -3.0, yaw: -7.25 },
      },
    ],
  },
];

export const BODY_POSE_PRESETS: readonly BodyPosePreset[] =
  BODY_POSE_PRESET_GROUPS.flatMap((group) => group.presets);

export function resolveBodyPosePreset(
  config: RobotConfig,
  preset: BodyPosePreset
): BodyPose {
  const { x, y, z, roll, pitch, yaw } = preset.offset;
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

export function isBodyPoseMatchingPreset(
  config: RobotConfig,
  pose: BodyPose,
  preset: BodyPosePreset,
  epsilon = 1e-4
): boolean {
  const target = resolveBodyPosePreset(config, preset);
  return (
    Math.abs(pose.position.x - target.position.x) < epsilon &&
    Math.abs(pose.position.y - target.position.y) < epsilon &&
    Math.abs(pose.position.z - target.position.z) < epsilon &&
    Math.abs(pose.orientation.roll - target.orientation.roll) < epsilon &&
    Math.abs(pose.orientation.pitch - target.orientation.pitch) < epsilon &&
    Math.abs(pose.orientation.yaw - target.orientation.yaw) < epsilon
  );
}
