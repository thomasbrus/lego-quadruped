import { parseNotesToTones, type SpeakerTone } from "pybricks-direct";

import type { GaitCommand, GaitType } from "./gait-envelope";
import type { HubLightColor, MatrixExpression, SoundCue } from "./sequences";
import type { LegId } from "./types";

export type Matrix5x5 = readonly [
  readonly [number, number, number, number, number],
  readonly [number, number, number, number, number],
  readonly [number, number, number, number, number],
  readonly [number, number, number, number, number],
  readonly [number, number, number, number, number],
];

export const EMPTY_DISPLAY_PIXELS: readonly number[] = Object.freeze(
  new Array<number>(25).fill(0)
);

/**
 * 5x5 LED matrix brightness patterns (0-100) for each sequence expression.
 * Row 0 is the USB/Bluetooth end of the hub; column 0 is the left side.
 */
export const MATRIX_EXPRESSIONS: Readonly<Record<MatrixExpression, Matrix5x5>> =
  {
    neutral: [
      [0, 0, 0, 0, 0],
      [0, 90, 0, 90, 0],
      [0, 0, 0, 0, 0],
      [0, 60, 60, 60, 0],
      [0, 0, 0, 0, 0],
    ],
    happy: [
      [0, 0, 0, 0, 0],
      [0, 100, 0, 100, 0],
      [0, 0, 0, 0, 0],
      [100, 0, 0, 0, 100],
      [0, 100, 100, 100, 0],
    ],
    wink: [
      [0, 0, 0, 0, 0],
      [0, 100, 0, 0, 0],
      [0, 0, 0, 90, 90],
      [100, 0, 0, 0, 100],
      [0, 100, 100, 100, 0],
    ],
    sleepy: [
      [0, 0, 0, 0, 0],
      [0, 0, 0, 0, 0],
      [70, 70, 0, 70, 70],
      [0, 0, 0, 0, 0],
      [0, 45, 45, 45, 0],
    ],
    playful: [
      [0, 100, 0, 100, 0],
      [0, 100, 0, 100, 0],
      [0, 0, 0, 0, 0],
      [100, 0, 0, 0, 100],
      [0, 100, 100, 100, 0],
    ],
    alert: [
      [0, 0, 100, 0, 0],
      [0, 0, 100, 0, 0],
      [0, 0, 100, 0, 0],
      [0, 0, 0, 0, 0],
      [0, 0, 100, 0, 0],
    ],
  };

export function flattenDisplayMatrix(matrix: Matrix5x5): readonly number[] {
  const flat: number[] = [];
  for (const row of matrix) {
    for (const pixel of row) {
      flat.push(pixel);
    }
  }
  return flat;
}

export function orientDisplayMatrixForHubYaw(
  matrix: Matrix5x5,
  hubYawDeg: number
): Matrix5x5 {
  // In hub-local coordinates, row 0 sits at -X (USB end) and col 0 at +Z, so a
  // hub mounted at yaw = 180° around +Y already faces +X forward natively.
  const cwQuarterTurns = ((Math.round((hubYawDeg - 180) / 90) % 4) + 4) % 4;
  if (cwQuarterTurns === 0) return matrix;

  const rows: number[][] = [];
  for (let r = 0; r < 5; r++) {
    const row: number[] = [];
    for (let c = 0; c < 5; c++) {
      if (cwQuarterTurns === 1) {
        row.push(matrix[4 - c]![r]!);
      } else if (cwQuarterTurns === 2) {
        row.push(matrix[4 - r]![4 - c]!);
      } else {
        row.push(matrix[c]![4 - r]!);
      }
    }
    rows.push(row);
  }
  return rows as unknown as Matrix5x5;
}

export function getMatrixExpressionPixels(
  expression: MatrixExpression,
  hubYawDeg = 180
): readonly number[] {
  return flattenDisplayMatrix(
    orientDisplayMatrixForHubYaw(MATRIX_EXPRESSIONS[expression], hubYawDeg)
  );
}

