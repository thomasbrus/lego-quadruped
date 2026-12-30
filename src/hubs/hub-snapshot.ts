import type {
  FlashProgress,
  HubBatterySnapshot,
  HubConnectionState,
  HubDisplaySnapshot,
  HubImuSnapshot,
  HubLightSnapshot,
  HubSnapshot,
  HubSpeakerSnapshot,
  PortName,
} from "pybricks-direct";

import {
  EMPTY_DISPLAY_PIXELS,
  LEG_IDS,
  computeNominalWorldFeet,
  createNeutralBodyPose,
  jointsToMotorAngles,
  motorAnglesToJoints,
  solveRobotBodyPose,
  type LegId,
  type LegMotorAngles,
  type RobotConfig,
} from "@/robot";

import {
  checkMotorDeviceMatch,
  type ImuTareOffset,
  type MotorDeviceMatch,
  type SliderHomingStatus,
} from "./calibration";
import { applyImuTare } from "./imu-tare";
import {
  HUB_IDS,
  cloneMotorsByLeg,
  getActuatorAngle,
  getActuatorMotorSize,
  getHubMappings,
  type ActuatorMapping,
  type ActuatorRole,
  type HubId,
} from "./mapping";

export type HubTransportMode = "simulation" | "hardware";

export interface PortTelemetryState {
  readonly port: PortName;
  readonly legId: LegId;
  readonly role: ActuatorRole;
  readonly angleDeg: number;
  readonly targetAngleDeg: number | null;
  readonly speedDegPerSec: number;
  readonly maxSpeedDegPerSec: number | null;
  readonly load: number;
  readonly busy: boolean;
  readonly stalled: boolean;
  readonly deviceId: number | null;
  readonly deviceName: string | null;
  readonly deviceMatch: MotorDeviceMatch;
  readonly homingStatus: SliderHomingStatus | null;
}

export interface ManagedHubSnapshot {
  readonly id: HubId;
  readonly name: string;
  readonly mode: HubTransportMode;
  readonly connectionState: HubConnectionState;
  readonly flashProgress: FlashProgress | null;
  readonly battery: HubBatterySnapshot | null;
  readonly imu: HubImuSnapshot | null;
  readonly rawImu: HubImuSnapshot | null;
  readonly imuTare: ImuTareOffset | null;
  readonly light: HubLightSnapshot;
  readonly display: HubDisplaySnapshot;
  readonly speaker: HubSpeakerSnapshot;
  readonly ports: readonly PortTelemetryState[];
}

export interface DualHubSnapshot {
  readonly mode: HubTransportMode;
  readonly connected: boolean;
  readonly connectedHubCount: number;
  readonly isMoving: boolean;
  readonly isHoming: boolean;
  readonly isZeroingImu: boolean;
  readonly allSlidersHomed: boolean;
  readonly anySliderHomed: boolean;
  readonly allImusZeroed: boolean;
  readonly anyImuZeroed: boolean;
  readonly speedScale: number;
  readonly lastTelemetryMs: number;
  readonly hubs: Record<HubId, ManagedHubSnapshot>;
  readonly motorsByLeg: Record<LegId, LegMotorAngles>;
  readonly targetMotorsByLeg: Record<LegId, LegMotorAngles> | null;
}

export function getPortKey(hubId: HubId, port: PortName): string {
  return `${hubId}:${port}`;
}

function createEmptyHubSnapshot(
  hubId: HubId,
  mode: HubTransportMode,
  connectionState: HubConnectionState,
  flashProgress: FlashProgress | null,
  initialMotors: Record<LegId, LegMotorAngles>,
  mappings: readonly ActuatorMapping[],
  sliderHoming: ReadonlyMap<string, SliderHomingStatus>,
  imuTare: ImuTareOffset | null
): ManagedHubSnapshot {
  const hubMappings = getHubMappings(hubId, mappings);
  return {
    id: hubId,
    name: hubId === "front" ? "Front Hub" : "Rear Hub",
    mode,
    connectionState,
    flashProgress,
    battery: null,
    imu: null,
    rawImu: null,
    imuTare,
    light: { on: false, h: 200, s: 100, v: 100 },
    display: { pixels: EMPTY_DISPLAY_PIXELS },
    speaker: { volume: 100, playing: false },
    ports: hubMappings.map((entry) => ({
      port: entry.port,
      legId: entry.legId,
      role: entry.role,
      angleDeg: Math.round(
        getActuatorAngle(initialMotors, entry.legId, entry.role)
      ),
      targetAngleDeg: null,
      speedDegPerSec: 0,
      maxSpeedDegPerSec: null,
      load: 0,
      busy: false,
      stalled: false,
      deviceId: null,
      deviceName: null,
      deviceMatch: "unknown",
      homingStatus:
        entry.role === "hip"
          ? null
          : (sliderHoming.get(getPortKey(hubId, entry.port)) ?? "unhomed"),
    })),
  };
}

