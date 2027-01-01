import {
  DEVICE_TYPE,
  HUB_TYPE,
  HubCommandCancelledError,
  attachAnglePersistence,
  connectHub,
  createLocalStorageAngleStore,
  createMemoryAngleStore,
  createSimulatedTransport,
  webBluetoothTransport,
  type AnglePersistenceHandle,
  type AngleStore,
  type DisplayImageInput,
  type FlashProgress,
  type Hub,
  type HubImuSnapshot,
  type HubSnapshot,
  type PortName,
  type SpeakerTone,
} from "pybricks-direct";

import { DEFAULT_ROBOT_CONFIG } from "@/assembly";
import { HubSpeakerSynth } from "@/lib/audio";
import {
  CALIBRATION_ACTIVE_LIGHT_COLOR,
  CALIBRATION_ERROR_LIGHT_COLOR,
  CALIBRATION_SUCCESS_LIGHT_COLOR,
  LEG_IDS,
  clamp,
  computeNominalWorldFeet,
  createNeutralBodyPose,
  getCalibrationSoundCueTones,
  jointsToMotorAngles,
  motorAnglesToJoints,
  solveRobotBodyPose,
  type CalibrationSoundCue,
  type HubLightColor,
  type LegId,
  type LegMotorAngles,
  type RobotConfig,
} from "@/robot";

import {
  MAX_IMU_TARE_RAW_TILT_DEG,
  checkMotorDeviceMatch,
  clampMotorsToSoftLimits,
  getActuatorCalibrationSpec,
  getSimulatedDeviceIdForRole,
  getSimulatedMechanicalLimits,
  type ImuTareOffset,
  type ImuZeroResult,
  type SliderHomingStatus,
} from "./calibration";
import {
  buildDualHubSnapshot,
  getPortKey,
  resolveDisplayMotorsByLeg,
  type DualHubSnapshot,
  type HubTransportMode,
  type ManagedHubSnapshot,
  type PortTelemetryState,
} from "./hub-snapshot";
import { loadHardwareImuTare, saveHardwareImuTare } from "./imu-tare";
import {
  DEFAULT_ACTUATOR_MAPPINGS,
  HUB_IDS,
  cloneMotorsByLeg,
  getActuatorAngle,
  getHubMappings,
  setActuatorAngle,
  type ActuatorMapping,
  type HubId,
} from "./mapping";
import {
  DEFAULT_ANGLE_TOLERANCE_DEG,
  DEFAULT_MIN_MOTOR_SPEED_DEG_PER_SEC,
  maxMotorAngleErrorDeg,
  planCoordinatedMotorMoves,
  resolveActuatorMaxSpeedDegPerSec,
  type CoordinatedMoveOptions,
  type CoordinatedMovePlan,
} from "./motion";

export {
  resolveDisplayMotorsByLeg,
  type DualHubSnapshot,
  type HubTransportMode,
  type ManagedHubSnapshot,
  type PortTelemetryState,
};

type SnapshotListener = () => void;

const MAX_INTERPOLATION_DT_SEC = 0.06;
const DEFAULT_JOG_SPEED_DEG_PER_SEC = 180;
const HIP_ZERO_SPEED_DEG_PER_SEC = 240;
const SLIDER_HOMING_SPEED_DEG_PER_SEC = 450;
const SLIDER_HOMING_DUTY_LIMIT = 40;
const ANGLE_PERSISTENCE_TOLERANCE_DEG = 5;
const IMU_ZERO_SAMPLE_DURATION_MS = 600;
const IMU_ZERO_SAMPLE_INTERVAL_MS = 50;
const HARDWARE_ANGLE_STORAGE_PREFIX = "lego-quadruped:angles:";
const DEFAULT_SPEED_SCALE = 1;
const MIN_SPEED_SCALE = 0.2;
const MAX_SPEED_SCALE = 1;

const SIMULATED_HUB_DEVICES = [
  DEVICE_TYPE.MOTOR,
  DEVICE_TYPE.MOTOR,
  DEVICE_TYPE.MOTOR,
  DEVICE_TYPE.MOTOR,
  DEVICE_TYPE.MOTOR,
  DEVICE_TYPE.MOTOR,
];

function getSliderPortsForHub(
  hubId: HubId,
  mappings: readonly ActuatorMapping[]
): PortName[] {
  return getHubMappings(hubId, mappings)
    .filter((entry) => entry.role !== "hip")
    .map((entry) => entry.port);
}

export class DualHubController {
  private readonly mappings: readonly ActuatorMapping[];
  private readonly config: RobotConfig;
  private readonly listeners = new Set<SnapshotListener>();
  private readonly emergencyStopListeners = new Set<() => void>();
  private readonly hubs: Record<HubId, Hub | null> = {
    front: null,
    rear: null,
  };
  private readonly unsubscribers: Record<HubId, (() => void) | null> = {
    front: null,
    rear: null,
  };
  private readonly persistences: Record<HubId, AnglePersistenceHandle | null> =
    {
      front: null,
      rear: null,
    };
  private readonly hubSnapshots: Record<HubId, HubSnapshot | null> = {
    front: null,
    rear: null,
  };
  private readonly connectingHubs: Record<HubId, boolean> = {
    front: false,
    rear: false,
  };
  private readonly flashProgress: Record<HubId, FlashProgress | null> = {
    front: null,
    rear: null,
  };
  private readonly simulationAngleStore = createMemoryAngleStore();
  private hardwareAngleStore: AngleStore | null = null;
  private readonly simulationImuTares: Record<HubId, ImuTareOffset | null> = {
    front: null,
    rear: null,
  };
  private readonly hardwareImuTares: Record<HubId, ImuTareOffset | null> = {
    front: loadHardwareImuTare("front"),
    rear: loadHardwareImuTare("rear"),
  };
  private readonly sliderHoming = new Map<string, SliderHomingStatus>();
  private readonly speakerSynth = new HubSpeakerSynth();
  private mode: HubTransportMode = "simulation";
  private speedScale = DEFAULT_SPEED_SCALE;
  private readonly lastMotorAngles: Record<LegId, LegMotorAngles>;
  private readonly lastMotorSpeeds: Record<LegId, LegMotorAngles>;
  private targetMotorsByLeg: Record<LegId, LegMotorAngles> | null = null;
  private queuedMove: {
    readonly targetMotorsByLeg: Record<LegId, LegMotorAngles>;
    readonly options?: CoordinatedMoveOptions;
  } | null = null;
  private lastTelemetryMs = 0;
  private snapshot: DualHubSnapshot;
  private connectGeneration = 0;
  private moveGeneration = 0;
  private readonly pendingMovePorts = new Set<string>();
  private homingGeneration = 0;
  private imuZeroGeneration = 0;
  private isZeroingImu = false;