export interface SoundCueSpec {
  readonly notes: readonly string[];
  readonly tempo: number;
}

export const SOUND_CUE_SPECS: Readonly<Record<SoundCue, SoundCueSpec>> = {
  "wave-lift": { notes: ["C5/16", "E5/16"], tempo: 155 },
  "wave-a": { notes: ["G5/16"], tempo: 155 },
  "wave-b": { notes: ["C6/16"], tempo: 155 },
  "handshake-offer": { notes: ["C5/16", "G5/16"], tempo: 155 },
  "handshake-down": { notes: ["E5/16"], tempo: 160 },
  "handshake-up": { notes: ["G5/16"], tempo: 160 },
  "nod-down": { notes: ["E5/16"], tempo: 150 },
  "nod-up": { notes: ["C5/16"], tempo: 150 },
  "nod-confirm": { notes: ["G5/8"], tempo: 150 },
  "no-a": { notes: ["G4/16"], tempo: 145 },
  "no-b": { notes: ["Eb4/16"], tempo: 145 },
  "no-end": { notes: ["C4/8"], tempo: 145 },
  "stretch-out": { notes: ["C4/8", "E4/8", "G4/4"], tempo: 110 },
  yawn: { notes: ["G4/8", "E4/8", "D4/8", "C4/4"], tempo: 110 },
  dip: { notes: ["G4/16", "D4/16"], tempo: 155 },
  lift: { notes: ["D4/16", "G4/16"], tempo: 155 },
  done: { notes: ["E5/16", "A5/16"], tempo: 155 },
  "wiggle-left": { notes: ["E5/16", "G5/16"], tempo: 175 },
  "wiggle-right": { notes: ["G5/16", "E5/16"], tempo: 175 },
  "sway-low": { notes: ["C5/8"], tempo: 150 },
  "sway-mid": { notes: ["E5/8"], tempo: 150 },
  "sway-high": { notes: ["G5/8"], tempo: 150 },
  inhale: { notes: ["C4/8", "D4/8"], tempo: 100 },
  exhale: { notes: ["D4/8", "C4/8"], tempo: 100 },
  "scan-left": { notes: ["F5/16", "A5/16"], tempo: 165 },
  "scan-right": { notes: ["A5/16", "F5/16"], tempo: 165 },
};

export function getSoundCueTones(
  cue: SoundCue,
  speedScale = 1
): readonly SpeakerTone[] {
  const spec = SOUND_CUE_SPECS[cue];
  const tempo = Math.max(40, Math.round(spec.tempo * speedScale));
  return parseNotesToTones(spec.notes, tempo);
}

export function getSoundTonesDurationMs(tones: readonly SpeakerTone[]): number {
  let total = 0;
  for (const tone of tones) {
    total += tone.durationMs;
  }
  return total;
}

export const GAIT_LIGHT_COLORS: Readonly<Record<GaitType, HubLightColor>> = {
  crawl: { h: 140, s: 90, v: 85 },
  trot: { h: 205, s: 95, v: 90 },
};

export const GAIT_STOPPING_LIGHT_COLOR: HubLightColor = {
  h: 35,
  s: 100,
  v: 90,
};

export const GAIT_FAULT_LIGHT_COLOR: HubLightColor = {
  h: 0,
  s: 100,
  v: 100,
};

export const GAIT_TYPE_MATRICES: Readonly<Record<GaitType, Matrix5x5>> = {
  crawl: [
    [0, 100, 100, 100, 0],
    [100, 0, 0, 0, 0],
    [100, 0, 0, 0, 0],
    [100, 0, 0, 0, 0],
    [0, 100, 100, 100, 0],
  ],
  trot: [
    [100, 100, 100, 100, 100],
    [0, 0, 100, 0, 0],
    [0, 0, 100, 0, 0],
    [0, 0, 100, 0, 0],
    [0, 0, 100, 0, 0],
  ],
};