export interface BuildDualHubSnapshotInput {
  readonly mode: HubTransportMode;
  readonly mappings: readonly ActuatorMapping[];
  readonly hubSnapshots: Record<HubId, HubSnapshot | null>;
  readonly connectingHubs: Record<HubId, boolean>;
  readonly flashProgress: Record<HubId, FlashProgress | null>;
  readonly sliderHoming: ReadonlyMap<string, SliderHomingStatus>;
  readonly activeImuTares: Record<HubId, ImuTareOffset | null>;
  readonly isZeroingImu: boolean;
  readonly speedScale: number;
  readonly lastTelemetryMs: number;
  readonly lastMotorAngles: Record<LegId, LegMotorAngles>;
  readonly targetMotorsByLeg: Record<LegId, LegMotorAngles> | null;
  readonly hasPendingMoveCommands?: boolean;
}

export function buildDualHubSnapshot(
  input: BuildDualHubSnapshotInput
): DualHubSnapshot {
  const managedHubs = {} as Record<HubId, ManagedHubSnapshot>;
  let connectedHubCount = 0;
  let isMoving = input.hasPendingMoveCommands ?? false;
  let isHoming = false;
  let homedSliderCount = 0;
  let totalSliderCount = 0;

  for (const hubId of HUB_IDS) {
    const raw = input.hubSnapshots[hubId];
    const hubMappings = getHubMappings(hubId, input.mappings);

    for (const entry of hubMappings) {
      if (entry.role !== "hip") {
        totalSliderCount++;
        const status =
          input.sliderHoming.get(getPortKey(hubId, entry.port)) ?? "unhomed";
        if (status === "homed") homedSliderCount++;
        if (status === "homing") isHoming = true;
      }
    }

    const imuTare = input.activeImuTares[hubId];

    if (!raw) {
      const progress = input.connectingHubs[hubId]
        ? input.flashProgress[hubId]
        : null;
      const connectionState: HubConnectionState = input.connectingHubs[hubId]
        ? progress?.phase === "uploading"
          ? "flashing"
          : "connecting"
        : "disconnected";
      managedHubs[hubId] = createEmptyHubSnapshot(
        hubId,
        input.mode,
        connectionState,
        progress,
        input.lastMotorAngles,
        input.mappings,
        input.sliderHoming,
        imuTare
      );
      continue;
    }

    const isHubConnected = raw.connectionState === "connected";
    if (isHubConnected) {
      connectedHubCount++;
    }

    const ports: PortTelemetryState[] = hubMappings.map((entry) => {
      const motor = raw.motors[entry.port];
      const angleDeg =
        motor?.angle ??
        getActuatorAngle(input.lastMotorAngles, entry.legId, entry.role);
      const speedDegPerSec = motor?.speed ?? 0;
      const busy = motor?.busy ?? false;
      if (busy) {
        isMoving = true;
      }
      const targetAngleDeg = input.targetMotorsByLeg
        ? Math.round(
            getActuatorAngle(input.targetMotorsByLeg, entry.legId, entry.role)
          )
        : null;
      const expectedSize = getActuatorMotorSize(entry.role);
      const deviceMatch = checkMotorDeviceMatch(
        expectedSize,
        isHubConnected,
        Boolean(motor),
        motor?.deviceId
      );

      return {
        port: entry.port,
        legId: entry.legId,
        role: entry.role,
        angleDeg,
        targetAngleDeg,
        speedDegPerSec,
        maxSpeedDegPerSec: motor?.limits?.speed ?? null,
        load: motor?.load ?? 0,
        busy,
        stalled: motor?.stalled ?? false,
        deviceId: motor?.deviceId ?? null,
        deviceName: motor?.deviceName ?? null,
        deviceMatch,
        homingStatus:
          entry.role === "hip"
            ? null
            : (input.sliderHoming.get(getPortKey(hubId, entry.port)) ??
              "unhomed"),
      };
    });

    managedHubs[hubId] = {
      id: hubId,
      name: raw.name || (hubId === "front" ? "Front Hub" : "Rear Hub"),
      mode: input.mode,
      connectionState: raw.connectionState,
      flashProgress: null,
      battery: raw.battery,
      imu: applyImuTare(raw.imu, imuTare),
      rawImu: raw.imu,
      imuTare,
      light: raw.light,
      display: raw.display,
      speaker: raw.speaker,
      ports,
    };
  }

  const zeroedImuCount = HUB_IDS.filter(
    (hubId) => input.activeImuTares[hubId] !== null
  ).length;

  return {
    mode: input.mode,
    connected: connectedHubCount === HUB_IDS.length,
    connectedHubCount,
    isMoving,
    isHoming,
    isZeroingImu: input.isZeroingImu,
    allSlidersHomed:
      totalSliderCount > 0 && homedSliderCount === totalSliderCount,
    anySliderHomed: homedSliderCount > 0,
    allImusZeroed: zeroedImuCount === HUB_IDS.length,
    anyImuZeroed: zeroedImuCount > 0,
    speedScale: Number.isFinite(input.speedScale) ? input.speedScale : 1,
    lastTelemetryMs: input.lastTelemetryMs,
    hubs: managedHubs,
    motorsByLeg: cloneMotorsByLeg(input.lastMotorAngles),
    targetMotorsByLeg: input.targetMotorsByLeg
      ? cloneMotorsByLeg(input.targetMotorsByLeg)
      : null,
  };
}

