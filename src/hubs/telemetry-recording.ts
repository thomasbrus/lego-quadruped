import type {
  HubDisplaySnapshot,
  HubImuSnapshot,
  HubLightSnapshot,
  SpeakerTone,
} from "pybricks-direct";

import type {
  ControlMode,
  GamepadButtonSnapshot,
  GamepadSnapshot,
} from "@/lib/gamepad";
import {
  LEG_IDS,
  type HubLightColor,
  type LegId,
  type LegMotorAngles,
  type Vec3,
} from "@/robot";

import type { HubTransportMode } from "./hub-snapshot";
import type { HubId } from "./mapping";

export const TELEMETRY_RECORDING_VERSION = 1 as const;
export const DEFAULT_TELEMETRY_SAMPLE_RATE_HZ = 30;

export const SYNC_PULSE_LIGHT_COLOR: HubLightColor = { h: 0, s: 0, v: 100 };
export const SYNC_PULSE_DURATION_MS = 180;
export const SYNC_PULSE_TONES: readonly SpeakerTone[] = [
  { frequency: 1760, durationMs: 120 },
];
export const SYNC_PULSE_DISPLAY_MATRIX: readonly (readonly number[])[] = [
  [100, 100, 100, 100, 100],
  [100, 100, 100, 100, 100],
  [100, 100, 100, 100, 100],
  [100, 100, 100, 100, 100],
  [100, 100, 100, 100, 100],
];

export interface RecordedHubState {
  readonly light: HubLightSnapshot;
  readonly display: HubDisplaySnapshot;
  readonly imu?: HubImuSnapshot | null;
}

export interface RecordedGamepadState {
  readonly id: string;
  readonly axes: readonly number[];
  readonly buttons: readonly GamepadButtonSnapshot[];
}

export interface TelemetryFrame {
  /** Milliseconds elapsed since recording started. */
  readonly tMs: number;
  readonly motorsByLeg: Record<LegId, LegMotorAngles>;
  readonly groundedFeet: Record<LegId, boolean>;
  readonly worldFootAnchors: Record<LegId, Vec3>;
  readonly controlMode: ControlMode;
  readonly hubs: Record<HubId, RecordedHubState>;
  readonly gamepad: RecordedGamepadState | null;
}

export interface TelemetryRecording {
  readonly version: typeof TELEMETRY_RECORDING_VERSION;
  readonly recordedAt: string;
  readonly mode: HubTransportMode;
  readonly sampleRateHz: number;
  /** Timestamps (in tMs) when the user fired a visual/audio sync pulse. */
  readonly syncMarksMs: readonly number[];
  readonly frames: readonly TelemetryFrame[];
}