const DIRECTION_FORWARD: Matrix5x5 = [
  [0, 0, 100, 0, 0],
  [0, 100, 100, 100, 0],
  [100, 0, 100, 0, 100],
  [0, 0, 100, 0, 0],
  [0, 0, 100, 0, 0],
];

const DIRECTION_BACKWARD: Matrix5x5 = [
  [0, 0, 100, 0, 0],
  [0, 0, 100, 0, 0],
  [100, 0, 100, 0, 100],
  [0, 100, 100, 100, 0],
  [0, 0, 100, 0, 0],
];

const DIRECTION_LEFT: Matrix5x5 = [
  [0, 0, 100, 0, 0],
  [0, 100, 0, 0, 0],
  [100, 100, 100, 100, 100],
  [0, 100, 0, 0, 0],
  [0, 0, 100, 0, 0],
];

const DIRECTION_RIGHT: Matrix5x5 = [
  [0, 0, 100, 0, 0],
  [0, 0, 0, 100, 0],
  [100, 100, 100, 100, 100],
  [0, 0, 0, 100, 0],
  [0, 0, 100, 0, 0],
];

const DIRECTION_FORWARD_LEFT: Matrix5x5 = [
  [100, 100, 100, 0, 0],
  [100, 100, 0, 0, 0],
  [100, 0, 100, 0, 0],
  [0, 0, 0, 100, 0],
  [0, 0, 0, 0, 100],
];

const DIRECTION_FORWARD_RIGHT: Matrix5x5 = [
  [0, 0, 100, 100, 100],
  [0, 0, 0, 100, 100],
  [0, 0, 100, 0, 100],
  [0, 100, 0, 0, 0],
  [100, 0, 0, 0, 0],
];

const DIRECTION_BACKWARD_LEFT: Matrix5x5 = [
  [0, 0, 0, 0, 100],
  [0, 0, 0, 100, 0],
  [100, 0, 100, 0, 0],
  [100, 100, 0, 0, 0],
  [100, 100, 100, 0, 0],
];

const DIRECTION_BACKWARD_RIGHT: Matrix5x5 = [
  [100, 0, 0, 0, 0],
  [0, 100, 0, 0, 0],
  [0, 0, 100, 0, 100],
  [0, 0, 0, 100, 100],
  [0, 0, 100, 100, 100],
];

const DIRECTION_TURN_LEFT: Matrix5x5 = [
  [0, 100, 0, 0, 0],
  [100, 100, 100, 100, 0],
  [0, 100, 0, 0, 100],
  [0, 0, 0, 0, 100],
  [0, 100, 100, 100, 0],
];

const DIRECTION_TURN_RIGHT: Matrix5x5 = [
  [0, 0, 0, 100, 0],
  [0, 100, 100, 100, 100],
  [100, 0, 0, 100, 0],
  [100, 0, 0, 0, 0],
  [0, 100, 100, 100, 0],
];

const IMU_LEVELING_ON_MATRIX: Matrix5x5 = [
  [0, 0, 0, 0, 0],
  [0, 0, 50, 0, 0],
  [100, 100, 100, 100, 100],
  [0, 0, 50, 0, 0],
  [0, 0, 0, 0, 0],
];

const IMU_LEVELING_OFF_MATRIX: Matrix5x5 = [
  [70, 0, 0, 0, 70],
  [0, 70, 0, 70, 0],
  [0, 0, 70, 0, 0],
  [0, 70, 0, 70, 0],
  [70, 0, 0, 0, 70],
];

export function getOrientedMatrixPixels(
  matrix: Matrix5x5,
  hubYawDeg = 180
): readonly number[] {
  return flattenDisplayMatrix(orientDisplayMatrixForHubYaw(matrix, hubYawDeg));
}

