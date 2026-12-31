import { DEFAULT_ROBOT_CONFIG, getHubDisplayYawDeg } from "@/assembly";
import {
  ALL_GROUNDED_FEET,
  DEFAULT_BALANCE_CONFIG,
  GAIT_FAULT_LIGHT_COLOR,
  MATRIX_EXPRESSIONS,
  clamp,
  computeBalancePoseStep,
  computeNominalWorldFeet,
  computeStandingHeightRange,
  createNeutralBodyPose,
  extractMotorsByLeg,
  getGaitSoundCueTones,
  getImuLevelingMatrix,
  getOrientedMatrixPixels,
  solveRobotFromMotorAngles,
  type BodyPose,
  type HubLightColor,
  type ImuTiltDeg,
  type LegId,
  type RobotConfig,
  type Vec3,
} from "@/robot";

import type { DualHubController, DualHubSnapshot } from "./dual-hub-controller";
import { getAverageHubImu } from "./gait-controller";
import { HUB_IDS } from "./mapping";
import { maxMotorAngleErrorDeg } from "./motion";

export type BalanceFaultReason = "stall" | "unreachable";

export interface BalanceSnapshot {
  readonly active: boolean;
  readonly levelChassis: boolean;
  readonly shiftCom: boolean;
  readonly targetHeight: number;
  readonly speedScale: number;
  readonly effectsEnabled: boolean;
  readonly measuredImu: ImuTiltDeg | null;
  readonly estimatedSurfaceTilt: ImuTiltDeg;
  readonly commandedPose: BodyPose;
  readonly fault: BalanceFaultReason | null;
}

type BalanceListener = () => void;

const BALANCE_TICK_INTERVAL_MS = 100;
const BALANCE_MOTOR_DEADBAND_DEG = 2.5;
const BALANCE_IMU_EMA_ALPHA = 0.25;
const BALANCE_MIN_MOVE_DURATION_SEC = 0.15;

const BALANCE_ACTIVE_LIGHT_COLOR: HubLightColor = {
  h: 175,
  s: 85,
  v: 85,
};

/**
 * Closed-loop standing balance controller.
 *
 * Continuously reads live hub IMU tilt (using `pybricks-direct`'s simulated
 * IMU wave in simulation mode and physical hub IMUs on hardware), counter-tilts
 * the chassis to stay level, and shifts body X/Y uphill to keep the
 * gravity-projected center of mass centered over the support polygon.
 */
export class BalanceController {
  private readonly hubController: DualHubController;
  private readonly config: RobotConfig;
  private readonly nominalFeet: Record<LegId, Vec3>;
  private readonly listeners = new Set<BalanceListener>();
  private unsubscribeHub: (() => void) | null = null;
  private tickTimer: ReturnType<typeof setInterval> | null = null;

  private active = false;
  private levelChassis = true;
  private shiftCom = true;
  private targetHeight: number;
  private effectsEnabled = true;
  private measuredImu: ImuTiltDeg | null = null;
  private filteredImu: ImuTiltDeg | null = null;
  private estimatedSurfaceTilt: ImuTiltDeg = { pitchDeg: 0, rollDeg: 0 };
  private commandedPose: BodyPose;
  private fault: BalanceFaultReason | null = null;
  private visualsOwned = false;
  private snapshot: BalanceSnapshot;

  constructor(
    hubController: DualHubController,
    config: RobotConfig = DEFAULT_ROBOT_CONFIG
  ) {
    this.hubController = hubController;
    this.config = config;
    this.nominalFeet = computeNominalWorldFeet(config);
    this.targetHeight = config.body.nominalHeight;
    this.commandedPose = createNeutralBodyPose(config);
    this.snapshot = this.buildSnapshot();
  }

  public attach(): void {
    if (this.unsubscribeHub) return;
    this.unsubscribeHub = this.hubController.subscribe(() => {
      this.handleTelemetry(this.hubController.getSnapshot());
    });
  }

  public detach(): void {
    this.abort(null);
    this.clearOwnedVisuals();
    this.unsubscribeHub?.();
    this.unsubscribeHub = null;
  }

  public subscribe = (listener: BalanceListener): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  public getSnapshot = (): BalanceSnapshot => {
    return this.snapshot;
  };

  private get speedScale(): number {
    return this.hubController.getSpeedScale();
  }

  public setLevelChassis(enabled: boolean): void {
    if (this.levelChassis === enabled) return;
    this.levelChassis = enabled;
    this.emit();
    if (this.active) {
      this.stepBalanceLoop();
    }
  }

  public setShiftCom(enabled: boolean): void {
    if (this.shiftCom === enabled) return;
    this.shiftCom = enabled;
    this.emit();
    if (this.active) {
      this.stepBalanceLoop();
    }
  }

