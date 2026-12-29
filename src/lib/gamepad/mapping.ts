import {
  clamp,
  computeStandingHeightRange,
  solveRobotBodyPose,
  type BodyPose,
  type GaitCommand,
  type LegId,
  type RobotConfig,
  type Vec3,
} from "@/robot";

import type { ControlMode, GamepadInputRef, GamepadSnapshot } from "./types";

export const GAMEPAD_BUTTON = {
  TAKE_CONTROL: 0, // A / Cross
  RELEASE_CONTROL: 1, // B / Circle
  RESET_POSE: 2, // X / Square
  MODE_PREV: 4, // LB / L1
  MODE_NEXT: 5, // RB / R1
  ROLL_LEFT: 6, // LT / L2
  ROLL_RIGHT: 7, // RT / R2
  SEQUENCE_STOP: 6, // LT / L2
  SEQUENCE_PLAY: 7, // RT / R2
  EMERGENCY_STOP: 9, // Menu / Options
  DPAD_UP: 12,
  DPAD_DOWN: 13,
  DPAD_LEFT: 14,
  DPAD_RIGHT: 15,
} as const;

export const GAMEPAD_MAPPED_INPUTS: Record<
  ControlMode,
  readonly GamepadInputRef[]
> = {
  sequence: [
    { kind: "button", index: GAMEPAD_BUTTON.TAKE_CONTROL },
    { kind: "button", index: GAMEPAD_BUTTON.RELEASE_CONTROL },
    { kind: "button", index: GAMEPAD_BUTTON.RESET_POSE },
    { kind: "button", index: GAMEPAD_BUTTON.MODE_PREV },
    { kind: "button", index: GAMEPAD_BUTTON.MODE_NEXT },
    { kind: "button", index: GAMEPAD_BUTTON.SEQUENCE_STOP },
    { kind: "button", index: GAMEPAD_BUTTON.SEQUENCE_PLAY },
    { kind: "button", index: GAMEPAD_BUTTON.EMERGENCY_STOP },
    { kind: "button", index: GAMEPAD_BUTTON.DPAD_UP },
    { kind: "button", index: GAMEPAD_BUTTON.DPAD_DOWN },
    { kind: "button", index: GAMEPAD_BUTTON.DPAD_LEFT },
    { kind: "button", index: GAMEPAD_BUTTON.DPAD_RIGHT },
  ],
  gait: [
    { kind: "axis", index: 0 },
    { kind: "axis", index: 1 },
    { kind: "axis", index: 2 },
    { kind: "button", index: GAMEPAD_BUTTON.TAKE_CONTROL },
    { kind: "button", index: GAMEPAD_BUTTON.RELEASE_CONTROL },
    { kind: "button", index: GAMEPAD_BUTTON.RESET_POSE },
    { kind: "button", index: GAMEPAD_BUTTON.MODE_PREV },
    { kind: "button", index: GAMEPAD_BUTTON.MODE_NEXT },
    { kind: "button", index: GAMEPAD_BUTTON.EMERGENCY_STOP },
    { kind: "button", index: GAMEPAD_BUTTON.DPAD_UP },
    { kind: "button", index: GAMEPAD_BUTTON.DPAD_DOWN },
    { kind: "button", index: GAMEPAD_BUTTON.DPAD_LEFT },
    { kind: "button", index: GAMEPAD_BUTTON.DPAD_RIGHT },
  ],
  pose: [
    { kind: "axis", index: 0 },
    { kind: "axis", index: 1 },
    { kind: "axis", index: 2 },
    { kind: "axis", index: 3 },
    { kind: "button", index: GAMEPAD_BUTTON.TAKE_CONTROL },
    { kind: "button", index: GAMEPAD_BUTTON.RELEASE_CONTROL },
    { kind: "button", index: GAMEPAD_BUTTON.RESET_POSE },
    { kind: "button", index: GAMEPAD_BUTTON.MODE_PREV },
    { kind: "button", index: GAMEPAD_BUTTON.MODE_NEXT },
    { kind: "button", index: GAMEPAD_BUTTON.ROLL_LEFT },
    { kind: "button", index: GAMEPAD_BUTTON.ROLL_RIGHT },
    { kind: "button", index: GAMEPAD_BUTTON.EMERGENCY_STOP },
    { kind: "button", index: GAMEPAD_BUTTON.DPAD_UP },
    { kind: "button", index: GAMEPAD_BUTTON.DPAD_DOWN },
    { kind: "button", index: GAMEPAD_BUTTON.DPAD_LEFT },
    { kind: "button", index: GAMEPAD_BUTTON.DPAD_RIGHT },
  ],
};