  constructor(
    initialMotors: Record<LegId, LegMotorAngles>,
    mappings: readonly ActuatorMapping[] = DEFAULT_ACTUATOR_MAPPINGS,
    config: RobotConfig = DEFAULT_ROBOT_CONFIG
  ) {
    this.mappings = mappings;
    this.config = config;
    this.lastMotorAngles = cloneMotorsByLeg(initialMotors);
    this.lastMotorSpeeds = {
      FL: { hipDeg: 0, rearSliderDeg: 0, frontSliderDeg: 0 },
      FR: { hipDeg: 0, rearSliderDeg: 0, frontSliderDeg: 0 },
      RL: { hipDeg: 0, rearSliderDeg: 0, frontSliderDeg: 0 },
      RR: { hipDeg: 0, rearSliderDeg: 0, frontSliderDeg: 0 },
    };
    for (const entry of this.mappings) {
      if (entry.role !== "hip") {
        this.sliderHoming.set(getPortKey(entry.hubId, entry.port), "unhomed");
      }
    }
    this.snapshot = this.buildSnapshot();
  }

  public subscribe = (listener: SnapshotListener): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  public getSnapshot = (): DualHubSnapshot => {
    return this.snapshot;
  };

  public getSpeedScale(): number {
    return this.speedScale;
  }

  public setSpeedScale(speedScale: number): boolean {
    if (!Number.isFinite(speedScale)) return false;
    const next = clamp(speedScale, MIN_SPEED_SCALE, MAX_SPEED_SCALE);
    if (Math.abs(next - this.speedScale) < 1e-4) return false;
    this.speedScale = next;
    this.emit();
    return true;
  }

  /**
   * Returns live telemetry motor angles with lightweight linear extrapolation
   * between 20 Hz hub telemetry packets so the 3D viewport renders smoothly at 60 fps.
   */
  public getInterpolatedMotors(
    nowMs = performance.now()
  ): Record<LegId, LegMotorAngles> {
    if (!this.snapshot.isMoving || this.lastTelemetryMs <= 0) {
      return this.snapshot.motorsByLeg;
    }

    const dtSec = Math.min(
      MAX_INTERPOLATION_DT_SEC,
      Math.max(0, (nowMs - this.lastTelemetryMs) / 1000)
    );
    if (dtSec <= 0) {
      return this.snapshot.motorsByLeg;
    }

    const result = cloneMotorsByLeg(this.lastMotorAngles);
    for (const entry of this.mappings) {
      const baseAngle = getActuatorAngle(
        this.lastMotorAngles,
        entry.legId,
        entry.role
      );
      const speed = getActuatorAngle(
        this.lastMotorSpeeds,
        entry.legId,
        entry.role
      );
      if (Math.abs(speed) < 0.5) continue;

      let extrapolated = baseAngle + speed * dtSec;
      if (this.targetMotorsByLeg) {
        const target = Math.round(
          getActuatorAngle(this.targetMotorsByLeg, entry.legId, entry.role)
        );
        if (speed > 0 && extrapolated > target) extrapolated = target;
        if (speed < 0 && extrapolated < target) extrapolated = target;
      }
      setActuatorAngle(result, entry.legId, entry.role, extrapolated);
    }
    return result;
  }

  public async setMode(mode: HubTransportMode): Promise<void> {
    if (this.mode === mode) return;
    this.mode = mode;
    this.clearActiveMove();
    this.homingGeneration++;
    this.imuZeroGeneration++;
    this.isZeroingImu = false;
    this.speakerSynth.stop();

    if (mode === "simulation") {
      await this.connectSimulation(this.lastMotorAngles);
      return;
    }

    this.connectGeneration++;
    await this.disconnectHubsOnly();
    this.resetSliderHomingStates();
    this.emit();
  }

  public async connectHub(hubId: HubId): Promise<void> {
    if (this.mode === "simulation") {
      const generation = this.connectGeneration;
      await this.disconnectSingleHub(hubId);
      if (generation !== this.connectGeneration) return;
      await this.connectSingleSimulationHub(
        hubId,
        this.lastMotorAngles,
        generation,
        false
      );
      return;
    }

    await this.connectSingleHardwareHub(hubId);
  }

  public async disconnectHub(hubId: HubId): Promise<void> {
    this.homingGeneration++;
    await this.disconnectSingleHub(hubId);
    this.setHubSlidersStatus(hubId, "unhomed");
    this.clearActiveMove();
    this.emit();
  }

  public async shutdownHub(hubId: HubId): Promise<void> {
    this.homingGeneration++;
    await this.shutdownSingleHub(hubId);
    this.setHubSlidersStatus(hubId, "unhomed");
    this.clearActiveMove();
    this.emit();
  }

  private getHardwareAngleStore(): AngleStore {
    if (!this.hardwareAngleStore) {
      this.hardwareAngleStore =
        typeof window !== "undefined"
          ? createLocalStorageAngleStore({
              keyPrefix: HARDWARE_ANGLE_STORAGE_PREFIX,
            })
          : createMemoryAngleStore();
    }
    return this.hardwareAngleStore;
  }

