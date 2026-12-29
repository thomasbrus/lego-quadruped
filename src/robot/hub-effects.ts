import { parseNotesToTones, type SpeakerTone } from "pybricks-direct";

import type { MatrixExpression, SoundCue } from "./sequences";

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
  bark: { notes: ["E4/16", "B4/16"], tempo: 155 },
  "wag-left": { notes: ["G4/16"], tempo: 160 },
  "wag-right": { notes: ["C5/16"], tempo: 160 },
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
