import {
  DEVICE_TYPE,
  LEGO_DEVICE_TYPE_ID,
  connectHub,
  createSimulatedTransport,
  type Hub,
  type HubBatterySnapshot,
  type HubConnectionState,
  type HubImuSnapshot,
  type HubSnapshot,
  type PortName,
} from "pybricks-direct";

import type { LegId, LegMotorAngles } from "@/robot";

import {
  DEFAULT_ACTUATOR_MAPPINGS,
  HUB_IDS,
  cloneMotorsByLeg,
  getActuatorAngle,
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
  readonly deviceName: string | null;
}

export interface ManagedHubSnapshot {
  readonly id: HubId;
  readonly name: string;
  readonly mode: HubTransportMode;
  readonly connectionState: HubConnectionState;
  readonly battery: HubBatterySnapshot | null;
  readonly imu: HubImuSnapshot | null;
  readonly ports: readonly PortTelemetryState[];
}

export interface DualHubSnapshot {
  readonly mode: HubTransportMode;
  readonly connected: boolean;
  readonly connectedHubCount: number;
  readonly isMoving: boolean;
  readonly lastTelemetryMs: number;
  readonly hubs: Record<HubId, ManagedHubSnapshot>;
  readonly motorsByLeg: Record<LegId, LegMotorAngles>;
  readonly targetMotorsByLeg: Record<LegId, LegMotorAngles> | null;
}

type SnapshotListener = () => void;

const MAX_INTERPOLATION_DT_SEC = 0.06;
const DEFAULT_JOG_SPEED_DEG_PER_SEC = 180;

const SIMULATED_HUB_DEVICES = [
  DEVICE_TYPE.MOTOR,
  DEVICE_TYPE.MOTOR,
  DEVICE_TYPE.MOTOR,
  DEVICE_TYPE.MOTOR,
  DEVICE_TYPE.MOTOR,
  DEVICE_TYPE.MOTOR,
];

const SIMULATED_MOTOR_DEVICE_IDS = [
  LEGO_DEVICE_TYPE_ID.SPIKE_M_MOTOR,
  LEGO_DEVICE_TYPE_ID.TECHNIC_L_MOTOR,
  LEGO_DEVICE_TYPE_ID.TECHNIC_L_MOTOR,
  LEGO_DEVICE_TYPE_ID.SPIKE_M_MOTOR,
  LEGO_DEVICE_TYPE_ID.TECHNIC_L_MOTOR,
  LEGO_DEVICE_TYPE_ID.TECHNIC_L_MOTOR,
];

function createEmptyHubSnapshot(
  hubId: HubId,
  mode: HubTransportMode,
  initialMotors: Record<LegId, LegMotorAngles>,
  mappings: readonly ActuatorMapping[]
): ManagedHubSnapshot {
  const hubMappings = getHubMappings(hubId, mappings);
  return {
    id: hubId,
    name: hubId === "front" ? "Front Hub" : "Rear Hub",
    mode,
    connectionState: "disconnected",
    battery: null,
    imu: null,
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
      deviceName: null,
    })),
  };
}

export class DualHubController {
  private readonly mappings: readonly ActuatorMapping[];
  private readonly listeners = new Set<SnapshotListener>();
  private readonly hubs: Record<HubId, Hub | null> = {
    front: null,
    rear: null,
  };
  private readonly unsubscribers: Record<HubId, (() => void) | null> = {
    front: null,
    rear: null,
  };
  private readonly hubSnapshots: Record<HubId, HubSnapshot | null> = {
    front: null,
    rear: null,
  };
  private mode: HubTransportMode = "simulated";
  private readonly lastMotorAngles: Record<LegId, LegMotorAngles>;
  private readonly lastMotorSpeeds: Record<LegId, LegMotorAngles>;
  private targetMotorsByLeg: Record<LegId, LegMotorAngles> | null = null;
  private lastTelemetryMs = 0;
  private snapshot: DualHubSnapshot;
  private connectGeneration = 0;