  private getLegHipRollDeg(legId: LegId): number {
    return motorAnglesToJoints(
      this.lastMotorAngles[legId],
      this.config.drive,
      this.config.mounts[legId]
    ).hipRollDeg;
  }

  public jogMotor(hubId: HubId, port: PortName, deltaDeg: number): void {
    const hub = this.hubs[hubId];
    const hubSnap = this.hubSnapshots[hubId];
    if (!hub || !hubSnap?.motors[port]) return;
    this.clearActiveMove();

    const currentAngle = hubSnap.motors[port].angle;
    let targetAngle = Math.round(currentAngle + deltaDeg);

    const mapping = this.mappings.find(
      (entry) => entry.hubId === hubId && entry.port === port
    );
    if (mapping) {
      const isSoftLimited =
        mapping.role === "hip" ||
        this.sliderHoming.get(getPortKey(hubId, port)) === "homed";
      if (isSoftLimited) {
        const spec = getActuatorCalibrationSpec(
          this.config,
          mapping.legId,
          mapping.role,
          this.getLegHipRollDeg(mapping.legId)
        );
        targetAngle = Math.round(
          clamp(targetAngle, spec.minAngleDeg, spec.maxAngleDeg)
        );
      }
    }

    this.runMotorTarget(hub, port, DEFAULT_JOG_SPEED_DEG_PER_SEC, targetAngle);
  }

  /**
   * Drives connected medium hip motors (ports C & D) to 0° and holds them
   * so legs can be assembled upright (upside down) at mechanical neutral.
   */
  public async zeroHips(hubId?: HubId): Promise<void> {
    this.clearActiveMove();
    const affectedHubs = await this.runForConnectedHips(hubId, (hub, port) =>
      hub.motor(port).runTarget(HIP_ZERO_SPEED_DEG_PER_SEC, 0, "hold")
    );
    if (affectedHubs.length > 0) {
      this.setCalibrationFeedback(
        affectedHubs,
        CALIBRATION_SUCCESS_LIGHT_COLOR,
        "calibration-hips-zero"
      );
    }
  }

  /** Releases (coasts) connected hip motors after mechanical assembly. */
  public async releaseHips(hubId?: HubId): Promise<void> {
    this.clearActiveMove();
    const affectedHubs = await this.runForConnectedHips(hubId, (hub, port) =>
      hub.motor(port).stop("coast")
    );
    if (affectedHubs.length > 0) {
      this.setCalibrationFeedback(
        affectedHubs,
        null,
        "calibration-hips-release"
      );
    }
  }

  private async runForConnectedHips(
    hubId: HubId | undefined,
    action: (hub: Hub, port: PortName) => Promise<unknown>
  ): Promise<HubId[]> {
    const targetHubs = hubId ? [hubId] : HUB_IDS;
    const tasks: Promise<unknown>[] = [];
    const affectedHubs: HubId[] = [];

    for (const id of targetHubs) {
      const hub = this.hubs[id];
      const snap = this.hubSnapshots[id];
      if (!hub || !snap) continue;

      let hasMatchedHip = false;
      for (const entry of getHubMappings(id, this.mappings)) {
        if (entry.role !== "hip") continue;
        const motor = snap.motors[entry.port];
        if (
          checkMotorDeviceMatch(
            "medium",
            snap.connectionState === "connected",
            Boolean(motor),
            motor?.deviceId
          ) !== "match"
        ) {
          continue;
        }
        hasMatchedHip = true;
        tasks.push(action(hub, entry.port).catch(() => {}));
      }
      if (hasMatchedHip) {
        affectedHubs.push(id);
      }
    }

    await Promise.all(tasks);
    return affectedHubs;
  }

  /**
   * Runs connected large slider motors outward until stalled to collapse the legs,
   * resets each encoder to its known outer-stop angle, returns to neutral, and saves the baseline.
   */
  public async homeSliders(hubId?: HubId): Promise<void> {
    const targetHubs = hubId ? [hubId] : HUB_IDS;
    const generation = ++this.homingGeneration;
    this.clearActiveMove();

    const neutralSolution = solveRobotBodyPose(
      this.config,
      createNeutralBodyPose(this.config),
      computeNominalWorldFeet(this.config)
    );
    const neutralByLeg = {} as Record<LegId, LegMotorAngles>;
    for (const legId of LEG_IDS) {
      const neutralJoints = neutralSolution.legs[legId].joints;
      neutralByLeg[legId] = jointsToMotorAngles(
        {
          ...neutralJoints,
          hipRollDeg: this.getLegHipRollDeg(legId),
        },
        this.config.drive,
        this.config.mounts[legId]
      );
    }

    const hubTasks: Promise<{ id: HubId; ok: boolean }>[] = [];
    const activeHubs: HubId[] = [];

    for (const id of targetHubs) {
      const hub = this.hubs[id];
      const snap = this.hubSnapshots[id];
      if (!hub || !snap || snap.connectionState !== "connected") continue;

      const sliderEntries = getHubMappings(id, this.mappings).filter(
        (entry) => entry.role !== "hip"
      );
      if (sliderEntries.length === 0) continue;

      const allSlidersMatched = sliderEntries.every((entry) => {
        const motor = snap.motors[entry.port];
        return (
          checkMotorDeviceMatch(
            "large",
            true,
            Boolean(motor),
            motor?.deviceId
          ) === "match"
        );
      });
      if (!allSlidersMatched) continue;

      for (const entry of sliderEntries) {
        this.sliderHoming.set(getPortKey(id, entry.port), "homing");
      }

      activeHubs.push(id);
      hubTasks.push(
        this.homeHubSliders(id, hub, sliderEntries, neutralByLeg, generation)
      );
    }

    if (activeHubs.length > 0) {
      this.setCalibrationFeedback(
        activeHubs,
        CALIBRATION_ACTIVE_LIGHT_COLOR,
        "calibration-start"
      );
    }

    this.emit();
    const outcomes = await Promise.all(hubTasks);
    if (generation !== this.homingGeneration || outcomes.length === 0) return;

    const succeededHubs = outcomes.filter((o) => o.ok).map((o) => o.id);
    const failedHubs = outcomes.filter((o) => !o.ok).map((o) => o.id);
    for (const id of succeededHubs) {
      this.setHubLight(id, CALIBRATION_SUCCESS_LIGHT_COLOR);
    }
    for (const id of failedHubs) {
      this.setHubLight(id, CALIBRATION_ERROR_LIGHT_COLOR);
    }
    this.playCalibrationSound(
      activeHubs,
      failedHubs.length > 0 ? "calibration-error" : "calibration-done"
    );
  }

