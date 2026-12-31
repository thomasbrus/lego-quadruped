import { useEffect, useRef, useState } from "react";

import {
  DEFAULT_TELEMETRY_SAMPLE_RATE_HZ,
  SYNC_PULSE_DISPLAY_MATRIX,
  SYNC_PULSE_DURATION_MS,
  SYNC_PULSE_LIGHT_COLOR,
  SYNC_PULSE_TONES,
  TELEMETRY_RECORDING_VERSION,
  formatTakeFilename,
  resolveDisplayMotorsByLeg,
  type DualHubController,
  type GaitController,
  type RecordedGamepadState,
  type SequenceController,
  type TelemetryFrame,
  type TelemetryRecording,
} from "@/hubs";
import type { ControlMode, GamepadSnapshot } from "@/lib/gamepad";
import { LEG_IDS, type LegId, type RobotConfig, type Vec3 } from "@/robot";

export interface UseTelemetryRecorderOptions {
  readonly config: RobotConfig;
  readonly controller: DualHubController;
  readonly gaitController: GaitController;
  readonly sequenceController: SequenceController;
  readonly controlMode: ControlMode;
  readonly activeGamepad: GamepadSnapshot | null;
  readonly sampleRateHz?: number;
}

export interface TelemetryRecorderState {
  readonly isRecording: boolean;
  readonly elapsedMs: number;
  readonly syncMarkCount: number;
  readonly start: () => void;
  readonly triggerSyncPulse: () => void;
  readonly stopAndDownload: () => TelemetryRecording | null;
  readonly discard: () => void;
}

function cloneFootAnchors(anchors: Record<LegId, Vec3>): Record<LegId, Vec3> {
  const result = {} as Record<LegId, Vec3>;
  for (const legId of LEG_IDS) {
    const pt = anchors[legId];
    result[legId] = { x: pt.x, y: pt.y, z: pt.z };
  }
  return result;
}

function cloneGamepad(
  gamepad: GamepadSnapshot | null
): RecordedGamepadState | null {
  if (!gamepad) return null;
  return {
    id: gamepad.id,
    axes: [...gamepad.axes],
    buttons: gamepad.buttons.map((b) => ({
      pressed: b.pressed,
      value: b.value,
    })),
  };
}

