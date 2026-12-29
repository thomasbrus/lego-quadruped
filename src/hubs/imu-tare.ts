import type { HubImuSnapshot } from "pybricks-direct";

import type { ImuTareOffset } from "./calibration";
import type { HubId } from "./mapping";

const HARDWARE_IMU_TARE_STORAGE_PREFIX = "lego-quadruped:imu-tare:";

export function loadHardwareImuTare(hubId: HubId): ImuTareOffset | null {
  try {
    if (typeof localStorage === "undefined") return null;
    const raw = localStorage.getItem(
      `${HARDWARE_IMU_TARE_STORAGE_PREFIX}${hubId}`
    );
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (
      typeof parsed === "object" &&
      parsed !== null &&
      "pitchDeg" in parsed &&
      "rollDeg" in parsed &&
      typeof parsed.pitchDeg === "number" &&
      typeof parsed.rollDeg === "number" &&
      Number.isFinite(parsed.pitchDeg) &&
      Number.isFinite(parsed.rollDeg)
    ) {
      return { pitchDeg: parsed.pitchDeg, rollDeg: parsed.rollDeg };
    }
  } catch {
    // Ignore storage read errors
  }
  return null;
}

export function saveHardwareImuTare(
  hubId: HubId,
  tare: ImuTareOffset | null
): void {
  try {
    if (typeof localStorage === "undefined") return;
    const key = `${HARDWARE_IMU_TARE_STORAGE_PREFIX}${hubId}`;
    if (tare) {
      localStorage.setItem(key, JSON.stringify(tare));
    } else {
      localStorage.removeItem(key);
    }
  } catch {
    // Ignore storage write errors
  }
}

export function applyImuTare(
  rawImu: HubImuSnapshot | null,
  tare: ImuTareOffset | null
): HubImuSnapshot | null {
  if (!rawImu) return null;
  if (!tare) return rawImu;
  return {
    pitch: rawImu.pitch - tare.pitchDeg,
    roll: rawImu.roll - tare.rollDeg,
    heading: rawImu.heading,
  };
}