  private async homeHubSliders(
    id: HubId,
    hub: Hub,
    sliderEntries: readonly ActuatorMapping[],
    neutralByLeg: Record<LegId, LegMotorAngles>,
    generation: number
  ): Promise<{ id: HubId; ok: boolean }> {
    const results = await Promise.all(
      sliderEntries.map(async (entry): Promise<boolean> => {
        const key = getPortKey(id, entry.port);
        const spec = getActuatorCalibrationSpec(
          this.config,
          entry.legId,
          entry.role,
          this.getLegHipRollDeg(entry.legId)
        );
        if (
          spec.collapseDirection === null ||
          spec.collapseStopAngleDeg === null
        ) {
          this.sliderHoming.set(key, "error");
          return false;
        }

        try {
          const motor = hub.motor(entry.port);
          await motor.runUntilStalled(
            spec.collapseDirection * SLIDER_HOMING_SPEED_DEG_PER_SEC,
            "coast",
            SLIDER_HOMING_DUTY_LIMIT
          );
          if (generation !== this.homingGeneration) return false;
          await motor.resetAngle(spec.collapseStopAngleDeg);
          if (generation !== this.homingGeneration) return false;
          return true;
        } catch (error) {
          if (generation !== this.homingGeneration) return false;
          this.sliderHoming.set(
            key,
            error instanceof HubCommandCancelledError ? "unhomed" : "error"
          );
          return false;
        } finally {
          if (generation === this.homingGeneration) {
            this.emit();
          }
        }
      })
    );

    if (generation !== this.homingGeneration) {
      return { id, ok: false };
    }

    const allOk = results.every(Boolean);
    if (allOk) {
      await Promise.all(
        sliderEntries.map(async (entry) => {
          const neutralAngle = Math.round(
            getActuatorAngle(neutralByLeg, entry.legId, entry.role)
          );
          await hub
            .motor(entry.port)
            .runTarget(SLIDER_HOMING_SPEED_DEG_PER_SEC, neutralAngle, "hold")
            .catch(() => {});
        })
      );
      if (generation !== this.homingGeneration) {
        return { id, ok: false };
      }
      for (const entry of sliderEntries) {
        this.sliderHoming.set(getPortKey(id, entry.port), "homed");
      }
      await this.persistences[id]?.saveNow().catch(() => {});
    } else {
      sliderEntries.forEach((entry, idx) => {
        if (results[idx]) {
          this.sliderHoming.set(getPortKey(id, entry.port), "homed");
        }
      });
    }
    this.emit();
    return { id, ok: allOk };
  }

  /**
   * Forgets persisted slider angles and marks sliders as unhomed.
   * Works identically in both simulation and hardware modes.
   */
  public async forgetHoming(hubId?: HubId): Promise<void> {
    this.homingGeneration++;
    this.clearActiveMove();
    const targetHubs = hubId ? [hubId] : HUB_IDS;

    await Promise.all(
      targetHubs.map(async (id) => {
        this.setHubSlidersStatus(id, "unhomed");
        const persistence = this.persistences[id];
        if (persistence) {
          await persistence.clear().catch(() => {});
        } else {
          const store =
            this.mode === "simulation"
              ? this.simulationAngleStore
              : this.getHardwareAngleStore();
          const storeKey =
            this.mode === "simulation" ? `sim-${id}-hub` : `quadruped-${id}`;
          await Promise.resolve(store.clear(storeKey)).catch(() => {});
        }
      })
    );

    this.emit();
  }

  private getActiveImuTares(): Record<HubId, ImuTareOffset | null> {
    return this.mode === "simulation"
      ? this.simulationImuTares
      : this.hardwareImuTares;
  }