export const POSE_GAMEPAD_LIMITS = {
  x: 2.8, // studs (forward/back)
  y: 4.5, // studs (left/right)
  roll: 10, // deg
  pitch: 8, // deg
  yaw: 12, // deg
  heightRateStudsPerSec: 1.8,
  lateralRateStudsPerSec: 2.5,
} as const;

export const GAIT_STICK_DEADZONE = 0.15;
export const POSE_STICK_DEADZONE = 0.12;
export const TRIGGER_DEADZONE = 0.06;

export function snapshotGamepads(): GamepadSnapshot[] {
  if (
    typeof navigator === "undefined" ||
    typeof navigator.getGamepads !== "function"
  ) {
    return [];
  }
  const raw = navigator.getGamepads();
  const out: GamepadSnapshot[] = [];
  for (const gp of raw) {
    if (!gp || !gp.connected) continue;
    out.push({
      index: gp.index,
      id: gp.id || `Gamepad ${gp.index + 1}`,
      mapping: gp.mapping || "unknown",
      axes: Array.from(gp.axes),
      buttons: Array.from(gp.buttons, (b) => ({
        pressed: b.pressed,
        value: b.value,
      })),
    });
  }
  return out;
}

export function readButtonValue(
  gamepad: GamepadSnapshot | null,
  index: number
): number {
  const btn = gamepad?.buttons[index];
  if (!btn) return 0;
  return btn.value > 0 ? btn.value : btn.pressed ? 1 : 0;
}

export function readButtonPressed(
  gamepad: GamepadSnapshot | null,
  index: number
): boolean {
  const btn = gamepad?.buttons[index];
  if (!btn) return false;
  return btn.pressed || btn.value > 0.5;
}

export function applyDeadzoneAndCurve(
  raw: number,
  deadzone = GAIT_STICK_DEADZONE,
  exponent = 2
): number {
  const dz = clamp(deadzone, 0, 0.9);
  const abs = Math.abs(raw);
  if (abs <= dz) return 0;
  const normalized = clamp((abs - dz) / (1 - dz), 0, 1);
  const shaped = exponent === 1 ? normalized : Math.pow(normalized, exponent);
  return Math.sign(raw) * shaped;
}

export interface GamepadGaitEvaluation {
  readonly command: GaitCommand;
  readonly active: boolean;
  readonly magnitude: number;
}

export function evaluateGamepadGait(
  gamepad: GamepadSnapshot
): GamepadGaitEvaluation {
  const lx = gamepad.axes[0] ?? 0;
  const ly = gamepad.axes[1] ?? 0;
  const rx = gamepad.axes[2] ?? 0;

  // Radial deadzone on left stick for smooth 360° omnidirectional control
  const leftMag = Math.hypot(lx, ly);
  let vx = 0;
  let vy = 0;
  if (leftMag > GAIT_STICK_DEADZONE) {
    const shapedMag = applyDeadzoneAndCurve(
      Math.min(leftMag, 1),
      GAIT_STICK_DEADZONE,
      2
    );
    const scale = shapedMag / leftMag;
    vx = clamp(-ly * scale, -1, 1);
    vy = clamp(-lx * scale, -1, 1);
  }

  const yawRate = applyDeadzoneAndCurve(-rx, GAIT_STICK_DEADZONE, 2);
  const magnitude = clamp(
    Math.max(Math.hypot(vx, vy), Math.abs(yawRate)),
    0,
    1
  );

  return {
    command: { vx, vy, yawRate },
    active: magnitude > 1e-4,
    magnitude,
  };
}

/**
 * Evaluates hybrid Spot-style 6-DOF pose control:
 * - Standing height (`z`) and lateral shift (`y`) are sticky and nudged
 *   incrementally by the D-Pad.
 * - Translation (`x`, `y`) and rotation (`roll`, `pitch`, `yaw`) from sticks
 *   and triggers are spring-back offsets around the sticky baseline.
 */