/**
 * Returns motor angles suitable for 3D visualization: live hip roll is always
 * preserved, while any slider that is not yet homed falls back to its neutral
 * position (compensated for live hip roll) so unhomed single-turn encoder
 * readings do not render impossible slider positions.
 */
export function resolveDisplayMotorsByLeg(
  config: RobotConfig,
  snapshot: Pick<DualHubSnapshot, "allSlidersHomed" | "hubs" | "motorsByLeg">,
  motorsByLeg: Record<LegId, LegMotorAngles> = snapshot.motorsByLeg
): Record<LegId, LegMotorAngles> {
  if (snapshot.allSlidersHomed) {
    return motorsByLeg;
  }

  const sliderHomed = new Set<string>();
  for (const hubId of HUB_IDS) {
    for (const port of snapshot.hubs[hubId].ports) {
      if (port.role !== "hip" && port.homingStatus === "homed") {
        sliderHomed.add(`${port.legId}:${port.role}`);
      }
    }
  }

  const neutralSolution = solveRobotBodyPose(
    config,
    createNeutralBodyPose(config),
    computeNominalWorldFeet(config)
  );

  const result = {} as Record<LegId, LegMotorAngles>;
  for (const legId of LEG_IDS) {
    const isRearHomed = sliderHomed.has(`${legId}:rearSlider`);
    const isFrontHomed = sliderHomed.has(`${legId}:frontSlider`);
    const actual = motorsByLeg[legId];

    if (isRearHomed && isFrontHomed) {
      result[legId] = actual;
      continue;
    }

    const hipRollDeg = motorAnglesToJoints(
      actual,
      config.drive,
      config.mounts[legId]
    ).hipRollDeg;
    const neutralJoints = neutralSolution.legs[legId].joints;
    const neutralMotors = jointsToMotorAngles(
      {
        hipRollDeg,
        rearSlider: neutralJoints.rearSlider,
        frontSlider: neutralJoints.frontSlider,
      },
      config.drive,
      config.mounts[legId]
    );

    result[legId] = {
      hipDeg: actual.hipDeg,
      rearSliderDeg: isRearHomed
        ? actual.rearSliderDeg
        : neutralMotors.rearSliderDeg,
      frontSliderDeg: isFrontHomed
        ? actual.frontSliderDeg
        : neutralMotors.frontSliderDeg,
    };
  }

  return result;
}