  public setTargetHeight(height: number): void {
    if (!Number.isFinite(height)) return;
    const range = computeStandingHeightRange(this.config);
    const clamped = Number(clamp(height, range.min, range.max).toFixed(2));
    if (Math.abs(clamped - this.targetHeight) < 1e-4) return;
    this.targetHeight = clamped;
    this.emit();
    if (this.active) {
      this.stepBalanceLoop();
    }
  }

  public setEffectsEnabled(enabled: boolean): void {
    if (this.effectsEnabled === enabled) return;
    this.effectsEnabled = enabled;
    if (!enabled) {
      this.clearOwnedVisuals();
      this.hubController.stopHubSound();
    } else if (this.active) {
      this.applyActiveVisuals();
    }
    this.hubController.playHubSound(
      "front",
      getGaitSoundCueTones(enabled ? "effects-on" : "effects-off")
    );
    this.emit();
  }

  public start(): boolean {
    const hubSnap = this.hubController.getSnapshot();
    if (!hubSnap.connected || !hubSnap.allSlidersHomed) {
      return false;
    }
    if (this.active) return true;

    const livePose = solveRobotFromMotorAngles(
      this.config,
      hubSnap.motorsByLeg,
      this.nominalFeet,
      { groundedFeet: ALL_GROUNDED_FEET }
    ).bodyPose;

    this.active = true;
    this.fault = null;
    this.filteredImu = null;
    this.commandedPose = livePose;
    this.applyActiveVisuals();
    if (this.effectsEnabled) {
      this.hubController.playHubSound(
        "front",
        getGaitSoundCueTones("gait-imu-on")
      );
    }

    this.emit();
    this.stepBalanceLoop();
    this.clearTickTimer();
    this.tickTimer = setInterval(() => {
      this.stepBalanceLoop();
    }, BALANCE_TICK_INTERVAL_MS);
    return true;
  }

  public stop(): void {
    if (!this.active) return;
    this.clearTickTimer();
    this.active = false;
    this.filteredImu = null;
    this.clearOwnedVisuals();
    if (this.effectsEnabled) {
      this.hubController.playHubSound(
        "front",
        getGaitSoundCueTones("gait-imu-off")
      );
    }
    this.emit();
  }

  public abort(fault: BalanceFaultReason | null = null): void {
    this.clearTickTimer();
    if (!this.active && !fault) return;
    this.active = false;
    this.filteredImu = null;
    if (fault !== null) {
      this.fault = fault;
      if (this.effectsEnabled) {
        this.applyFaultVisuals();
        this.hubController.playHubSound(
          "front",
          getGaitSoundCueTones("gait-fault")
        );
      }
    } else {
      this.clearOwnedVisuals();
    }
    this.emit();
  }

  public dispose(): void {
    this.detach();
    this.listeners.clear();
  }

  private clearTickTimer(): void {
    if (this.tickTimer !== null) {
      clearInterval(this.tickTimer);
      this.tickTimer = null;
    }
  }

  private handleTelemetry(hubSnap: DualHubSnapshot): void {
    let shouldEmit =
      Math.abs(this.snapshot.speedScale - hubSnap.speedScale) >= 1e-4;

    if (!this.active) {
      const idleImu = getAverageHubImu(hubSnap);
      const changed =
        (idleImu === null) !== (this.measuredImu === null) ||
        (idleImu !== null &&
          this.measuredImu !== null &&
          (Math.abs(idleImu.pitchDeg - this.measuredImu.pitchDeg) >= 0.05 ||
            Math.abs(idleImu.rollDeg - this.measuredImu.rollDeg) >= 0.05));
      if (changed) {
        this.measuredImu = idleImu;
        this.estimatedSurfaceTilt = idleImu ?? { pitchDeg: 0, rollDeg: 0 };
        shouldEmit = true;
      }
      if (shouldEmit) {
        this.emit();
      }
      return;
    }

    if (!hubSnap.connected || !hubSnap.allSlidersHomed) {
      this.abort(null);
      return;
    }

    for (const hubId of HUB_IDS) {
      const hub = hubSnap.hubs[hubId];
      if (hub.ports.some((port) => port.stalled)) {
        this.hubController.emergencyStop();
        this.abort("stall");
        return;
      }
    }

    if (shouldEmit) {
      this.emit();
    }
  }

  private resolveEffectiveImu(
    hubSnap: DualHubSnapshot,
    liveBodyPose: BodyPose
  ): ImuTiltDeg | null {
    const hubImu = getAverageHubImu(hubSnap);
    if (!hubImu) return null;

    if (hubSnap.mode === "simulation") {
      // In simulation mode, pybricks-direct emits an open-loop IMU wave that
      // does not react to motor movement; treat it as the supporting surface
      // tilt and add live chassis orientation to close the feedback loop.
      return {
        pitchDeg: hubImu.pitchDeg + liveBodyPose.orientation.pitch,
        rollDeg: hubImu.rollDeg + liveBodyPose.orientation.roll,
      };
    }

    return hubImu;
  }