  /**
   * Samples raw pitch/roll of each connected hub over a brief settle window,
   * averages the readings, and stores them as the level zero reference.
   * Refuses if no IMU telemetry is present or any hub exceeds the upright
   * sanity threshold (preventing upside-down calibration).
   */
  public async zeroImu(
    sampleDurationMs = IMU_ZERO_SAMPLE_DURATION_MS
  ): Promise<ImuZeroResult> {
    const collectConnectedImus = (): Array<{
      id: HubId;
      imu: HubImuSnapshot;
    }> => {
      const result: Array<{ id: HubId; imu: HubImuSnapshot }> = [];
      for (const hubId of HUB_IDS) {
        const raw = this.hubSnapshots[hubId];
        if (raw?.connectionState === "connected") {
          result.push({ id: hubId, imu: raw.imu });
        }
      }
      return result;
    };

    const initialHubs = collectConnectedImus();
    if (initialHubs.length === 0) {
      return { ok: false, reason: "no-imu" };
    }

    for (const { imu } of initialHubs) {
      if (
        Math.abs(imu.pitch) > MAX_IMU_TARE_RAW_TILT_DEG ||
        Math.abs(imu.roll) > MAX_IMU_TARE_RAW_TILT_DEG
      ) {
        this.setCalibrationFeedback(
          initialHubs.map((entry) => entry.id),
          CALIBRATION_ERROR_LIGHT_COLOR,
          "calibration-error"
        );
        return { ok: false, reason: "tilt-too-large" };
      }
    }

    const generation = ++this.imuZeroGeneration;
    this.isZeroingImu = true;
    for (const { id } of initialHubs) {
      this.setHubLight(id, CALIBRATION_ACTIVE_LIGHT_COLOR);
    }
    this.emit();

    const sums = new Map<
      HubId,
      { pitchSum: number; rollSum: number; count: number }
    >();
    const addSamples = (entries: Array<{ id: HubId; imu: HubImuSnapshot }>) => {
      for (const { id, imu } of entries) {
        const acc = sums.get(id) ?? { pitchSum: 0, rollSum: 0, count: 0 };
        acc.pitchSum += imu.pitch;
        acc.rollSum += imu.roll;
        acc.count += 1;
        sums.set(id, acc);
      }
    };

    addSamples(initialHubs);

    const deadline = Date.now() + Math.max(0, sampleDurationMs);
    while (Date.now() < deadline) {
      await new Promise((resolve) =>
        setTimeout(
          resolve,
          Math.min(
            IMU_ZERO_SAMPLE_INTERVAL_MS,
            Math.max(1, deadline - Date.now())
          )
        )
      );
      if (generation !== this.imuZeroGeneration) {
        return { ok: false, reason: "no-imu" };
      }
      addSamples(collectConnectedImus());
    }

    if (generation !== this.imuZeroGeneration) {
      return { ok: false, reason: "no-imu" };
    }

    this.isZeroingImu = false;

    const averaged: Array<{ id: HubId; tare: ImuTareOffset }> = [];
    for (const [id, acc] of sums.entries()) {
      if (acc.count === 0) continue;
      const pitchDeg = acc.pitchSum / acc.count;
      const rollDeg = acc.rollSum / acc.count;
      if (
        Math.abs(pitchDeg) > MAX_IMU_TARE_RAW_TILT_DEG ||
        Math.abs(rollDeg) > MAX_IMU_TARE_RAW_TILT_DEG
      ) {
        this.setCalibrationFeedback(
          initialHubs.map((entry) => entry.id),
          CALIBRATION_ERROR_LIGHT_COLOR,
          "calibration-error"
        );
        this.emit();
        return { ok: false, reason: "tilt-too-large" };
      }
      averaged.push({ id, tare: { pitchDeg, rollDeg } });
    }

    if (averaged.length === 0) {
      this.emit();
      return { ok: false, reason: "no-imu" };
    }

    const tares = this.getActiveImuTares();
    for (const { id, tare } of averaged) {
      tares[id] = tare;
      if (this.mode === "hardware") {
        saveHardwareImuTare(id, tare);
      }
    }

    this.setCalibrationFeedback(
      averaged.map((entry) => entry.id),
      CALIBRATION_SUCCESS_LIGHT_COLOR,
      "calibration-done"
    );
    this.emit();
    return { ok: true };
  }

  /**
   * Clears stored IMU zero offsets for one or both hubs in the active mode.
   */
  public clearImuZero(hubId?: HubId): void {
    this.imuZeroGeneration++;
    this.isZeroingImu = false;
    const targetHubs = hubId ? [hubId] : HUB_IDS;
    const tares = this.getActiveImuTares();
    for (const id of targetHubs) {
      tares[id] = null;
      if (this.mode === "hardware") {
        saveHardwareImuTare(id, null);
      }
    }
    this.emit();
  }

  public async connectSimulation(
    initialMotors: Record<LegId, LegMotorAngles>
  ): Promise<void> {
    this.mode = "simulation";
    const generation = ++this.connectGeneration;
    this.homingGeneration++;
    await this.disconnectHubsOnly();
    if (generation !== this.connectGeneration) return;

    await Promise.all(
      HUB_IDS.map((hubId) =>
        this.connectSingleSimulationHub(hubId, initialMotors, generation, true)
      )
    );
  }

  private async attachHubSession(
    hubId: HubId,
    hub: Hub,
    store: AngleStore,
    storeKey: string,
    generation: number,
    seedAngles?: readonly { readonly port: PortName; readonly angle: number }[]
  ): Promise<void> {
    const persistence = attachAnglePersistence(hub, {
      hubId: storeKey,
      store,
      ports: getSliderPortsForHub(hubId, this.mappings),
      policy: "all-motors",
      toleranceDeg: ANGLE_PERSISTENCE_TOLERANCE_DEG,
    });

    this.hubs[hubId] = hub;
    this.persistences[hubId] = persistence;
    this.hubSnapshots[hubId] = hub.snapshot;
    this.unsubscribers[hubId] = hub.subscribe((next) => {
      if (generation !== this.connectGeneration) return;
      this.hubSnapshots[hubId] = next;
      this.syncFromTelemetry();
    });

    let restore;
    try {
      restore = await persistence.ready;
    } catch (err) {
      if (generation !== this.connectGeneration) return;
      throw err;
    }
    if (generation !== this.connectGeneration) return;

    if (seedAngles) {
      // Seed exact multi-turn angles after boot telemetry so rawOffset stays accurate.
      try {
        await Promise.all(
          seedAngles.map(({ port, angle }) => hub.motor(port).resetAngle(angle))
        );
      } catch (err) {
        if (generation !== this.connectGeneration) return;
        throw err;
      }
      if (generation !== this.connectGeneration) return;
      await persistence.saveNow().catch(() => {});
      this.setHubSlidersStatus(hubId, "homed");
    } else {
      this.setHubSlidersStatus(
        hubId,
        restore.status === "restored" ? "homed" : "unhomed"
      );
      this.setCalibrationFeedback(
        [hubId],
        CALIBRATION_SUCCESS_LIGHT_COLOR,
        "calibration-connect"
      );
    }

    this.syncFromTelemetry();
  }