export interface TelemetryTimeOptions {
  /** Offset in seconds relative to the anchor (sync mark if present, else 0). */
  readonly offsetSeconds?: number;
  /**
   * Which sync mark to anchor to. Defaults to 0 (the first sync mark) when
   * `syncMarksMs` is non-empty, or `null` to anchor to the start of the file.
   */
  readonly syncMarkIndex?: number | null;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function lerpVec3(a: Vec3, b: Vec3, t: number): Vec3 {
  return {
    x: lerp(a.x, b.x, t),
    y: lerp(a.y, b.y, t),
    z: lerp(a.z, b.z, t),
  };
}

function lerpMotors(
  a: LegMotorAngles,
  b: LegMotorAngles,
  t: number
): LegMotorAngles {
  return {
    hipDeg: lerp(a.hipDeg, b.hipDeg, t),
    rearSliderDeg: lerp(a.rearSliderDeg, b.rearSliderDeg, t),
    frontSliderDeg: lerp(a.frontSliderDeg, b.frontSliderDeg, t),
  };
}

function lerpGamepad(
  a: RecordedGamepadState | null,
  b: RecordedGamepadState | null,
  t: number
): RecordedGamepadState | null {
  if (!a) return b;
  if (!b) return a;
  if (a.axes.length !== b.axes.length) return t < 0.5 ? a : b;
  return {
    id: a.id,
    axes: a.axes.map((val, idx) => lerp(val, b.axes[idx] ?? val, t)),
    buttons: (t < 0.5 ? a : b).buttons,
  };
}

/**
 * Resolves the recording timestamp (in ms) for a given elapsed playback time.
 * When `syncMarksMs` is non-empty and `syncMarkIndex` is not `null`, time 0
 * anchors to the chosen sync mark so clips align directly to the sync flash.
 */
export function resolveTelemetryTimeMs(
  recording: Pick<TelemetryRecording, "syncMarksMs">,
  elapsedSeconds: number,
  options: TelemetryTimeOptions = {}
): number {
  const { offsetSeconds = 0, syncMarkIndex = 0 } = options;
  const anchorMs =
    syncMarkIndex !== null &&
    syncMarkIndex >= 0 &&
    syncMarkIndex < recording.syncMarksMs.length
      ? (recording.syncMarksMs[syncMarkIndex] ?? 0)
      : 0;
  return anchorMs + (offsetSeconds + elapsedSeconds) * 1000;
}

/**
 * Samples a `TelemetryRecording` at `timeMs`, linearly interpolating continuous
 * motor angles, foot anchors, and gamepad axes between adjacent frames.
 */
export function sampleTelemetryRecording(
  recording: TelemetryRecording,
  timeMs: number
): TelemetryFrame | null {
  const { frames } = recording;
  const first = frames[0];
  const last = frames[frames.length - 1];
  if (!first || !last) return null;
  if (frames.length === 1 || timeMs <= first.tMs) return first;
  if (timeMs >= last.tMs) return last;

  let lo = 0;
  let hi = frames.length - 1;
  while (lo + 1 < hi) {
    const mid = (lo + hi) >> 1;
    const midFrame = frames[mid];
    if (midFrame && midFrame.tMs <= timeMs) {
      lo = mid;
    } else {
      hi = mid;
    }
  }

  const prev = frames[lo];
  const next = frames[hi];
  if (!prev || !next) return prev ?? next ?? null;
  const span = next.tMs - prev.tMs;
  const alpha =
    span > 0 ? Math.max(0, Math.min(1, (timeMs - prev.tMs) / span)) : 0;

  const motorsByLeg = {} as Record<LegId, LegMotorAngles>;
  const worldFootAnchors = {} as Record<LegId, Vec3>;
  for (const legId of LEG_IDS) {
    motorsByLeg[legId] = lerpMotors(
      prev.motorsByLeg[legId],
      next.motorsByLeg[legId],
      alpha
    );
    worldFootAnchors[legId] = lerpVec3(
      prev.worldFootAnchors[legId],
      next.worldFootAnchors[legId],
      alpha
    );
  }

  const discrete = alpha < 0.5 ? prev : next;
  return {
    tMs: timeMs,
    motorsByLeg,
    groundedFeet: discrete.groundedFeet,
    worldFootAnchors,
    controlMode: discrete.controlMode,
    hubs: discrete.hubs,
    gamepad: lerpGamepad(prev.gamepad, next.gamepad, alpha),
  };
}

export function toGamepadSnapshot(
  recorded: RecordedGamepadState | null
): GamepadSnapshot | null {
  if (!recorded) return null;
  return {
    index: 0,
    id: recorded.id,
    mapping: "standard",
    axes: recorded.axes,
    buttons: recorded.buttons,
  };
}

export function isTelemetryRecording(
  value: unknown
): value is TelemetryRecording {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Partial<TelemetryRecording>;
  return (
    candidate.version === TELEMETRY_RECORDING_VERSION &&
    typeof candidate.recordedAt === "string" &&
    Array.isArray(candidate.syncMarksMs) &&
    Array.isArray(candidate.frames)
  );
}

export function formatTakeFilename(date: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  const stamp = [
    date.getFullYear(),
    pad(date.getMonth() + 1),
    pad(date.getDate()),
    "-",
    pad(date.getHours()),
    pad(date.getMinutes()),
    pad(date.getSeconds()),
  ].join("");
  return `quadruped-take-${stamp}.json`;
}