export function getGaitDirectionMatrix(
  command: GaitCommand,
  gaitType: GaitType
): Matrix5x5 {
  const linearMag = Math.hypot(command.vx, command.vy);
  const absYaw = Math.abs(command.yawRate);

  if (absYaw > 1e-4 && absYaw >= linearMag) {
    return command.yawRate > 0 ? DIRECTION_TURN_LEFT : DIRECTION_TURN_RIGHT;
  }

  if (linearMag <= 1e-4) {
    return GAIT_TYPE_MATRICES[gaitType];
  }

  // Quantize (vx, vy) into 8 compass sectors (45° each).
  const angleDeg = (Math.atan2(command.vy, command.vx) * 180) / Math.PI;
  const sector = Math.round(angleDeg / 45);
  switch (sector) {
    case 0:
      return DIRECTION_FORWARD;
    case 1:
      return DIRECTION_FORWARD_LEFT;
    case 2:
      return DIRECTION_LEFT;
    case 3:
      return DIRECTION_BACKWARD_LEFT;
    case -1:
      return DIRECTION_FORWARD_RIGHT;
    case -2:
      return DIRECTION_RIGHT;
    case -3:
      return DIRECTION_BACKWARD_RIGHT;
    default:
      return DIRECTION_BACKWARD;
  }
}

export function getFootContactMatrix(
  groundedFeet: Record<LegId, boolean>
): Matrix5x5 {
  const fl = groundedFeet.FL ? 100 : 0;
  const fr = groundedFeet.FR ? 100 : 0;
  const rl = groundedFeet.RL ? 100 : 0;
  const rr = groundedFeet.RR ? 100 : 0;
  return [
    [fl, fl, 0, fr, fr],
    [fl, fl, 0, fr, fr],
    [0, 0, 50, 0, 0],
    [rl, rl, 0, rr, rr],
    [rl, rl, 0, rr, rr],
  ];
}

export function getSpeedLevelMatrix(speedScale: number): Matrix5x5 {
  const clamped = Math.max(0.2, Math.min(1, speedScale));
  const litRows = Math.max(
    1,
    Math.min(5, Math.round(((clamped - 0.2) / 0.8) * 4) + 1)
  );
  const rows: number[][] = [];
  for (let r = 0; r < 5; r++) {
    const lit = 5 - r <= litRows ? 100 : 0;
    rows.push([0, lit, lit, lit, 0]);
  }
  return rows as unknown as Matrix5x5;
}

export function getImuLevelingMatrix(enabled: boolean): Matrix5x5 {
  return enabled ? IMU_LEVELING_ON_MATRIX : IMU_LEVELING_OFF_MATRIX;
}

export type GaitSoundCue =
  | "gait-crawl"
  | "gait-trot"
  | "gait-start"
  | "gait-settled"
  | "gait-blocked"
  | "gait-speed-limit"
  | "gait-imu-on"
  | "gait-imu-off"
  | "gait-fault"
  | "control-take"
  | "control-release"
  | "mode-pose"
  | "mode-balance"
  | "mode-sequence"
  | "mode-gait"
  | "pose-apply"
  | "reset-pose"
  | "sequence-select"
  | "sequence-stop"
  | "effects-on"
  | "effects-off"
  | "emergency-stop";

export const GAIT_SOUND_CUE_SPECS: Readonly<
  Record<GaitSoundCue, SoundCueSpec>
