import { DEFAULT_ROBOT_CONFIG, getHubDisplayYawDeg } from "@/assembly";
import {
  LEG_IDS,
  clamp,
  computeNominalWorldFeet,
  createNeutralBodyPose,
  getMatrixExpressionPixels,
  getSequenceDefinition,
  getSoundCueTones,
  getSoundTonesDurationMs,
  resolveSequenceSteps,
  solveRobotBodyPose,
  type HubLightColor,
  type LegId,
  type LegMotorAngles,
  type ResolvedSequenceStep,
  type RobotConfig,
  type RobotPoseSolution,
  type SequenceHubEffects,
  type SequenceId,
  type Vec3,
} from "@/robot";

import type { DualHubController } from "./dual-hub-controller";
import { getAverageHubImu } from "./gait-controller";
import { HUB_IDS } from "./mapping";
import { DEFAULT_ANGLE_TOLERANCE_DEG, maxMotorAngleErrorDeg } from "./motion";

export type SequenceFaultReason = "tilt" | "stall" | "unreachable";

export interface SequenceSnapshot {
  readonly active: boolean;
  readonly stopping: boolean;
  readonly sequenceId: SequenceId | null;
  readonly loop: boolean;
  readonly speedScale: number;
  readonly effectsEnabled: boolean;
  readonly stepIndex: number;
  readonly totalSteps: number;
  readonly groundedFeet: Record<LegId, boolean>;
  readonly fault: SequenceFaultReason | null;
}

type SequenceListener = () => void;

const ALL_GROUNDED: Record<LegId, boolean> = {
  FL: true,
  FR: true,
  RL: true,
  RR: true,
};

const MAX_SAFE_TILT_DEG = 18;
const SEQUENCE_SETTLE_TOLERANCE_DEG = Math.max(DEFAULT_ANGLE_TOLERANCE_DEG, 3);
const DEFAULT_SEQUENCE_SPEED_SCALE = 1;
const MIN_SEQUENCE_SPEED_SCALE = 0.2;
const MAX_SEQUENCE_SPEED_SCALE = 1;
const MAX_MOTOR_SPEED_AT_FULL_SCALE = 700;

function extractMotors(
  solution: RobotPoseSolution
): Record<LegId, LegMotorAngles> {
  const motors = {} as Record<LegId, LegMotorAngles>;
  for (const id of LEG_IDS) {
    motors[id] = solution.legs[id].motors;
  }
  return motors;
}

function isHubLightColor(
  value: NonNullable<SequenceHubEffects["light"]>
): value is HubLightColor {
  return "h" in value && "s" in value && "v" in value;
}

function areAllFeetGrounded(grounded: Record<LegId, boolean>): boolean {
  return LEG_IDS.every((id) => grounded[id]);
}

/**
 * Telemetry-driven sequence playback controller.
 *
 * Executes ordered IK-verified steps (poses, 3-foot paw lifts, hold pauses,
 * and hub light/matrix/sound effects), advancing only once live motor telemetry
 * settles and no tilt or stall fault occurred.
 */
export class SequenceController {
  private readonly hubController: DualHubController;
  private readonly config: RobotConfig;
  private readonly nominalFeet: Record<LegId, Vec3>;
  private readonly listeners = new Set<SequenceListener>();
  private unsubscribeHub: (() => void) | null = null;

  private active = false;
  private stopping = false;
  private sequenceId: SequenceId | null = null;
  private loop = false;
  private speedScale = DEFAULT_SEQUENCE_SPEED_SCALE;
  private effectsEnabled = true;
  private steps: ResolvedSequenceStep[] = [];
  private stepIndex = 0;
  private groundedFeet: Record<LegId, boolean> = { ...ALL_GROUNDED };
  private fault: SequenceFaultReason | null = null;

  private currentTargetMotors: Record<LegId, LegMotorAngles> | null = null;
  private holdTimer: ReturnType<typeof setTimeout> | null = null;
  private soundEndAtMs = 0;
  private finishingNeutral = false;
  private snapshot: SequenceSnapshot;

  constructor(
    hubController: DualHubController,
    config: RobotConfig = DEFAULT_ROBOT_CONFIG
  ) {
    this.hubController = hubController;
    this.config = config;
    this.nominalFeet = computeNominalWorldFeet(config);
    this.snapshot = this.buildSnapshot();
  }

  public attach(): void {
    if (this.unsubscribeHub) return;
    this.unsubscribeHub = this.hubController.subscribe(() => {
      this.onHubTelemetry();
    });
  }

  public detach(): void {
    this.unsubscribeHub?.();
    this.unsubscribeHub = null;
    this.clearHoldTimer();
  }

  public subscribe = (listener: SequenceListener): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  public getSnapshot = (): SequenceSnapshot => {
    return this.snapshot;
  };

  public setSpeedScale(scale: number): void {
    const clamped = clamp(
      scale,
      MIN_SEQUENCE_SPEED_SCALE,
      MAX_SEQUENCE_SPEED_SCALE
    );
    if (Math.abs(clamped - this.speedScale) < 1e-4) return;
    this.speedScale = clamped;
    this.emit();
  }