function downloadRecording(recording: TelemetryRecording): void {
  const blob = new Blob([JSON.stringify(recording)], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = formatTakeFilename();
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export function useTelemetryRecorder({
  config,
  controller,
  gaitController,
  sequenceController,
  controlMode,
  activeGamepad,
  sampleRateHz = DEFAULT_TELEMETRY_SAMPLE_RATE_HZ,
}: UseTelemetryRecorderOptions): TelemetryRecorderState {
  const [isRecording, setIsRecording] = useState(false);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [syncMarkCount, setSyncMarkCount] = useState(0);

  const configRef = useRef(config);
  configRef.current = config;
  const controlModeRef = useRef(controlMode);
  controlModeRef.current = controlMode;
  const activeGamepadRef = useRef(activeGamepad);
  activeGamepadRef.current = activeGamepad;

  const framesRef = useRef<TelemetryFrame[]>([]);
  const syncMarksRef = useRef<number[]>([]);
  const startTimeRef = useRef(0);
  const recordedAtRef = useRef("");
  const intervalIdRef = useRef<number | null>(null);
  const syncRestoreTimerRef = useRef<number | null>(null);

  const clearTimers = () => {
    if (intervalIdRef.current !== null) {
      window.clearInterval(intervalIdRef.current);
      intervalIdRef.current = null;
    }
    if (syncRestoreTimerRef.current !== null) {
      window.clearTimeout(syncRestoreTimerRef.current);
      syncRestoreTimerRef.current = null;
    }
  };

  useEffect(() => clearTimers, []);

  const captureFrame = () => {
    const tMs = Math.round(performance.now() - startTimeRef.current);
    const hubSnap = controller.getSnapshot();
    const gaitSnap = gaitController.getSnapshot();
    const seqSnap = sequenceController.getSnapshot();

    const motorsByLeg = resolveDisplayMotorsByLeg(
      configRef.current,
      hubSnap,
      controller.getInterpolatedMotors()
    );

    const groundedFeet: Record<LegId, boolean> = gaitSnap.active
      ? { ...gaitSnap.groundedFeet }
      : seqSnap.active
        ? { ...seqSnap.groundedFeet }
        : { FL: true, FR: true, RL: true, RR: true };

    framesRef.current.push({
      tMs,
      motorsByLeg,
      groundedFeet,
      worldFootAnchors: cloneFootAnchors(gaitSnap.worldFootAnchors),
      controlMode: controlModeRef.current,
      hubs: {
        front: {
          light: { ...hubSnap.hubs.front.light },
          display: { pixels: [...hubSnap.hubs.front.display.pixels] },
          imu: hubSnap.hubs.front.imu ? { ...hubSnap.hubs.front.imu } : null,
        },
        rear: {
          light: { ...hubSnap.hubs.rear.light },
          display: { pixels: [...hubSnap.hubs.rear.display.pixels] },
          imu: hubSnap.hubs.rear.imu ? { ...hubSnap.hubs.rear.imu } : null,
        },
      },
      gamepad: cloneGamepad(activeGamepadRef.current),
    });

    setElapsedMs(tMs);
  };

  const start = () => {
    clearTimers();
    framesRef.current = [];
    syncMarksRef.current = [];
    startTimeRef.current = performance.now();
    recordedAtRef.current = new Date().toISOString();
    setElapsedMs(0);
    setSyncMarkCount(0);
    setIsRecording(true);

    captureFrame();
    const intervalMs = Math.max(10, Math.round(1000 / sampleRateHz));
    intervalIdRef.current = window.setInterval(captureFrame, intervalMs);
  };

  const triggerSyncPulse = () => {
    if (!isRecording) return;
    const tMs = Math.round(performance.now() - startTimeRef.current);
    syncMarksRef.current.push(tMs);
    setSyncMarkCount(syncMarksRef.current.length);

    const prevSnap = controller.getSnapshot();
    const prevFrontLight = prevSnap.hubs.front.light;
    const prevRearLight = prevSnap.hubs.rear.light;
    const prevFrontDisplay = prevSnap.hubs.front.display.pixels;
    const prevRearDisplay = prevSnap.hubs.rear.display.pixels;

    controller.setHubLights(SYNC_PULSE_LIGHT_COLOR, SYNC_PULSE_LIGHT_COLOR);
    controller.setHubDisplays(
      SYNC_PULSE_DISPLAY_MATRIX,
      SYNC_PULSE_DISPLAY_MATRIX
    );
    const soundHub =
      prevSnap.hubs.front.connectionState === "connected" ? "front" : "rear";
    controller.playHubSound(soundHub, SYNC_PULSE_TONES);

    if (syncRestoreTimerRef.current !== null) {
      window.clearTimeout(syncRestoreTimerRef.current);
    }
    syncRestoreTimerRef.current = window.setTimeout(() => {
      syncRestoreTimerRef.current = null;
      controller.setHubLights(
        prevFrontLight.on
          ? { h: prevFrontLight.h, s: prevFrontLight.s, v: prevFrontLight.v }
          : null,
        prevRearLight.on
          ? { h: prevRearLight.h, s: prevRearLight.s, v: prevRearLight.v }
          : null
      );
      controller.setHubDisplays(prevFrontDisplay, prevRearDisplay);
    }, SYNC_PULSE_DURATION_MS);
  };

  const stopAndDownload = (): TelemetryRecording | null => {
    if (!isRecording) return null;
    captureFrame();
    clearTimers();

    const recording: TelemetryRecording = {
      version: TELEMETRY_RECORDING_VERSION,
      recordedAt: recordedAtRef.current,
      mode: controller.getSnapshot().mode,
      sampleRateHz,
      syncMarksMs: [...syncMarksRef.current],
      frames: [...framesRef.current],
    };

    framesRef.current = [];
    syncMarksRef.current = [];
    setIsRecording(false);
    setElapsedMs(0);
    setSyncMarkCount(0);

    downloadRecording(recording);
    return recording;
  };

  const discard = () => {
    clearTimers();
    framesRef.current = [];
    syncMarksRef.current = [];
    setIsRecording(false);
    setElapsedMs(0);
    setSyncMarkCount(0);
  };

  return {
    isRecording,
    elapsedMs,
    syncMarkCount,
    start,
    triggerSyncPulse,
    stopAndDownload,
    discard,
  };
}