  private stepBalanceLoop(): void {
    if (!this.active) return;

    const hubSnap = this.hubController.getSnapshot();
    if (!hubSnap.connected || !hubSnap.allSlidersHomed) {
      this.abort(null);
      return;
    }

    const liveBodyPose = solveRobotFromMotorAngles(
      this.config,
      hubSnap.motorsByLeg,
      this.nominalFeet,
      { groundedFeet: ALL_GROUNDED_FEET }
    ).bodyPose;

    const effectiveImu = this.resolveEffectiveImu(hubSnap, liveBodyPose);
    if (!effectiveImu) {
      return;
    }

    // Light EMA filter smooths 1° integer quantization and motor vibration
    // before solving IK while keeping `measuredImu` raw for telemetry display.
    this.filteredImu = this.filteredImu
      ? {
          pitchDeg:
            this.filteredImu.pitchDeg +
            (effectiveImu.pitchDeg - this.filteredImu.pitchDeg) *
              BALANCE_IMU_EMA_ALPHA,
          rollDeg:
            this.filteredImu.rollDeg +
            (effectiveImu.rollDeg - this.filteredImu.rollDeg) *
              BALANCE_IMU_EMA_ALPHA,
        }
      : { ...effectiveImu };

    const step = computeBalancePoseStep(
      this.config,
      liveBodyPose,
      this.nominalFeet,
      this.filteredImu,
      this.targetHeight,
      {
        ...DEFAULT_BALANCE_CONFIG,
        levelChassis: this.levelChassis,
        shiftCom: this.shiftCom,
      }
    );

    if (!step) {
      this.abort("unreachable");
      return;
    }

    this.measuredImu = effectiveImu;
    this.estimatedSurfaceTilt = step.estimatedSurfaceTilt;
    this.commandedPose = step.targetPose;

    const targetMotors = extractMotorsByLeg(step.solution);
    if (
      maxMotorAngleErrorDeg(hubSnap.motorsByLeg, targetMotors) >
      BALANCE_MOTOR_DEADBAND_DEG
    ) {
      this.hubController.moveToTargets(targetMotors, {
        speedScale: this.speedScale,
        minDurationSec: BALANCE_MIN_MOVE_DURATION_SEC,
      });
    }

    this.emit();
  }

  private applyActiveVisuals(): void {
    if (!this.effectsEnabled || !this.hubController.getSnapshot().connected) {
      return;
    }
    this.visualsOwned = true;
    this.hubController.setHubLights(
      BALANCE_ACTIVE_LIGHT_COLOR,
      BALANCE_ACTIVE_LIGHT_COLOR
    );
    const matrix = getImuLevelingMatrix(true);
    this.hubController.setHubDisplays(
      getOrientedMatrixPixels(matrix, getHubDisplayYawDeg("front")),
      getOrientedMatrixPixels(matrix, getHubDisplayYawDeg("rear"))
    );
  }

  private applyFaultVisuals(): void {
    if (!this.hubController.getSnapshot().connected) return;
    this.visualsOwned = true;
    this.hubController.setHubLights(
      GAIT_FAULT_LIGHT_COLOR,
      GAIT_FAULT_LIGHT_COLOR
    );
    this.hubController.setHubDisplays(
      getOrientedMatrixPixels(
        MATRIX_EXPRESSIONS.alert,
        getHubDisplayYawDeg("front")
      ),
      getOrientedMatrixPixels(
        MATRIX_EXPRESSIONS.alert,
        getHubDisplayYawDeg("rear")
      )
    );
  }

  private clearOwnedVisuals(): void {
    if (!this.visualsOwned) return;
    this.visualsOwned = false;
    this.hubController.clearHubLights();
    this.hubController.clearHubDisplays();
  }

  private buildSnapshot(): BalanceSnapshot {
    return {
      active: this.active,
      levelChassis: this.levelChassis,
      shiftCom: this.shiftCom,
      targetHeight: this.targetHeight,
      speedScale: this.speedScale,
      effectsEnabled: this.effectsEnabled,
      measuredImu: this.measuredImu ? { ...this.measuredImu } : null,
      estimatedSurfaceTilt: { ...this.estimatedSurfaceTilt },
      commandedPose: {
        position: { ...this.commandedPose.position },
        orientation: { ...this.commandedPose.orientation },
      },
      fault: this.fault,
    };
  }

  private emit(): void {
    this.snapshot = this.buildSnapshot();
    for (const listener of this.listeners) {
      listener();
    }
  }
}