  private async connectSingleSimulationHub(
    hubId: HubId,
    initialMotors: Record<LegId, LegMotorAngles>,
    generation: number,
    seedAsHomed: boolean
  ): Promise<void> {
    const hubMappings = getHubMappings(hubId, this.mappings);
    const initialAngles = hubMappings.map((entry) =>
      Math.round(getActuatorAngle(initialMotors, entry.legId, entry.role))
    );
    const motorDeviceIds = hubMappings.map((entry) =>
      getSimulatedDeviceIdForRole(entry.role)
    );
    const motorMechanicalLimits = hubMappings.map((entry) =>
      getSimulatedMechanicalLimits(this.config, entry.legId, entry.role)
    );

    const transport = createSimulatedTransport({
      deviceId: `sim-${hubId}-hub`,
      name: hubId === "front" ? "Front Hub" : "Rear Hub",
      hubType: HUB_TYPE.PRIME_HUB,
      devices: [...SIMULATED_HUB_DEVICES],
      initialMotorAngles: initialAngles,
      motorDeviceIds,
      motorMechanicalLimits,
      writeLatencyMs: 2,
    });

    const hub = await connectHub({ transport, fastStart: true });
    if (generation !== this.connectGeneration) {
      await hub.disconnect({ stopProgram: false }).catch(() => {});
      return;
    }

    const seedAngles = seedAsHomed
      ? hubMappings.map((entry, idx) => ({
          port: entry.port,
          angle: initialAngles[idx] ?? 0,
        }))
      : undefined;

    await this.attachHubSession(
      hubId,
      hub,
      this.simulationAngleStore,
      `sim-${hubId}-hub`,
      generation,
      seedAngles
    );
  }

  private async connectSingleHardwareHub(hubId: HubId): Promise<void> {
    const generation = this.connectGeneration;
    await this.disconnectSingleHub(hubId);
    if (generation !== this.connectGeneration) return;

    this.connectingHubs[hubId] = true;
    this.flashProgress[hubId] = null;
    this.emit();

    try {
      const hub = await connectHub({
        transport: webBluetoothTransport(),
        fastStart: true,
        onFlashProgress: (progress) => {
          if (generation !== this.connectGeneration) return;
          this.flashProgress[hubId] = progress;
          this.emit();
        },
      });

      if (generation !== this.connectGeneration) {
        await hub.disconnect({ stopProgram: false }).catch(() => {});
        return;
      }

      await this.attachHubSession(
        hubId,
        hub,
        this.getHardwareAngleStore(),
        `quadruped-${hubId}`,
        generation
      );
    } catch {
      // User cancelled Web Bluetooth picker or connection failed; keep hub disconnected.
      this.setHubSlidersStatus(hubId, "unhomed");
    } finally {
      if (generation === this.connectGeneration) {
        this.connectingHubs[hubId] = false;
        this.flashProgress[hubId] = null;
        this.emit();
      }
    }
  }

  private runMotorTarget(
    hub: Hub,
    port: PortName,
    speedDegPerSec: number,
    targetAngleDeg: number,
    moveTracking?: { readonly generation: number; readonly portKey: string }
  ): void {
    const onSettled = () => {
      if (!moveTracking || moveTracking.generation !== this.moveGeneration) {
        return;
      }
      this.pendingMovePorts.delete(moveTracking.portKey);
      if (this.checkActiveMoveSettled()) return;
      this.emit();
    };

    void hub
      .motor(port)
      .runTarget(speedDegPerSec, targetAngleDeg, "hold")
      .then(onSettled, onSettled);
  }

  private clearActiveMove(): void {
    this.moveGeneration++;
    this.pendingMovePorts.clear();
    this.targetMotorsByLeg = null;
    this.queuedMove = null;
  }

  public moveToTargets(
    targetMotorsByLeg: Record<LegId, LegMotorAngles>,
    options?: CoordinatedMoveOptions
  ): CoordinatedMovePlan {
    this.queuedMove = null;
    if (!this.snapshot.connected || !this.snapshot.allSlidersHomed) {
      return { moves: [], durationSec: 0, maxDeltaDeg: 0 };
    }

    const previousTargets = this.targetMotorsByLeg;
    const safeTargets = clampMotorsToSoftLimits(this.config, targetMotorsByLeg);

    const plan = planCoordinatedMotorMoves(this.lastMotorAngles, safeTargets, {
      getMaxSpeedDegPerSec: (mapping) =>
        resolveActuatorMaxSpeedDegPerSec(
          this.config.drive,
          mapping.role,
          this.hubSnapshots[mapping.hubId]?.motors[mapping.port]?.limits?.speed
        ),
      speedScale: this.speedScale,
      ...options,
      mappings: this.mappings,
    });

    const plannedKeys = new Set(
      plan.moves.map((move) =>
        getPortKey(move.mapping.hubId, move.mapping.port)
      )
    );
    const preemptMoves: Array<{
      mapping: ActuatorMapping;
      targetAngleDeg: number;
    }> = [];

    for (const mapping of this.mappings) {
      if (plannedKeys.has(getPortKey(mapping.hubId, mapping.port))) continue;
      const targetAngleDeg = Math.round(
        getActuatorAngle(safeTargets, mapping.legId, mapping.role)
      );
      const motor = this.hubSnapshots[mapping.hubId]?.motors[mapping.port];
      const hadDifferentTarget =
        previousTargets !== null &&
        Math.round(
          getActuatorAngle(previousTargets, mapping.legId, mapping.role)
        ) !== targetAngleDeg;
      const isActive = Boolean(motor?.busy);
      if (hadDifferentTarget || isActive) {
        preemptMoves.push({ mapping, targetAngleDeg });
      }
    }

    const generation = ++this.moveGeneration;
    this.pendingMovePorts.clear();

    for (const move of plan.moves) {
      const hub = this.hubs[move.mapping.hubId];
      if (!hub) continue;
      const portKey = getPortKey(move.mapping.hubId, move.mapping.port);
      this.pendingMovePorts.add(portKey);
      this.runMotorTarget(
        hub,
        move.mapping.port,
        move.speedDegPerSec,
        move.targetAngleDeg,
        { generation, portKey }
      );
    }

    for (const { mapping, targetAngleDeg } of preemptMoves) {
      const hub = this.hubs[mapping.hubId];
      if (!hub) continue;
      const portKey = getPortKey(mapping.hubId, mapping.port);
      this.pendingMovePorts.add(portKey);
      this.runMotorTarget(
        hub,
        mapping.port,
        DEFAULT_MIN_MOTOR_SPEED_DEG_PER_SEC,
        targetAngleDeg,
        { generation, portKey }
      );
    }

    this.targetMotorsByLeg =
      this.pendingMovePorts.size === 0 ? null : cloneMotorsByLeg(safeTargets);
    this.emit();

    return plan;
  }

