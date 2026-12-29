import {
  DEVICE_TYPE,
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
  type Hub,
  type HubBatterySnapshot,
  type HubConnectionState,
  type HubDisplaySnapshot,
  type HubImuSnapshot,
  type HubLightSnapshot,
  type HubSnapshot,
  type HubSpeakerSnapshot,
  type PortName,
  type SpeakerTone,
} from "pybricks-direct";

import { DEFAULT_ROBOT_CONFIG } from "@/assembly";
import { HubSpeakerSynth } from "@/lib/audio";
import {
  EMPTY_DISPLAY_PIXELS,
  LEG_IDS,
  clamp,
  computeNominalWorldFeet,
  createNeutralBodyPose,
  jointsToMotorAngles,
  motorAnglesToJoints,
  solveRobotBodyPose,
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
  type MotorDeviceMatch,
  type SliderHomingStatus,
} from "./calibration";
import {
  DEFAULT_ACTUATOR_MAPPINGS,
  HUB_IDS,
  cloneMotorsByLeg,
  getActuatorAngle,
  getActuatorMotorSize,
  getHubMappings,
  setActuatorAngle,
  type ActuatorMapping,
  type ActuatorRole,
  type HubId,
} from "./mapping";
import {
  DEFAULT_ANGLE_TOLERANCE_DEG,
  planCoordinatedMotorMoves,
  type CoordinatedMoveOptions,
  type CoordinatedMovePlan,
} from "./motion";

export type HubTransportMode = "simulated" | "hardware";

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
  readonly lastTelemetryMs: number;
  readonly hubs: Record<HubId, ManagedHubSnapshot>;
  readonly motorsByLeg: Record<LegId, LegMotorAngles>;
  readonly targetMotorsByLeg: Record<LegId, LegMotorAngles> | null;
}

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
const HARDWARE_IMU_TARE_STORAGE_PREFIX = "lego-quadruped:imu-tare:";