export function evaluateGamepadPose(
  gamepad: GamepadSnapshot,
  config: RobotConfig,
  nominalFeet: Record<LegId, Vec3>,
  currentStickyZ: number,
  dtSec: number,
  currentStickyY = 0
): { pose: BodyPose; nextStickyZ: number; nextStickyY: number } {
  const range = computeStandingHeightRange(config);
  const dpadUp = readButtonPressed(gamepad, GAMEPAD_BUTTON.DPAD_UP);
  const dpadDown = readButtonPressed(gamepad, GAMEPAD_BUTTON.DPAD_DOWN);
  const dpadLeft = readButtonPressed(gamepad, GAMEPAD_BUTTON.DPAD_LEFT);
  const dpadRight = readButtonPressed(gamepad, GAMEPAD_BUTTON.DPAD_RIGHT);

  const heightDir = (dpadUp ? 1 : 0) - (dpadDown ? 1 : 0);
  const nextStickyZ = clamp(
    currentStickyZ +
      heightDir * POSE_GAMEPAD_LIMITS.heightRateStudsPerSec * dtSec,
    range.min,
    range.max
  );

  const lateralDir = (dpadLeft ? 1 : 0) - (dpadRight ? 1 : 0);
  const rawStickyY = clamp(
    currentStickyY +
      lateralDir * POSE_GAMEPAD_LIMITS.lateralRateStudsPerSec * dtSec,
    -POSE_GAMEPAD_LIMITS.y,
    POSE_GAMEPAD_LIMITS.y
  );

  // Keep sticky baseline IK-feasible at `nextStickyZ`
  let nextStickyY = rawStickyY;
  const stickyBaselinePose: BodyPose = {
    position: { x: 0, y: rawStickyY, z: nextStickyZ },
    orientation: { roll: 0, pitch: 0, yaw: 0 },
  };
  if (
    Math.abs(rawStickyY) > 1e-4 &&
    !solveRobotBodyPose(config, stickyBaselinePose, nominalFeet).feasible
  ) {
    let lo = 0;
    let hi = 1;
    let bestScale = 0;
    for (let i = 0; i < 6; i++) {
      const mid = (lo + hi) / 2;
      const candidate: BodyPose = {
        position: { x: 0, y: rawStickyY * mid, z: nextStickyZ },
        orientation: { roll: 0, pitch: 0, yaw: 0 },
      };
      if (solveRobotBodyPose(config, candidate, nominalFeet).feasible) {
        bestScale = mid;
        lo = mid;
      } else {
        hi = mid;
      }
    }
    nextStickyY = rawStickyY * bestScale;
  }

  const lx = gamepad.axes[0] ?? 0;
  const ly = gamepad.axes[1] ?? 0;
  const rx = gamepad.axes[2] ?? 0;
  const ry = gamepad.axes[3] ?? 0;
  const lt = readButtonValue(gamepad, GAMEPAD_BUTTON.ROLL_LEFT);
  const rt = readButtonValue(gamepad, GAMEPAD_BUTTON.ROLL_RIGHT);

  const x =
    applyDeadzoneAndCurve(-ly, POSE_STICK_DEADZONE, 1.6) *
    POSE_GAMEPAD_LIMITS.x;
  const stickY =
    applyDeadzoneAndCurve(-lx, POSE_STICK_DEADZONE, 1.6) *
    POSE_GAMEPAD_LIMITS.y;
  const y = nextStickyY + stickY;
  const yaw =
    applyDeadzoneAndCurve(-rx, POSE_STICK_DEADZONE, 1.6) *
    POSE_GAMEPAD_LIMITS.yaw;
  const pitch =
    applyDeadzoneAndCurve(ry, POSE_STICK_DEADZONE, 1.6) *
    POSE_GAMEPAD_LIMITS.pitch;
  const roll =
    applyDeadzoneAndCurve(rt - lt, TRIGGER_DEADZONE, 1.4) *
    POSE_GAMEPAD_LIMITS.roll;

  const rawPose: BodyPose = {
    position: { x, y, z: nextStickyZ },
    orientation: { roll, pitch, yaw },
  };

  if (solveRobotBodyPose(config, rawPose, nominalFeet).feasible) {
    return { pose: rawPose, nextStickyZ, nextStickyY };
  }

  // Smoothly scale back offsets toward the feasible anchor at `nextStickyZ`
  const anchorY = nextStickyY;
  const deltaY = y - anchorY;
  let lo = 0;
  let hi = 1;
  let bestPose: BodyPose = {
    position: { x: 0, y: anchorY, z: nextStickyZ },
    orientation: { roll: 0, pitch: 0, yaw: 0 },
  };
  for (let i = 0; i < 6; i++) {
    const mid = (lo + hi) / 2;
    const candidate: BodyPose = {
      position: { x: x * mid, y: anchorY + deltaY * mid, z: nextStickyZ },
      orientation: {
        roll: roll * mid,
        pitch: pitch * mid,
        yaw: yaw * mid,
      },
    };
    if (solveRobotBodyPose(config, candidate, nominalFeet).feasible) {
      bestPose = candidate;
      lo = mid;
    } else {
      hi = mid;
    }
  }

  return { pose: bestPose, nextStickyZ, nextStickyY };
}