  /**
   * Moves through an intermediate waypoint (such as neutral stance) before
   * advancing to the final target once the waypoint settles. Skips the waypoint
   * if the robot is already at the waypoint or already at the final target.
   */
  public moveToTargetsVia(
    waypointMotorsByLeg: Record<LegId, LegMotorAngles>,
    targetMotorsByLeg: Record<LegId, LegMotorAngles>,
    options?: CoordinatedMoveOptions
  ): CoordinatedMovePlan {
    this.queuedMove = null;
    if (!this.snapshot.connected || !this.snapshot.allSlidersHomed) {
      return { moves: [], durationSec: 0, maxDeltaDeg: 0 };
    }

    const tolerance = options?.toleranceDeg ?? DEFAULT_ANGLE_TOLERANCE_DEG;
    const safeWaypoint = clampMotorsToSoftLimits(
      this.config,
      waypointMotorsByLeg
    );
    const safeTarget = clampMotorsToSoftLimits(this.config, targetMotorsByLeg);

    if (
      maxMotorAngleErrorDeg(this.lastMotorAngles, safeTarget, this.mappings) <=
      tolerance
    ) {
      return this.moveToTargets(safeTarget, options);
    }

    if (
      maxMotorAngleErrorDeg(
        this.lastMotorAngles,
        safeWaypoint,
        this.mappings
      ) <= tolerance
    ) {
      return this.moveToTargets(safeTarget, options);
    }

    const plan = this.moveToTargets(safeWaypoint, options);
    if (!this.snapshot.isMoving) {
      return this.moveToTargets(safeTarget, options);
    }

    this.queuedMove = {
      targetMotorsByLeg: cloneMotorsByLeg(safeTarget),
      options,
    };
    return plan;
  }

  public setHubLight(hubId: HubId, color: HubLightColor | null): void {
    const hub = this.hubs[hubId];
    if (!hub || this.hubSnapshots[hubId]?.connectionState !== "connected") {
      return;
    }
    if (color) {
      hub.light.on(color);
    } else {
      hub.light.off();
    }
  }

  public setHubLights(
    front?: HubLightColor | null,
    rear?: HubLightColor | null
  ): void {
    if (front !== undefined) this.setHubLight("front", front);
    if (rear !== undefined) this.setHubLight("rear", rear);
  }

  public clearHubLights(): void {
    this.setHubLights(null, null);
  }

  public setHubDisplay(hubId: HubId, image: DisplayImageInput | null): void {
    const hub = this.hubs[hubId];
    if (!hub || this.hubSnapshots[hubId]?.connectionState !== "connected") {
      return;
    }
    if (image) {
      hub.display.image(image);
    } else {
      hub.display.off();
    }
  }

  public setHubDisplays(
    front?: DisplayImageInput | null,
    rear?: DisplayImageInput | null
  ): void {
    if (front !== undefined) this.setHubDisplay("front", front);
    if (rear !== undefined) this.setHubDisplay("rear", rear);
  }

  public clearHubDisplays(): void {
    this.setHubDisplays(null, null);
  }

  public playHubSound(hubId: HubId, tones: readonly SpeakerTone[]): void {
    const hub = this.hubs[hubId];
    const snap = this.hubSnapshots[hubId];
    if (!hub || snap?.connectionState !== "connected") {
      return;
    }
    void hub.speaker.playTones(tones).catch(() => {
      // Preemption by a newer sound or stop rejects the previous command.
    });
    if (this.mode === "simulation") {
      this.speakerSynth.playTones(tones, snap.speaker.volume);
    }
  }

  public stopHubSound(hubId?: HubId): void {
    const targetHubs = hubId ? [hubId] : HUB_IDS;
    for (const id of targetHubs) {
      const hub = this.hubs[id];
      if (!hub || this.hubSnapshots[id]?.connectionState !== "connected") {
        continue;
      }
      void hub.speaker.stop().catch(() => {});
    }
    this.speakerSynth.stop();
  }

  private playCalibrationSound(
    hubs: readonly HubId[],
    cue: CalibrationSoundCue
  ): void {
    const soundHub = hubs.includes("front") ? "front" : hubs[0];
    if (!soundHub) return;
    this.playHubSound(soundHub, getCalibrationSoundCueTones(cue));
  }

  private setCalibrationFeedback(
    hubs: readonly HubId[],
    color: HubLightColor | null,
    cue?: CalibrationSoundCue
  ): void {
    for (const id of hubs) {
      this.setHubLight(id, color);
    }
    if (cue) {
      this.playCalibrationSound(hubs, cue);
    }
  }

  public clearHubEffects(): void {
    this.clearHubLights();
    this.clearHubDisplays();
    this.stopHubSound();
  }

  public onEmergencyStop(listener: () => void): () => void {
    this.emergencyStopListeners.add(listener);
    return () => {
      this.emergencyStopListeners.delete(listener);
    };
  }

  public emergencyStop(): void {
    this.homingGeneration++;
    this.clearActiveMove();
    this.stopHubSound();
    let wasHoming = false;
    for (const entry of this.mappings) {
      if (entry.role !== "hip") {
        const key = getPortKey(entry.hubId, entry.port);
        if (this.sliderHoming.get(key) === "homing") {
          this.sliderHoming.set(key, "unhomed");
          wasHoming = true;
        }
      }
      const hub = this.hubs[entry.hubId];
      if (!hub || !this.hubSnapshots[entry.hubId]?.motors[entry.port]) continue;
      void hub
        .motor(entry.port)
        .stop("brake")
        .catch(() => {});
    }
    if (wasHoming) {
      this.clearHubLights();
    }
    this.emit();
    for (const listener of this.emergencyStopListeners) {
      listener();
    }
  }