> = {
  "gait-crawl": { notes: ["C5/32"], tempo: 165 },
  "gait-trot": { notes: ["E5/32", "E5/32"], tempo: 185 },
  "gait-start": { notes: ["D5/32", "A5/32"], tempo: 185 },
  "gait-settled": { notes: ["G4/32"], tempo: 195 },
  "gait-blocked": { notes: ["C4/32", "B3/32"], tempo: 185 },
  "gait-speed-limit": { notes: ["G4/32", "G4/32"], tempo: 190 },
  "gait-imu-on": { notes: ["E5/32", "A5/32"], tempo: 175 },
  "gait-imu-off": { notes: ["A5/32", "E5/32"], tempo: 175 },
  "gait-fault": { notes: ["D4/16", "R/32", "D4/16"], tempo: 155 },
  "control-take": { notes: ["C5/32", "G5/32"], tempo: 175 },
  "control-release": { notes: ["G5/32", "C5/32"], tempo: 175 },
  "mode-pose": { notes: ["C5/32"], tempo: 195 },
  "mode-balance": { notes: ["D5/32"], tempo: 195 },
  "mode-sequence": { notes: ["E5/32"], tempo: 195 },
  "mode-gait": { notes: ["G5/32"], tempo: 195 },
  "pose-apply": { notes: ["C5/32", "E5/32"], tempo: 195 },
  "reset-pose": { notes: ["G5/32", "E5/32", "C5/32"], tempo: 195 },
  "sequence-select": { notes: ["F5/32"], tempo: 195 },
  "sequence-stop": { notes: ["G4/32"], tempo: 195 },
  "effects-on": { notes: ["G5/32", "C6/32"], tempo: 185 },
  "effects-off": { notes: ["C6/32", "G5/32"], tempo: 185 },
  "emergency-stop": { notes: ["D4/16", "C4/16"], tempo: 165 },
};

const SPEED_STEP_NOTES = [
  "C5/32",
  "D5/32",
  "E5/32",
  "F5/32",
  "G5/32",
  "A5/32",
  "B5/32",
  "C6/32",
  "D6/32",
] as const;

export function getGaitSoundCueTones(
  cue: GaitSoundCue
): readonly SpeakerTone[] {
  const spec = GAIT_SOUND_CUE_SPECS[cue];
  return parseNotesToTones(spec.notes, spec.tempo);
}

export function getSpeedStepTones(speedScale: number): readonly SpeakerTone[] {
  const clamped = Math.max(0.2, Math.min(1, speedScale));
  const idx = Math.round(
    ((clamped - 0.2) / 0.8) * (SPEED_STEP_NOTES.length - 1)
  );
  return parseNotesToTones([SPEED_STEP_NOTES[idx]!], 185);
}

export function getGaitTypeSoundCue(gaitType: GaitType): GaitSoundCue {
  switch (gaitType) {
    case "crawl":
      return "gait-crawl";
    case "trot":
      return "gait-trot";
  }
}

export const CALIBRATION_ACTIVE_LIGHT_COLOR: HubLightColor = {
  h: 40,
  s: 100,
  v: 90,
};

export const CALIBRATION_SUCCESS_LIGHT_COLOR: HubLightColor = {
  h: 140,
  s: 90,
  v: 85,
};

export const CALIBRATION_ERROR_LIGHT_COLOR: HubLightColor = {
  h: 0,
  s: 100,
  v: 100,
};

export type CalibrationSoundCue =
  | "calibration-connect"
  | "calibration-hips-zero"
  | "calibration-hips-release"
  | "calibration-start"
  | "calibration-done"
  | "calibration-error";

export const CALIBRATION_SOUND_CUE_SPECS: Readonly<
  Record<CalibrationSoundCue, SoundCueSpec>
> = {
  "calibration-connect": { notes: ["C5/32", "G5/32"], tempo: 175 },
  "calibration-hips-zero": { notes: ["E5/32", "A5/32"], tempo: 185 },
  "calibration-hips-release": { notes: ["A5/32", "E5/32"], tempo: 185 },
  "calibration-start": { notes: ["D5/32", "F5/32"], tempo: 185 },
  "calibration-done": { notes: ["C5/32", "E5/32", "G5/16"], tempo: 175 },
  "calibration-error": { notes: ["D4/16", "R/32", "D4/16"], tempo: 155 },
};

export function getCalibrationSoundCueTones(
  cue: CalibrationSoundCue
): readonly SpeakerTone[] {
  const spec = CALIBRATION_SOUND_CUE_SPECS[cue];
  return parseNotesToTones(spec.notes, spec.tempo);
}
