import { describe, expect, it } from "vitest";

import {
  TELEMETRY_RECORDING_VERSION,
  formatTakeFilename,
  isTelemetryRecording,
  resolveTelemetryTimeMs,
  sampleTelemetryRecording,
  toGamepadSnapshot,
  type TelemetryFrame,
  type TelemetryRecording,
} from "@/hubs";
import { EMPTY_DISPLAY_PIXELS } from "@/robot";

function makeFrame(
  tMs: number,
  hipDeg: number,
  footX: number,
  axisX: number,
  groundedFL = true
): TelemetryFrame {
  const motor = { hipDeg, rearSliderDeg: hipDeg * 2, frontSliderDeg: -hipDeg };
  const foot = { x: footX, y: 0, z: 0 };
  const hub = {
    light: { on: true, h: 120, s: 100, v: 100 },
    display: { pixels: EMPTY_DISPLAY_PIXELS },
    imu: null,
  };
  return {
    tMs,
    motorsByLeg: { FL: motor, FR: motor, RL: motor, RR: motor },
    groundedFeet: { FL: groundedFL, FR: true, RL: true, RR: true },
    worldFootAnchors: { FL: foot, FR: foot, RL: foot, RR: foot },
    controlMode: "pose",
    hubs: { front: hub, rear: hub },
    gamepad: {
      id: "Test Gamepad",
      axes: [axisX, 0, 0, 0],
      buttons: [{ pressed: false, value: 0 }],
    },
  };
}

function makeRecording(
  frames: readonly TelemetryFrame[],
  syncMarksMs: readonly number[] = []
): TelemetryRecording {
  return {
    version: TELEMETRY_RECORDING_VERSION,
    recordedAt: "2026-12-31T00:00:00.000Z",
    mode: "hardware",
    sampleRateHz: 30,
    syncMarksMs,
    frames,
  };
}

describe("telemetry recording sampling", () => {
  it("returns null for empty recordings", () => {
    const rec = makeRecording([]);
    expect(sampleTelemetryRecording(rec, 100)).toBeNull();
  });

  it("clamps before the first frame and after the last frame", () => {
    const f0 = makeFrame(100, 10, 0, 0);
    const f1 = makeFrame(200, 20, 4, 1);
    const rec = makeRecording([f0, f1]);

    expect(sampleTelemetryRecording(rec, 0)).toBe(f0);
    expect(sampleTelemetryRecording(rec, 500)).toBe(f1);
  });

  it("linearly interpolates motors, foot anchors, and gamepad axes", () => {
    const f0 = makeFrame(0, 0, 0, 0, true);
    const f1 = makeFrame(100, 40, 2, 1, false);
    const rec = makeRecording([f0, f1]);

    const mid = sampleTelemetryRecording(rec, 25);
    expect(mid).not.toBeNull();
    expect(mid?.motorsByLeg.FL.hipDeg).toBeCloseTo(10);
    expect(mid?.motorsByLeg.FL.rearSliderDeg).toBeCloseTo(20);
    expect(mid?.worldFootAnchors.FL.x).toBeCloseTo(0.5);
    expect(mid?.gamepad?.axes[0]).toBeCloseTo(0.25);
    expect(mid?.groundedFeet.FL).toBe(true);

    const late = sampleTelemetryRecording(rec, 75);
    expect(late?.motorsByLeg.FL.hipDeg).toBeCloseTo(30);
    expect(late?.groundedFeet.FL).toBe(false);
  });

  it("anchors playback time to syncMarksMs by default when present", () => {
    const rec = makeRecording([makeFrame(0, 0, 0, 0)], [2500, 8000]);

    expect(resolveTelemetryTimeMs(rec, 1.5)).toBe(4000);
    expect(resolveTelemetryTimeMs(rec, 1.5, { offsetSeconds: 0.5 })).toBe(4500);
    expect(resolveTelemetryTimeMs(rec, 1.0, { syncMarkIndex: 1 })).toBe(9000);
    expect(resolveTelemetryTimeMs(rec, 1.0, { syncMarkIndex: null })).toBe(
      1000
    );
  });

  it("validates recordings and formats take filenames", () => {
    const rec = makeRecording([makeFrame(0, 0, 0, 0)]);
    expect(isTelemetryRecording(rec)).toBe(true);
    expect(isTelemetryRecording({ version: 2 })).toBe(false);
    expect(isTelemetryRecording(null)).toBe(false);

    const snap = toGamepadSnapshot(rec.frames[0]?.gamepad ?? null);
    expect(snap?.id).toBe("Test Gamepad");
    expect(toGamepadSnapshot(null)).toBeNull();

    const name = formatTakeFilename(new Date(2026, 11, 31, 4, 5, 6));
    expect(name).toBe("quadruped-take-20261231-040506.json");
  });
});
