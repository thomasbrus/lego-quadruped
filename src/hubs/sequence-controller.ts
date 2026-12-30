import { DEFAULT_ROBOT_CONFIG, getHubDisplayYawDeg } from "@/assembly";
import {
  ALL_GROUNDED_FEET,
  LEG_IDS,
  clamp,
  computeNominalWorldFeet,
  createNeutralBodyPose,
  extractMotorsByLeg,
  getGaitSoundCueTones,
  getMatrixExpressionPixels,
  getSequenceDefinition,
  getSoundCueTones,
  getSoundTonesDurationMs,
  resolveSequenceSteps,
  solveRobotBodyPose,
  type HubLightColor,
  type LegId,
  type ResolvedSequenceStep,
  type RobotConfig,
  type SequenceHubEffects,
  type SequenceId,
  type Vec3,
} from "@/robot";

import type { DualHubController } from "./dual-hub-controller";
import { HUB_IDS } from "./mapping";

export type SequenceFaultReason = "stall" | "unreachable";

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

const MIN_SEQUENCE_SPEED_SCALE = 0.2;
const MAX_SEQUENCE_SPEED_SCALE = 1;
const MAX_MOTOR_SPEED_AT_FULL_SCALE = 700;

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
  private effectsEnabled = true;
  private steps: ResolvedSequenceStep[] = [];
  private stepIndex = 0;
  private groundedFeet: Record<LegId, boolean> = { ...ALL_GROUNDED_FEET };
  private fault: SequenceFaultReason | null = null;

  private stepCommandDispatched = false;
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

  private get speedScale(): number {
    return this.hubController.getSpeedScale();
  }

  public setSpeedScale(scale: number): void {
    if (!this.hubController.setSpeedScale(scale)) return;
    this.emit();
  }

  public setEffectsEnabled(enabled: boolean): void {
    if (this.effectsEnabled === enabled) return;
    this.effectsEnabled = enabled;
    if (!enabled) {
      this.soundEndAtMs = 0;
      this.hubController.clearHubEffects();
      this.hubController.playHubSound(
        "front",
        getGaitSoundCueTones("effects-off")
      );
    } else {
      const current = this.active ? this.steps[this.stepIndex] : undefined;
      if (current?.effects) {
        this.applyEffects(current.effects);
      }
      if (!current?.effects?.sound) {
        this.hubController.playHubSound(
          "front",
          getGaitSoundCueTones("effects-on")
        );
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
    this.resetPlaybackState();
    this.hubController.clearHubEffects();
    this.emit();
  }

  private clearHoldTimer(): void {
    if (this.holdTimer !== null) {
      clearTimeout(this.holdTimer);
      this.holdTimer = null;
    }
  }

  private resetPlaybackState(): void {
    this.clearHoldTimer();
    this.soundEndAtMs = 0;
    this.active = false;
    this.stopping = false;
    this.finishingNeutral = false;
    this.sequenceId = null;
    this.loop = false;
    this.steps = [];
    this.stepIndex = 0;
    this.groundedFeet = { ...ALL_GROUNDED_FEET };
    this.stepCommandDispatched = false;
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
    this.stepCommandDispatched = false;
    this.stepIndex = step.index;
    this.groundedFeet = { ...step.groundedFeet };
    const motors = extractMotorsByLeg(step.solution);

    this.applyEffects(step.effects);

    const effectiveScale = clamp(
      this.speedScale * step.speedScale,
      MIN_SEQUENCE_SPEED_SCALE,
      MAX_SEQUENCE_SPEED_SCALE
    );
    const maxSpeed = Math.round(MAX_MOTOR_SPEED_AT_FULL_SCALE * effectiveScale);
    const minDurationSec = clamp(0.18 / effectiveScale, 0.15, 0.9);

    this.hubController.moveToTargets(motors, {
      maxSpeedDegPerSec: maxSpeed,
      minDurationSec,
    });
    if (!this.active) return;

    this.stepCommandDispatched = true;
    this.emit();

    if (!this.hubController.getSnapshot().isMoving) {
      this.onStepSettled();
    }
  }

  private returnToNeutralAndFinish(): void {
    this.finishingNeutral = true;
    this.stepCommandDispatched = false;
    this.groundedFeet = { ...ALL_GROUNDED_FEET };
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

    const motors = extractMotorsByLeg(neutralSol);
    this.hubController.moveToTargets(motors, {
      maxSpeedDegPerSec: Math.round(
        MAX_MOTOR_SPEED_AT_FULL_SCALE * this.speedScale
      ),
      minDurationSec: 0.2,
    });
    if (!this.active) return;

    this.stepCommandDispatched = true;
    this.emit();

    if (!this.hubController.getSnapshot().isMoving) {
      this.completeCleanly();
    }
  }

  private completeCleanly(): void {
    this.resetPlaybackState();
    this.hubController.clearHubEffects();
    this.emit();
  }

  private faultStop(reason: SequenceFaultReason): void {
    this.resetPlaybackState();
    this.fault = reason;
    this.hubController.emergencyStop();
    this.hubController.clearHubEffects();
    this.emit();
  }

  private onHubTelemetry(): void {
    const hubSnap = this.hubController.getSnapshot();
    if (Math.abs(this.snapshot.speedScale - hubSnap.speedScale) >= 1e-4) {
      this.emit();
    }
    if (!this.active) return;

    if (!hubSnap.connected || !hubSnap.allSlidersHomed) {
      this.abort();
      return;
    }

    for (const hubId of HUB_IDS) {
      if (hubSnap.hubs[hubId].ports.some((port) => port.stalled)) {
        this.faultStop("stall");
        return;
      }
    }

    if (this.holdTimer !== null) return;
    if (!this.stepCommandDispatched) return;

    if (hubSnap.isMoving) return;

    this.stepCommandDispatched = false;
    this.onStepSettled();
  }

  private onStepSettled(): void {
    if (!this.active) return;

    if (this.finishingNeutral) {
      this.completeCleanly();
      return;
    }

    if (this.stopping) {
      // If a paw is lifted, place it back down at the current shifted body pose
      // (or the most recent grounded pre-shift pose when the lifted pose tilts too
      // high to reach the ground) before returning to neutral.
      if (!areAllFeetGrounded(this.groundedFeet)) {
        const currentStep = this.steps[this.stepIndex];
        let placeSol = currentStep
          ? solveRobotBodyPose(
              this.config,
              currentStep.bodyPose,
              this.nominalFeet
            )
          : null;
        if (!placeSol?.feasible) {
          for (let i = this.stepIndex - 1; i >= 0; i--) {
            const candidate = this.steps[i];
            if (!candidate || !areAllFeetGrounded(candidate.groundedFeet)) {
              continue;
            }
            const sol = solveRobotBodyPose(
              this.config,
              candidate.bodyPose,
              this.nominalFeet
            );
            if (sol.feasible) {
              placeSol = sol;
              break;
            }
          }
        }
        if (placeSol?.feasible) {
          this.stepCommandDispatched = false;
          this.groundedFeet = { ...ALL_GROUNDED_FEET };
          const motors = extractMotorsByLeg(placeSol);
          this.hubController.moveToTargets(motors, {
            maxSpeedDegPerSec: Math.round(
              MAX_MOTOR_SPEED_AT_FULL_SCALE * this.speedScale
            ),
            minDurationSec: 0.18,
          });

          this.stepCommandDispatched = true;
          this.emit();
          if (!this.hubController.getSnapshot().isMoving) {
            this.returnToNeutralAndFinish();
          }
          return;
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