function loadHardwareImuTare(hubId: HubId): ImuTareOffset | null {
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

function saveHardwareImuTare(hubId: HubId, tare: ImuTareOffset | null): void {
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

function applyImuTare(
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

function getPortKey(hubId: HubId, port: PortName): string {
  return `${hubId}:${port}`;
}

function createEmptyHubSnapshot(
  hubId: HubId,
  mode: HubTransportMode,
  connectionState: HubConnectionState,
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

export class DualHubController {
  private readonly mappings: readonly ActuatorMapping[];
  private readonly config: RobotConfig;
  private readonly listeners = new Set<SnapshotListener>();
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
  private readonly simulatedAngleStore = createMemoryAngleStore();
  private hardwareAngleStore: AngleStore | null = null;
  private readonly simulatedImuTares: Record<HubId, ImuTareOffset | null> = {
    front: null,
    rear: null,
  };
  private readonly hardwareImuTares: Record<HubId, ImuTareOffset | null> = {
    front: loadHardwareImuTare("front"),
    rear: loadHardwareImuTare("rear"),
  };
  private readonly sliderHoming = new Map<string, SliderHomingStatus>();
  private readonly speakerSynth = new HubSpeakerSynth();
  private mode: HubTransportMode = "simulated";
  private readonly lastMotorAngles: Record<LegId, LegMotorAngles>;
  private readonly lastMotorSpeeds: Record<LegId, LegMotorAngles>;
  private targetMotorsByLeg: Record<LegId, LegMotorAngles> | null = null;
  private lastTelemetryMs = 0;
  private snapshot: DualHubSnapshot;
  private connectGeneration = 0;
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
    this.targetMotorsByLeg = null;
    this.homingGeneration++;
    this.imuZeroGeneration++;
    this.isZeroingImu = false;
    this.speakerSynth.stop();

    if (mode === "simulated") {
      await this.connectSimulated(this.lastMotorAngles);
      return;
    }

    this.connectGeneration++;
    await this.disconnectHubsOnly();
    this.resetSliderHomingStates();
    this.emit();
  }

  public async connectHub(hubId: HubId): Promise<void> {
    if (this.mode === "simulated") {
      const generation = this.connectGeneration;
      await this.disconnectSingleHub(hubId);
      if (generation !== this.connectGeneration) return;
      await this.connectSingleSimulatedHub(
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
    this.targetMotorsByLeg = null;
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

    void hub
      .motor(port)
      .runTarget(DEFAULT_JOG_SPEED_DEG_PER_SEC, targetAngle, "hold")
      .catch(() => {
        // Preemption by a newer move or E-stop rejects the previous command.
      });
  }

  /**
   * Drives connected medium hip motors (ports C & D) to 0° and holds them
   * so legs can be assembled upright (upside down) at mechanical neutral.
   */
  public async zeroHips(hubId?: HubId): Promise<void> {
    const targetHubs = hubId ? [hubId] : HUB_IDS;
    const tasks: Promise<unknown>[] = [];

    for (const id of targetHubs) {
      const hub = this.hubs[id];
      const snap = this.hubSnapshots[id];
      if (!hub || !snap) continue;

      for (const entry of getHubMappings(id, this.mappings)) {
        if (entry.role !== "hip") continue;
        if (!snap.motors[entry.port]) continue;
        tasks.push(
          hub
            .motor(entry.port)
            .runTarget(HIP_ZERO_SPEED_DEG_PER_SEC, 0, "hold")
            .catch(() => {})
        );
      }
    }

    await Promise.all(tasks);
  }

  /** Releases (coasts) connected hip motors after mechanical assembly. */
  public async releaseHips(hubId?: HubId): Promise<void> {
    const targetHubs = hubId ? [hubId] : HUB_IDS;
    const tasks: Promise<unknown>[] = [];

    for (const id of targetHubs) {
      const hub = this.hubs[id];
      const snap = this.hubSnapshots[id];
      if (!hub || !snap) continue;

      for (const entry of getHubMappings(id, this.mappings)) {
        if (entry.role !== "hip") continue;
        if (!snap.motors[entry.port]) continue;
        tasks.push(
          hub
            .motor(entry.port)
            .stop("coast")
            .catch(() => {})
        );
      }
    }

    await Promise.all(tasks);
  }

  /**
   * Runs connected large slider motors outward until stalled to collapse the legs,
   * resets each encoder to its known outer-stop angle, returns to neutral, and saves the baseline.
   */
  public async homeSliders(hubId?: HubId): Promise<void> {
    const targetHubs = hubId ? [hubId] : HUB_IDS;
    const generation = ++this.homingGeneration;
    this.targetMotorsByLeg = null;

    const neutralSolution = solveRobotBodyPose(
      this.config,
      createNeutralBodyPose(this.config),
      computeNominalWorldFeet(this.config)
    );
    const neutralByLeg = {} as Record<LegId, LegMotorAngles>;
    for (const legId of ["FL", "FR", "RL", "RR"] as const) {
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

    const hubTasks: Promise<void>[] = [];

    for (const id of targetHubs) {
      const hub = this.hubs[id];
      const snap = this.hubSnapshots[id];
      if (!hub || !snap) continue;

      const sliderEntries = getHubMappings(id, this.mappings).filter(
        (entry) => entry.role !== "hip" && Boolean(snap.motors[entry.port])
      );
      if (sliderEntries.length === 0) continue;

      for (const entry of sliderEntries) {
        this.sliderHoming.set(getPortKey(id, entry.port), "homing");
      }

      hubTasks.push(
        (async () => {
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
                  error instanceof HubCommandCancelledError
                    ? "unhomed"
                    : "error"
                );
                return false;
              } finally {
                if (generation === this.homingGeneration) {
                  this.emit();
                }
              }
            })
          );

          if (generation !== this.homingGeneration) return;

          if (results.every(Boolean)) {
            await Promise.all(
              sliderEntries.map(async (entry) => {
                const neutralAngle = Math.round(
                  getActuatorAngle(neutralByLeg, entry.legId, entry.role)
                );
                await hub
                  .motor(entry.port)
                  .runTarget(
                    SLIDER_HOMING_SPEED_DEG_PER_SEC,
                    neutralAngle,
                    "hold"
                  )
                  .catch(() => {});
              })
            );
            if (generation !== this.homingGeneration) return;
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
        })()
      );
    }

    this.emit();
    await Promise.all(hubTasks);
  }

  /**
   * Forgets persisted slider angles and marks sliders as unhomed.
   * Works identically in both simulated and hardware modes.
   */
  public async forgetHoming(hubId?: HubId): Promise<void> {
    this.homingGeneration++;
    this.targetMotorsByLeg = null;
    const targetHubs = hubId ? [hubId] : HUB_IDS;

    await Promise.all(
      targetHubs.map(async (id) => {
        this.setHubSlidersStatus(id, "unhomed");
        const persistence = this.persistences[id];
        if (persistence) {
          await persistence.clear().catch(() => {});
        } else {
          const store =
            this.mode === "simulated"
              ? this.simulatedAngleStore
              : this.getHardwareAngleStore();
          const storeKey =
            this.mode === "simulated" ? `sim-${id}-hub` : `quadruped-${id}`;
          await Promise.resolve(store.clear(storeKey)).catch(() => {});
        }
      })
    );

    this.emit();
  }

  private getActiveImuTares(): Record<HubId, ImuTareOffset | null> {
    return this.mode === "simulated"
      ? this.simulatedImuTares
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
        return { ok: false, reason: "tilt-too-large" };
      }
    }

    const generation = ++this.imuZeroGeneration;
    this.isZeroingImu = true;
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

  public async connectSimulated(
    initialMotors: Record<LegId, LegMotorAngles>
  ): Promise<void> {
    this.mode = "simulated";
    const generation = ++this.connectGeneration;
    this.homingGeneration++;
    await this.disconnectHubsOnly();
    if (generation !== this.connectGeneration) return;

    await Promise.all(
      HUB_IDS.map((hubId) =>
        this.connectSingleSimulatedHub(hubId, initialMotors, generation, true)
      )
    );
  }

  private async connectSingleSimulatedHub(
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
      devices: [...SIMULATED_HUB_DEVICES],
      initialMotorAngles: initialAngles,
      motorDeviceIds,
      motorMechanicalLimits,
      writeLatencyMs: 2,
    });

    const hub = await connectHub({
      transport,
      fastStart: true,
    });

    if (generation !== this.connectGeneration) {
      await hub.disconnect({ stopProgram: false }).catch(() => {});
      return;
    }

    const sliderPorts = getSliderPortsForHub(hubId, this.mappings);

    if (seedAsHomed) {
      // Seed exact multi-turn angles so simulated mode starts ready to drive.
      await Promise.all(
        hubMappings.map((entry, idx) =>
          hub.motor(entry.port).resetAngle(initialAngles[idx])
        )
      );
      if (generation !== this.connectGeneration) {
        await hub.disconnect({ stopProgram: false }).catch(() => {});
        return;
      }
    }

    const persistence = attachAnglePersistence(hub, {
      hubId: `sim-${hubId}-hub`,
      store: this.simulatedAngleStore,
      ports: sliderPorts,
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

    if (seedAsHomed) {
      await persistence.ready;
      if (generation !== this.connectGeneration) return;
      await persistence.saveNow().catch(() => {});
      this.setHubSlidersStatus(hubId, "homed");
    } else {
      const result = await persistence.ready;
      if (generation !== this.connectGeneration) return;
      this.setHubSlidersStatus(
        hubId,
        result.status === "restored" ? "homed" : "unhomed"
      );
    }

    this.syncFromTelemetry();
  }

  private async connectSingleHardwareHub(hubId: HubId): Promise<void> {
    const generation = this.connectGeneration;
    await this.disconnectSingleHub(hubId);
    if (generation !== this.connectGeneration) return;

    this.connectingHubs[hubId] = true;
    this.emit();

    try {
      const hub = await connectHub({
        transport: webBluetoothTransport(),
        fastStart: true,
      });

      if (generation !== this.connectGeneration) {
        await hub.disconnect({ stopProgram: false }).catch(() => {});
        return;
      }

      const sliderPorts = getSliderPortsForHub(hubId, this.mappings);
      const persistence = attachAnglePersistence(hub, {
        hubId: `quadruped-${hubId}`,
        store: this.getHardwareAngleStore(),
        ports: sliderPorts,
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

      const restore = await persistence.ready;
      if (generation !== this.connectGeneration) return;

      this.setHubSlidersStatus(
        hubId,
        restore.status === "restored" ? "homed" : "unhomed"
      );
      this.syncFromTelemetry();
    } catch {
      // User cancelled Web Bluetooth picker or connection failed; keep hub disconnected.
      this.setHubSlidersStatus(hubId, "unhomed");
    } finally {
      if (generation === this.connectGeneration) {
        this.connectingHubs[hubId] = false;
        this.emit();
      }
    }
  }

  public moveToTargets(
    targetMotorsByLeg: Record<LegId, LegMotorAngles>,
    options?: CoordinatedMoveOptions
  ): CoordinatedMovePlan {
    if (!this.snapshot.connected || !this.snapshot.allSlidersHomed) {
      return { moves: [], durationSec: 0, maxDeltaDeg: 0 };
    }

    const safeTargets = clampMotorsToSoftLimits(this.config, targetMotorsByLeg);

    const plan = planCoordinatedMotorMoves(this.lastMotorAngles, safeTargets, {
      getMaxSpeedDegPerSec: (mapping) =>
        this.hubSnapshots[mapping.hubId]?.motors[mapping.port]?.limits?.speed,
      ...options,
      mappings: this.mappings,
    });

    if (plan.moves.length === 0) {
      this.targetMotorsByLeg = null;
      this.emit();
      return plan;
    }

    this.targetMotorsByLeg = cloneMotorsByLeg(safeTargets);
    this.emit();

    for (const move of plan.moves) {
      const hub = this.hubs[move.mapping.hubId];
      if (!hub) continue;
      void hub
        .motor(move.mapping.port)
        .runTarget(move.speedDegPerSec, move.targetAngleDeg, "hold")
        .catch(() => {
          // Preemption by a newer move or E-stop rejects the previous command.
        });
    }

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
    if (front !== undefined) {
      this.setHubLight("front", front);
    }
    if (rear !== undefined) {
      this.setHubLight("rear", rear);
    }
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
    if (front !== undefined) {
      this.setHubDisplay("front", front);
    }
    if (rear !== undefined) {
      this.setHubDisplay("rear", rear);
    }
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
    if (this.mode === "simulated") {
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

  public clearHubEffects(): void {
    this.clearHubLights();
    this.clearHubDisplays();
    this.stopHubSound();
  }

  public emergencyStop(): void {
    this.homingGeneration++;
    this.targetMotorsByLeg = null;
    this.stopHubSound();
    for (const entry of this.mappings) {
      if (entry.role !== "hip") {
        const key = getPortKey(entry.hubId, entry.port);
        if (this.sliderHoming.get(key) === "homing") {
          this.sliderHoming.set(key, "unhomed");
        }
      }
      const hub = this.hubs[entry.hubId];
      if (!hub || !this.hubSnapshots[entry.hubId]?.motors[entry.port]) continue;
      void hub
        .motor(entry.port)
        .stop("brake")
        .catch(() => {});
    }
    this.emit();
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

  private async disconnectSingleHub(hubId: HubId): Promise<void> {
    this.connectingHubs[hubId] = false;
    this.persistences[hubId]?.dispose();
    this.persistences[hubId] = null;
    this.unsubscribers[hubId]?.();
    this.unsubscribers[hubId] = null;
    const hub = this.hubs[hubId];
    this.hubs[hubId] = null;
    this.hubSnapshots[hubId] = null;
    if (hub) {
      await hub.disconnect({ stopProgram: true }).catch(() => {});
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
    this.targetMotorsByLeg = null;
    this.emit();
  }

  public dispose(): void {
    this.connectGeneration++;
    this.homingGeneration++;
    this.imuZeroGeneration++;
    this.isZeroingImu = false;
    this.speakerSynth.dispose();
    this.listeners.clear();
    void this.disconnectHubsOnly();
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

    // Clear active target once every motor has settled at its target angle
    if (this.targetMotorsByLeg) {
      const anyBusy = this.mappings.some((entry) => {
        const motor = this.hubSnapshots[entry.hubId]?.motors[entry.port];
        return motor?.busy ?? false;
      });
      if (!anyBusy) {
        const allSettled = this.mappings.every((entry) => {
          const actual = getActuatorAngle(
            this.lastMotorAngles,
            entry.legId,
            entry.role
          );
          const target = Math.round(
            getActuatorAngle(this.targetMotorsByLeg!, entry.legId, entry.role)
          );
          return Math.abs(actual - target) <= DEFAULT_ANGLE_TOLERANCE_DEG;
        });
        if (allSettled) {
          this.targetMotorsByLeg = null;
        }
      }
    }

    this.emit();
  }

  private buildSnapshot(): DualHubSnapshot {
    const managedHubs = {} as Record<HubId, ManagedHubSnapshot>;
    let connectedHubCount = 0;
    let isMoving = false;
    let isHoming = false;
    let homedSliderCount = 0;
    let totalSliderCount = 0;

    for (const hubId of HUB_IDS) {
      const raw = this.hubSnapshots[hubId];
      const hubMappings = getHubMappings(hubId, this.mappings);

      for (const entry of hubMappings) {
        if (entry.role !== "hip") {
          totalSliderCount++;
          const status =
            this.sliderHoming.get(getPortKey(hubId, entry.port)) ?? "unhomed";
          if (status === "homed") homedSliderCount++;
          if (status === "homing") isHoming = true;
        }
      }

      const imuTare = this.getActiveImuTares()[hubId];

      if (!raw) {
        managedHubs[hubId] = createEmptyHubSnapshot(
          hubId,
          this.mode,
          this.connectingHubs[hubId] ? "connecting" : "disconnected",
          this.lastMotorAngles,
          this.mappings,
          this.sliderHoming,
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
          getActuatorAngle(this.lastMotorAngles, entry.legId, entry.role);
        const speedDegPerSec = motor?.speed ?? 0;
        const busy = motor?.busy ?? false;
        if (busy || Math.abs(speedDegPerSec) >= 1) {
          isMoving = true;
        }
        const targetAngleDeg = this.targetMotorsByLeg
          ? Math.round(
              getActuatorAngle(this.targetMotorsByLeg, entry.legId, entry.role)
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
              : (this.sliderHoming.get(getPortKey(hubId, entry.port)) ??
                "unhomed"),
        };
      });

      managedHubs[hubId] = {
        id: hubId,
        name: raw.name || (hubId === "front" ? "Front Hub" : "Rear Hub"),
        mode: this.mode,
        connectionState: raw.connectionState,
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

    const activeImuTares = this.getActiveImuTares();
    const zeroedImuCount = HUB_IDS.filter(
      (hubId) => activeImuTares[hubId] !== null
    ).length;

    return {
      mode: this.mode,
      connected: connectedHubCount === HUB_IDS.length,
      connectedHubCount,
      isMoving,
      isHoming,
      isZeroingImu: this.isZeroingImu,
      allSlidersHomed:
        totalSliderCount > 0 && homedSliderCount === totalSliderCount,
      anySliderHomed: homedSliderCount > 0,
      allImusZeroed: zeroedImuCount === HUB_IDS.length,
      anyImuZeroed: zeroedImuCount > 0,
      lastTelemetryMs: this.lastTelemetryMs,
      hubs: managedHubs,
      motorsByLeg: cloneMotorsByLeg(this.lastMotorAngles),
      targetMotorsByLeg: this.targetMotorsByLeg
        ? cloneMotorsByLeg(this.targetMotorsByLeg)
        : null,
    };
  }

  private emit(): void {
    this.snapshot = this.buildSnapshot();
    for (const listener of this.listeners) {
      listener();
    }
  }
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
