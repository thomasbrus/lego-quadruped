export type GamepadLayout = "xbox" | "playstation" | "nintendo";

export type ControlMode = "pose" | "sequence" | "gait";

export const CONTROL_MODES: readonly ControlMode[] = [
  "pose",
  "sequence",
  "gait",
] as const;

export type InputSource = "on-screen" | "gamepad";

export interface GamepadButtonSnapshot {
  readonly pressed: boolean;
  readonly value: number;
}

export interface GamepadSnapshot {
  readonly index: number;
  readonly id: string;
  readonly mapping: string;
  readonly axes: readonly number[];
  readonly buttons: readonly GamepadButtonSnapshot[];
}

export interface GamepadInputRef {
  readonly kind: "axis" | "button";
  readonly index: number;
}