  public setEffectsEnabled(enabled: boolean): void {
    if (this.effectsEnabled === enabled) return;
    this.effectsEnabled = enabled;
    if (!enabled) {
      this.soundEndAtMs = 0;
      this.hubController.clearHubEffects();
    } else if (this.active) {
      const current = this.steps[this.stepIndex];
      if (current?.effects) {
        this.applyEffects(current.effects);
      }
    }
    this.emit();
  }

  public start(sequenceId: SequenceId): boolean {
    const hubSnap = this.hubController.getSnapshot();
    if (!hubSnap.connected || !hubSnap.allSlidersHomed) {
      return false;
    }

    const definition = getSequenceDefinition(sequenceId);
    if (!definition) {
      return false;
    }

    const resolved = resolveSequenceSteps(
      this.config,
      definition,
      this.nominalFeet
    );
    if (!resolved || resolved.length === 0) {
      this.fault = "unreachable";
      this.emit();
      return false;
    }

    this.clearHoldTimer();
    this.active = true;
    this.stopping = false;
    this.finishingNeutral = false;
    this.sequenceId = definition.id;
    this.loop = definition.loop;
    this.steps = resolved;
    this.stepIndex = 0;
    this.fault = null;

    this.dispatchStep(resolved[0]!);
    return true;
  }

  public requestStop(): void {
    if (!this.active || this.stopping) return;
    this.stopping = true;
    this.soundEndAtMs = 0;
    this.clearHoldTimer();

    if (areAllFeetGrounded(this.groundedFeet)) {
      this.returnToNeutralAndFinish();
      return;
    }

    // If a paw is lifted, let the current move finish and then step cleanly to grounded neutral.
    this.emit();
  }

  public abort(): void {
    this.clearHoldTimer();
    this.soundEndAtMs = 0;
    this.active = false;
    this.stopping = false;
    this.finishingNeutral = false;
    this.sequenceId = null;
    this.loop = false;
    this.steps = [];
    this.stepIndex = 0;
    this.groundedFeet = { ...ALL_GROUNDED };
    this.currentTargetMotors = null;
    this.hubController.clearHubEffects();
    this.emit();
  }

  private clearHoldTimer(): void {
    if (this.holdTimer !== null) {
      clearTimeout(this.holdTimer);
      this.holdTimer = null;
    }
  }

  private applyEffects(effects?: SequenceHubEffects): void {
    this.soundEndAtMs = 0;
    if (!this.effectsEnabled || !effects) return;
    if (effects.light) {
      if (isHubLightColor(effects.light)) {
        this.hubController.setHubLights(effects.light, effects.light);
      } else {
        this.hubController.setHubLights(
          effects.light.front,
          effects.light.rear
        );
      }
    }
    if (effects.matrix) {
      const frontPixels = getMatrixExpressionPixels(
        effects.matrix,
        getHubDisplayYawDeg("front")
      );
      const rearPixels = getMatrixExpressionPixels(
        effects.matrix,
        getHubDisplayYawDeg("rear")
      );
      this.hubController.setHubDisplays(frontPixels, rearPixels);
    }
    if (effects.sound) {
      const tones = getSoundCueTones(effects.sound, this.speedScale);
      const durationMs = getSoundTonesDurationMs(tones);
      this.soundEndAtMs = durationMs > 0 ? Date.now() + durationMs : 0;
      this.hubController.playHubSound("front", tones);
    }
  }

  private dispatchStep(step: ResolvedSequenceStep): void {
    this.clearHoldTimer();
    this.stepIndex = step.index;
    this.groundedFeet = { ...step.groundedFeet };
    const motors = extractMotors(step.solution);
    this.currentTargetMotors = motors;

    this.applyEffects(step.effects);

    const effectiveScale = clamp(
      this.speedScale * step.speedScale,
      MIN_SEQUENCE_SPEED_SCALE,
      MAX_SEQUENCE_SPEED_SCALE
    );
    const maxSpeed = Math.round(MAX_MOTOR_SPEED_AT_FULL_SCALE * effectiveScale);
    const minDurationSec = clamp(0.18 / effectiveScale, 0.15, 0.9);

    const plan = this.hubController.moveToTargets(motors, {
      maxSpeedDegPerSec: maxSpeed,
      minDurationSec,
    });
    this.emit();

    if (plan.moves.length === 0) {
      this.onStepSettled();
    }
  }

  private returnToNeutralAndFinish(): void {
    this.finishingNeutral = true;
    this.groundedFeet = { ...ALL_GROUNDED };
    const neutralPose = createNeutralBodyPose(this.config);
    const neutralSol = solveRobotBodyPose(
      this.config,
      neutralPose,
      this.nominalFeet
    );
    if (!neutralSol.feasible) {
      this.completeCleanly();
      return;
    }

    const motors = extractMotors(neutralSol);
    this.currentTargetMotors = motors;
    const plan = this.hubController.moveToTargets(motors, {
      maxSpeedDegPerSec: Math.round(
        MAX_MOTOR_SPEED_AT_FULL_SCALE * this.speedScale
      ),
      minDurationSec: 0.2,
    });
    this.emit();

    if (plan.moves.length === 0) {
      this.completeCleanly();
    }
  }

