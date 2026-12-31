import { useEffect, useState } from "react";
import {
  continueRender,
  delayRender,
  staticFile,
  useCurrentFrame,
} from "remotion";
import { DEFAULT_ROBOT_CONFIG } from "@/assembly";
import {
  isTelemetryRecording,
  resolveTelemetryTimeMs,
  sampleTelemetryRecording,
  type TelemetryFrame,
  type TelemetryRecording,
} from "@/hubs";
import { solveRobotFromMotorAngles, type RobotPoseSolution } from "@/robot";
import { VIDEO_CONFIG, type ShotSpec } from "../shots";

const recordingCache = new Map<string, TelemetryRecording>();
const inflightLoads = new Map<string, Promise<TelemetryRecording | null>>();

function loadTelemetryRecording(
  file: string
): Promise<TelemetryRecording | null> {
  const cached = recordingCache.get(file);
  if (cached) return Promise.resolve(cached);

  const existing = inflightLoads.get(file);
  if (existing) return existing;

  const promise = fetch(staticFile(file))
    .then(async (res) => {
      if (!res.ok) return null;
      const json: unknown = await res.json();
      if (!isTelemetryRecording(json)) return null;
      recordingCache.set(file, json);
      return json;
    })
    .catch(() => null)
    .finally(() => {
      inflightLoads.delete(file);
    });

  inflightLoads.set(file, promise);
  return promise;
}

export interface SampledTelemetryPlayback {
  readonly frame: TelemetryFrame;
  readonly solution: RobotPoseSolution;
}

/**
 * Loads a shot's recorded telemetry JSON (if `shot.telemetryFile` is set) and
 * returns the interpolated telemetry frame + solved 3D robot pose for the
 * current Remotion frame. Returns `null` when no telemetry file is configured.
 */
export function useTelemetryFrame(
  shot: ShotSpec
): SampledTelemetryPlayback | null {
  const currentFrame = useCurrentFrame();
  const file = shot.telemetryFile;
  const [recording, setRecording] = useState<TelemetryRecording | null>(() =>
    file ? (recordingCache.get(file) ?? null) : null
  );

  useEffect(() => {
    if (!file) {
      setRecording(null);
      return;
    }
    const cached = recordingCache.get(file);
    if (cached) {
      setRecording(cached);
      return;
    }

    let cancelled = false;
    const handle = delayRender(`Loading telemetry ${file}`);
    void loadTelemetryRecording(file).then((loaded) => {
      if (!cancelled) {
        setRecording(loaded);
      }
      continueRender(handle);
    });

    return () => {
      cancelled = true;
    };
  }, [file]);

  if (!recording) return null;

  const elapsedSeconds = currentFrame / VIDEO_CONFIG.fps;
  const timeMs = resolveTelemetryTimeMs(recording, elapsedSeconds, {
    offsetSeconds: shot.telemetryOffsetSeconds ?? 0,
    syncMarkIndex: shot.telemetrySyncMarkIndex ?? 0,
  });

  const sampled = sampleTelemetryRecording(recording, timeMs);
  if (!sampled) return null;

  const solution = solveRobotFromMotorAngles(
    DEFAULT_ROBOT_CONFIG,
    sampled.motorsByLeg,
    sampled.worldFootAnchors,
    { groundedFeet: sampled.groundedFeet }
  );

  return { frame: sampled, solution };
}