  constructor(
    initialMotors: Record<LegId, LegMotorAngles>,
    mappings: readonly ActuatorMapping[] = DEFAULT_ACTUATOR_MAPPINGS
  ) {
    this.mappings = mappings;
    this.lastMotorAngles = cloneMotorsByLeg(initialMotors);
    this.lastMotorSpeeds = {
      FL: { hipDeg: 0, rearSliderDeg: 0, frontSliderDeg: 0 },
      FR: { hipDeg: 0, rearSliderDeg: 0, frontSliderDeg: 0 },
      RL: { hipDeg: 0, rearSliderDeg: 0, frontSliderDeg: 0 },
      RR: { hipDeg: 0, rearSliderDeg: 0, frontSliderDeg: 0 },
    };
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

    if (mode === "simulated") {
      await this.connectSimulated(this.lastMotorAngles);
      return;
    }

    this.connectGeneration++;
    await this.disconnectHubsOnly();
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
        generation
      );
      return;
    }

    // TODO: Implement Web Bluetooth hardware connection for a single hub
    // using pybricks-direct (BLE transport, device picker, firmware check,
    // and encoder angle synchronization).
    void hubId;
  }

  public async disconnectHub(hubId: HubId): Promise<void> {
    await this.disconnectSingleHub(hubId);
    this.targetMotorsByLeg = null;
    this.emit();
  }

  public jogMotor(hubId: HubId, port: PortName, deltaDeg: number): void {
    const hub = this.hubs[hubId];
    if (!hub) return;

    const currentAngle = this.hubSnapshots[hubId]?.motors[port]?.angle ?? 0;
    const targetAngle = Math.round(currentAngle + deltaDeg);

    // TODO: Respect calibrated per-motor direction, soft limits, and
    // user-configurable jog speed once calibration settings exist.
    void hub
      .motor(port)
      .runTarget(DEFAULT_JOG_SPEED_DEG_PER_SEC, targetAngle, "hold")
      .catch(() => {
        // Preemption by a newer move or E-stop rejects the previous command.
      });
  }

  public async resetMotorAngle(
    hubId: HubId,
    port: PortName,
    angleDeg = 0
  ): Promise<void> {
    const hub = this.hubs[hubId];
    if (!hub) return;

    // TODO: Persist calibration zero offsets and sync neutral leg reference.
    await hub
      .motor(port)
      .resetAngle(Math.round(angleDeg))
      .catch(() => {});
  }

  public async connectSimulated(
    initialMotors: Record<LegId, LegMotorAngles>
  ): Promise<void> {
    this.mode = "simulated";
    const generation = ++this.connectGeneration;
    await this.disconnectHubsOnly();
    if (generation !== this.connectGeneration) return;

    await Promise.all(
      HUB_IDS.map((hubId) =>
        this.connectSingleSimulatedHub(hubId, initialMotors, generation)
      )
    );
  }

  private async connectSingleSimulatedHub(
    hubId: HubId,
    initialMotors: Record<LegId, LegMotorAngles>,
    generation: number
  ): Promise<void> {
    const hubMappings = getHubMappings(hubId, this.mappings);
    const initialAngles = hubMappings.map((entry) =>
      Math.round(getActuatorAngle(initialMotors, entry.legId, entry.role))
    );

    const transport = createSimulatedTransport({
      deviceId: `sim-${hubId}-hub`,
      name: hubId === "front" ? "Front Hub" : "Rear Hub",
      devices: [...SIMULATED_HUB_DEVICES],
      initialMotorAngles: initialAngles,
      motorDeviceIds: SIMULATED_MOTOR_DEVICE_IDS,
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

    // Seed exact multi-turn angles because Pybricks resets encoders to [-180, 179] on boot.
    await Promise.all(
      hubMappings.map((entry, idx) =>
        hub.motor(entry.port).resetAngle(initialAngles[idx])
      )
    );

    if (generation !== this.connectGeneration) {
      await hub.disconnect({ stopProgram: false }).catch(() => {});
      return;
    }

    this.hubs[hubId] = hub;
    this.hubSnapshots[hubId] = hub.snapshot;
    this.unsubscribers[hubId] = hub.subscribe((next) => {
      if (generation !== this.connectGeneration) return;
      this.hubSnapshots[hubId] = next;
      this.syncFromTelemetry();
    });
    this.syncFromTelemetry();
  }

  public moveToTargets(
    targetMotorsByLeg: Record<LegId, LegMotorAngles>,
    options?: CoordinatedMoveOptions
  ): CoordinatedMovePlan {
    if (!this.snapshot.connected) {
      return { moves: [], durationSec: 0, maxDeltaDeg: 0 };
    }

    const plan = planCoordinatedMotorMoves(
      this.lastMotorAngles,
      targetMotorsByLeg,
      {
        getMaxSpeedDegPerSec: (mapping) =>
          this.hubSnapshots[mapping.hubId]?.motors[mapping.port]?.limits?.speed,
        ...options,
        mappings: this.mappings,
      }
    );

    if (plan.moves.length === 0) {
      this.targetMotorsByLeg = null;
      this.emit();
      return plan;
    }

    this.targetMotorsByLeg = cloneMotorsByLeg(targetMotorsByLeg);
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

  public emergencyStop(): void {
    this.targetMotorsByLeg = null;
    for (const entry of this.mappings) {
      const hub = this.hubs[entry.hubId];
      if (!hub) continue;
      void hub
        .motor(entry.port)
        .stop("brake")
        .catch(() => {});
    }
    this.emit();
  }

  private async disconnectSingleHub(hubId: HubId): Promise<void> {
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
    await this.disconnectHubsOnly();
    this.targetMotorsByLeg = null;
    this.emit();
  }

  public dispose(): void {
    this.connectGeneration++;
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

    for (const hubId of HUB_IDS) {
      const raw = this.hubSnapshots[hubId];
      const hubMappings = getHubMappings(hubId, this.mappings);

      if (!raw) {
        managedHubs[hubId] = createEmptyHubSnapshot(
          hubId,
          this.mode,
          this.lastMotorAngles,
          this.mappings
        );
        continue;
      }

      if (raw.connectionState === "connected") {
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
          deviceName: motor?.deviceName ?? null,
        };
      });

      managedHubs[hubId] = {
        id: hubId,
        name: raw.name || (hubId === "front" ? "Front Hub" : "Rear Hub"),
        mode: this.mode,
        connectionState: raw.connectionState,
        battery: raw.battery,
        imu: raw.imu,
        ports,
      };
    }

    return {
      mode: this.mode,
      connected: connectedHubCount === HUB_IDS.length,
      connectedHubCount,
      isMoving,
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