  private completeCleanly(): void {
    this.clearHoldTimer();
    this.soundEndAtMs = 0;
    this.active = false;
    this.stopping = false;
    this.finishingNeutral = false;
    this.sequenceId = null;
    this.loop = false;
    this.steps = [];
    this.stepIndex = 0;
    this.groundedFeet = { ...ALL_GROUNDED };
    this.currentTargetMotors = null;
    this.hubController.clearHubEffects();
    this.emit();
  }

  private faultStop(reason: SequenceFaultReason): void {
    this.clearHoldTimer();
    this.soundEndAtMs = 0;
    this.active = false;
    this.stopping = false;
    this.finishingNeutral = false;
    this.sequenceId = null;
    this.loop = false;
    this.steps = [];
    this.stepIndex = 0;
    this.groundedFeet = { ...ALL_GROUNDED };
    this.currentTargetMotors = null;
    this.fault = reason;
    this.hubController.emergencyStop();
    this.hubController.clearHubEffects();
    this.emit();
  }

  private onHubTelemetry(): void {
    if (!this.active) return;

    const hubSnap = this.hubController.getSnapshot();
    if (!hubSnap.connected || !hubSnap.allSlidersHomed) {
      this.abort();
      return;
    }

    const imu = getAverageHubImu(hubSnap);
    if (
      imu &&
      (Math.abs(imu.pitchDeg) > MAX_SAFE_TILT_DEG ||
        Math.abs(imu.rollDeg) > MAX_SAFE_TILT_DEG)
    ) {
      this.faultStop("tilt");
      return;
    }

    for (const hubId of HUB_IDS) {
      if (hubSnap.hubs[hubId].ports.some((port) => port.stalled)) {
        this.faultStop("stall");
        return;
      }
    }

    if (this.holdTimer !== null) return;
    if (!this.currentTargetMotors) return;

    const anyBusy = HUB_IDS.some((hubId) =>
      hubSnap.hubs[hubId].ports.some((port) => port.busy)
    );
    if (anyBusy) return;

    const maxErr = maxMotorAngleErrorDeg(
      hubSnap.motorsByLeg,
      this.currentTargetMotors
    );
    if (maxErr > SEQUENCE_SETTLE_TOLERANCE_DEG) return;

    this.onStepSettled();
  }

  private onStepSettled(): void {
    if (!this.active) return;

    if (this.finishingNeutral) {
      this.completeCleanly();
      return;
    }

    if (this.stopping) {
      // If a paw is lifted, place it back down at the current shifted body pose first.
      if (!areAllFeetGrounded(this.groundedFeet)) {
        const currentStep = this.steps[this.stepIndex];
        if (currentStep) {
          const placeSol = solveRobotBodyPose(
            this.config,
            currentStep.bodyPose,
            this.nominalFeet
          );
          if (placeSol.feasible) {
            this.groundedFeet = { ...ALL_GROUNDED };
            const motors = extractMotors(placeSol);
            this.currentTargetMotors = motors;
            const plan = this.hubController.moveToTargets(motors, {
              maxSpeedDegPerSec: Math.round(
                MAX_MOTOR_SPEED_AT_FULL_SCALE * this.speedScale
              ),
              minDurationSec: 0.18,
            });
            this.emit();
            if (plan.moves.length === 0) {
              this.returnToNeutralAndFinish();
            }
            return;
          }
        }
      }
      this.returnToNeutralAndFinish();
      return;
    }

    const currentStep = this.steps[this.stepIndex];
    if (!currentStep) {
      this.completeCleanly();
      return;
    }

    const holdMs = Math.round(currentStep.holdMs / this.speedScale);
    const remainingSoundMs =
      this.effectsEnabled && this.soundEndAtMs > 0
        ? Math.max(0, this.soundEndAtMs - Date.now())
        : 0;
    const waitMs = Math.max(holdMs, remainingSoundMs);
    if (waitMs > 0) {
      this.holdTimer = setTimeout(() => {
        this.holdTimer = null;
        this.advanceToNextStep();
      }, waitMs);
      return;
    }

    this.advanceToNextStep();
  }

  private advanceToNextStep(): void {
    if (!this.active) return;
    if (this.stopping) {
      this.onStepSettled();
      return;
    }

    const nextIndex = this.stepIndex + 1;
    if (nextIndex < this.steps.length) {
      this.dispatchStep(this.steps[nextIndex]!);
      return;
    }

    if (this.loop) {
      this.dispatchStep(this.steps[0]!);
      return;
    }

    this.completeCleanly();
  }

  private buildSnapshot(): SequenceSnapshot {
    return {
      active: this.active,
      stopping: this.stopping,
      sequenceId: this.sequenceId,
      loop: this.loop,
      speedScale: this.speedScale,
      effectsEnabled: this.effectsEnabled,
      stepIndex: this.stepIndex,
      totalSteps: this.steps.length,
      groundedFeet: { ...this.groundedFeet },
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