  private setHubSlidersStatus(hubId: HubId, status: SliderHomingStatus): void {
    for (const entry of getHubMappings(hubId, this.mappings)) {
      if (entry.role !== "hip") {
        this.sliderHoming.set(getPortKey(hubId, entry.port), status);
      }
    }
  }

  private resetSliderHomingStates(): void {
    for (const hubId of HUB_IDS) {
      this.setHubSlidersStatus(hubId, "unhomed");
    }
  }

  private areHubSlidersHomed(hubId: HubId): boolean {
    const sliderPorts = getSliderPortsForHub(hubId, this.mappings);
    return (
      sliderPorts.length > 0 &&
      sliderPorts.every(
        (port) => this.sliderHoming.get(getPortKey(hubId, port)) === "homed"
      )
    );
  }

  private async flushHubPersistence(hubId: HubId): Promise<void> {
    if (!this.areHubSlidersHomed(hubId)) return;
    await this.persistences[hubId]?.saveNow().catch(() => {});
  }

  private detachSingleHub(hubId: HubId): Hub | null {
    this.connectingHubs[hubId] = false;
    this.flashProgress[hubId] = null;
    this.persistences[hubId]?.dispose();
    this.persistences[hubId] = null;
    this.unsubscribers[hubId]?.();
    this.unsubscribers[hubId] = null;
    const hub = this.hubs[hubId];
    this.hubs[hubId] = null;
    this.hubSnapshots[hubId] = null;
    return hub;
  }

  private async disconnectSingleHub(hubId: HubId): Promise<void> {
    await this.flushHubPersistence(hubId);
    const hub = this.detachSingleHub(hubId);
    if (hub) {
      await hub.disconnect({ stopProgram: true }).catch(() => {});
    }
  }

  private async shutdownSingleHub(hubId: HubId): Promise<void> {
    await this.flushHubPersistence(hubId);
    const hub = this.detachSingleHub(hubId);
    if (hub) {
      await hub.shutdown().catch(() => {
        // Hub disconnects during shutdown
      });
    }
  }

  private async disconnectHubsOnly(): Promise<void> {
    await Promise.all(HUB_IDS.map((hubId) => this.disconnectSingleHub(hubId)));
  }

  public async disconnectAll(): Promise<void> {
    this.connectGeneration++;
    this.homingGeneration++;
    this.imuZeroGeneration++;
    this.isZeroingImu = false;
    this.speakerSynth.stop();
    await this.disconnectHubsOnly();
    this.resetSliderHomingStates();
    this.clearActiveMove();
    this.emit();
  }

  public async shutdownAll(): Promise<void> {
    this.connectGeneration++;
    this.homingGeneration++;
    this.imuZeroGeneration++;
    this.isZeroingImu = false;
    this.speakerSynth.stop();
    await Promise.all(HUB_IDS.map((hubId) => this.shutdownSingleHub(hubId)));
    this.resetSliderHomingStates();
    this.clearActiveMove();
    this.emit();
  }

  public dispose(): void {
    this.connectGeneration++;
    this.homingGeneration++;
    this.imuZeroGeneration++;
    this.isZeroingImu = false;
    this.clearActiveMove();
    this.speakerSynth.dispose();
    this.listeners.clear();
    this.emergencyStopListeners.clear();
    void this.disconnectHubsOnly();
  }

  private checkActiveMoveSettled(): boolean {
    if (!this.targetMotorsByLeg) return false;

    const anyStalled = this.mappings.some((entry) => {
      const motor = this.hubSnapshots[entry.hubId]?.motors[entry.port];
      return motor?.stalled ?? false;
    });
    if (anyStalled) {
      this.queuedMove = null;
    }

    if (this.pendingMovePorts.size > 0) return false;

    const anyBusy = this.mappings.some((entry) => {
      const motor = this.hubSnapshots[entry.hubId]?.motors[entry.port];
      return motor?.busy ?? false;
    });
    if (anyBusy) return false;

    const nextMove = this.queuedMove;
    if (nextMove) {
      this.queuedMove = null;
      this.moveToTargets(nextMove.targetMotorsByLeg, nextMove.options);
      return true;
    }

    this.targetMotorsByLeg = null;
    return false;
  }

  private syncFromTelemetry(): void {
    this.lastTelemetryMs = performance.now();
    for (const entry of this.mappings) {
      const hubSnap = this.hubSnapshots[entry.hubId];
      const motor = hubSnap?.motors[entry.port];
      if (!motor) continue;
      setActuatorAngle(
        this.lastMotorAngles,
        entry.legId,
        entry.role,
        motor.angle
      );
      setActuatorAngle(
        this.lastMotorSpeeds,
        entry.legId,
        entry.role,
        motor.speed
      );
    }

    if (this.checkActiveMoveSettled()) {
      return;
    }

    this.emit();
  }

  private buildSnapshot(): DualHubSnapshot {
    return buildDualHubSnapshot({
      mode: this.mode,
      mappings: this.mappings,
      hubSnapshots: this.hubSnapshots,
      connectingHubs: this.connectingHubs,
      flashProgress: this.flashProgress,
      sliderHoming: this.sliderHoming,
      activeImuTares: this.getActiveImuTares(),
      isZeroingImu: this.isZeroingImu,
      speedScale: this.speedScale,
      lastTelemetryMs: this.lastTelemetryMs,
      lastMotorAngles: this.lastMotorAngles,
      targetMotorsByLeg: this.targetMotorsByLeg,
      hasPendingMoveCommands: this.pendingMovePorts.size > 0,
    });
  }

  private emit(): void {
    this.snapshot = this.buildSnapshot();
    for (const listener of this.listeners) {
      listener();
    }
  }
}
