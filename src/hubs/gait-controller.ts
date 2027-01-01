import { DEFAULT_ROBOT_CONFIG, getHubDisplayYawDeg } from "@/assembly";
import {
  ALL_GROUNDED_FEET,
  CRAWL_LEG_SEQUENCE,
  DEFAULT_CRAWL_MIN_SWING_MARGIN_STUDS,
  GAIT_FAULT_LIGHT_COLOR,
  GAIT_LIGHT_COLORS,
  GAIT_STOPPING_LIGHT_COLOR,
  GAIT_TYPE_MATRICES,
  LEG_IDS,
  MATRIX_EXPRESSIONS,
  STANCE_SQUARE_TOLERANCE_STUDS,
  TROT_DIAGONAL_PAIRS,
  ZERO_GAIT_COMMAND,
  analyzeStanceSquareness,
  clamp,
  cloneWorldFeet,
  computeImuLevelingOrientation,
  computeNextFootholdWorld,
  computeNominalWorldFeet,
  computeWalkEnvelope,
  computeWeightShiftPose,
  createGroundedFeetExcept,
  estimateStanceCenterPose,
  extractMotorsByLeg,
  getFootContactMatrix,
  getGaitDirectionMatrix,
  getGaitSoundCueTones,
  getGaitTypeSoundCue,
  getImuLevelingMatrix,
  getOrientedMatrixPixels,
  getSpeedLevelMatrix,
  getSpeedStepTones,
  isGaitCommandZero,
  isStanceSquare,
  planRecoveryFootStep,
  planTrotLiftStep,
  selectCrawlLegSequence,
  selectInitialCrawlLegIndex,
  selectInitialTrotPairIndex,
  selectNextRecoveryLeg,
  solveRobotBodyPose,
  solveRobotFromMotorAngles,
  type BodyPose,
  type DiagonalPair,
  type GaitCommand,
  type GaitSoundCue,
  type GaitType,
  type HubLightColor,
  type LegId,
  type LegMotorAngles,
  type Matrix5x5,
  type RobotConfig,
  type Vec3,
  type WalkEnvelope,
} from "@/robot";

import type { DualHubController, DualHubSnapshot } from "./dual-hub-controller";
import { HUB_IDS } from "./mapping";

export type GaitPhase =
  "idle" | "shift" | "lift" | "swing" | "place" | "advance";

export type GaitFaultReason = "stall" | "unreachable";

export interface GaitSnapshot {
  readonly active: boolean;
  readonly stopping: boolean;
  readonly recovering: boolean;
  readonly stanceSquare: boolean;
  readonly gaitType: GaitType;
  readonly imuLeveling: boolean;
  readonly effectsEnabled: boolean;
  readonly command: GaitCommand;
  readonly speedScale: number;
  readonly phase: GaitPhase;
  readonly activeLeg: LegId | null;
  readonly activeLegs: readonly LegId[];
  readonly groundedFeet: Record<LegId, boolean>;
  readonly worldFootAnchors: Record<LegId, Vec3>;
  readonly stepCount: number;
  readonly fault: GaitFaultReason | null;
}

export interface RecoverStanceOptions {
  readonly resetOriginOnComplete?: boolean;
  readonly onComplete?: () => void;
}

/**
 * Averages pitch and roll (degrees) across all connected hubs reporting IMU data.
 */
export function getAverageHubImu(
  snapshot: Pick<DualHubSnapshot, "hubs">
): { pitchDeg: number; rollDeg: number } | null {
  let pitchSum = 0;
  let rollSum = 0;
  let count = 0;
  for (const hubId of HUB_IDS) {
    const imu = snapshot.hubs[hubId].imu;
    if (!imu) continue;
    pitchSum += imu.pitch;
    rollSum += imu.roll;
    count += 1;
  }
  if (count === 0) return null;
  return { pitchDeg: pitchSum / count, rollDeg: rollSum / count };
}

type GaitListener = () => void;

const OVERLAY_DURATION_MS = 900;
const SETTLED_SOUND_COOLDOWN_MS = 1500;
const MAX_RECOVERY_STEPS = 8;
const LIFTED_FOOT_CLEARANCE_THRESHOLD_STUDS = 0.25;

function lightColorKey(color: HubLightColor): string {
  return `${color.h},${color.s},${color.v}`;
}

function matrixKey(pixels: readonly number[]): string {
  return pixels.join(",");
}

/**
 * Telemetry-driven gait controller (crawl and trot).
 *
 * Subscribes to `DualHubController` telemetry and advances through stability-verified
 * `runTarget` phases (`shift` -> `lift` -> `swing` -> `place` -> `advance`)
 * only after live hub telemetry confirms motors have converged and no stall fault occurred.
 */
export class GaitController {
  private readonly hubController: DualHubController;
  private readonly config: RobotConfig;
  private readonly envelopes: Record<GaitType, WalkEnvelope>;
  private readonly listeners = new Set<GaitListener>();
  private unsubscribeHub: (() => void) | null = null;

  private active = false;
  private stopping = false;
  private recovering = false;
  private gaitType: GaitType = "crawl";
  private imuLeveling = false;
  private effectsEnabled = true;
  private feedbackActive = false;
  private command: GaitCommand = ZERO_GAIT_COMMAND;
  private phase: GaitPhase = "idle";
  private activeLeg: LegId | null = null;
  private activeLegs: readonly LegId[] = [];
  private groundedFeet: Record<LegId, boolean> = { ...ALL_GROUNDED_FEET };
  private worldFootAnchors: Record<LegId, Vec3>;
  private stepCount = 0;
  private fault: GaitFaultReason | null = null;

  private overlayMatrix: Matrix5x5 | null = null;
  private overlayTimer: ReturnType<typeof setTimeout> | null = null;
  private visualsOwned = false;
  private lastLightKey: string | null = null;
  private lastFrontMatrixKey: string | null = null;
  private lastRearMatrixKey: string | null = null;
  private lastSettledSoundAtMs = 0;

  private legSequence: readonly LegId[] = CRAWL_LEG_SEQUENCE;
  private legIndex = 0;
  private trotPairIndex = 0;
  private shiftedBodyPose: BodyPose | null = null;
  private pendingFoothold: {
    swingBodyPose: BodyPose;
    landingFoot: Vec3;
    liftedStartFoot: Vec3;
    liftedTargetFoot: Vec3;
  } | null = null;
  private pendingTrotFootholds: {
    pair: DiagonalPair;
    swingBodyPose: BodyPose;
    landingFeet: Record<LegId, Vec3>;
    liftedStartFeet: Record<LegId, Vec3>;
    liftedTargetFeet: Record<LegId, Vec3>;
  } | null = null;
  private phaseCommandDispatched = false;
  private immediateSettleTimer: ReturnType<typeof setTimeout> | null = null;
  private recoveryTargetCenter: BodyPose | null = null;
  private recoveryTargetFeet: Record<LegId, Vec3> | null = null;
  private recoveryStepsTaken = 0;
  private recoveryResetOriginOnComplete = false;
  private recoveryOnComplete: (() => void) | null = null;
  private recoveryUnreachableLegs = new Set<LegId>();
  private recoveryPlacingLifted = false;
  private snapshot: GaitSnapshot;

  constructor(
    hubController: DualHubController,
    config: RobotConfig = DEFAULT_ROBOT_CONFIG
  ) {
    this.hubController = hubController;
    this.config = config;
    this.envelopes = {
      crawl: computeWalkEnvelope(config, "crawl"),
      trot: computeWalkEnvelope(config, "trot"),
    };
    this.worldFootAnchors = computeNominalWorldFeet(config);
    this.snapshot = this.buildSnapshot();
    this.attach();
  }

  public attach(): void {
    if (this.unsubscribeHub) return;
    this.unsubscribeHub = this.hubController.subscribe(() => {
      this.handleTelemetry(this.hubController.getSnapshot());
    });
  }

  public detach(): void {
    this.clearOverlayTimer();
    this.abort(null);
    this.clearOwnedVisuals();
    this.unsubscribeHub?.();
    this.unsubscribeHub = null;
  }

  public subscribe = (listener: GaitListener): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  public getSnapshot = (): GaitSnapshot => {
    return this.snapshot;
  };

  private get speedScale(): number {
    return this.hubController.getSpeedScale();
  }

  public getWalkEnvelope(gaitType: GaitType = this.gaitType): WalkEnvelope {
    return this.envelopes[gaitType];
  }

  public setEffectsEnabled(enabled: boolean): void {
    if (this.effectsEnabled === enabled) return;
    this.effectsEnabled = enabled;
    if (!enabled) {
      this.clearOverlayTimer();
      this.overlayMatrix = null;
      if (this.visualsOwned) {
        this.clearOwnedVisuals();
      }
      this.hubController.stopHubSound();
    } else {
      this.syncHubVisuals();
    }
    this.hubController.playHubSound(
      "front",
      getGaitSoundCueTones(enabled ? "effects-on" : "effects-off")
    );
    this.emit();
  }

  public setFeedbackActive(active: boolean): void {
    if (this.feedbackActive === active) return;
    this.feedbackActive = active;
    if (!active) {
      this.clearOverlayTimer();
      this.overlayMatrix = null;
    }
    this.syncHubVisuals();
  }

  public notifyBlockedGaitSwitch(): void {
    this.playCue("gait-blocked");
  }

  public notifySpeedLimit(): void {
    this.showTransientOverlay(getSpeedLevelMatrix(this.speedScale));
    this.playCue("gait-speed-limit");
  }

  public notifyControlTaken(): void {
    this.playCue("control-take");
  }

  public notifyControlReleased(): void {
    this.playCue("control-release");
  }

  public notifyModeSwitch(
    mode: "pose" | "balance" | "sequence" | "gait"
  ): void {
    this.playCue(
      mode === "pose"
        ? "mode-pose"
        : mode === "balance"
          ? "mode-balance"
          : mode === "sequence"
            ? "mode-sequence"
            : "mode-gait"
    );
  }

  public notifyResetPose(): void {
    this.playCue("reset-pose");
  }

  public notifySequenceSelected(): void {
    this.playCue("sequence-select");
  }

  public notifyPosePresetSelected(): void {
    this.playCue("sequence-select");
  }

  public notifyPoseApplied(): void {
    this.playCue("pose-apply");
  }

  public notifySequenceStop(): void {
    this.playCue("sequence-stop");
  }

  public notifyEmergencyStop(): void {
    this.playCue("emergency-stop");
  }

  public setGaitType(
    gaitType: GaitType,
    options?: { playSound?: boolean }
  ): void {
    if (this.active) {
      if (options?.playSound !== false) {
        this.notifyBlockedGaitSwitch();
      }
      return;
    }
    if (this.gaitType === gaitType) return;
    this.gaitType = gaitType;
    this.clearOverlayTimer();
    this.overlayMatrix = null;
    this.emit();
    this.syncHubVisuals();
    if (options?.playSound !== false) {
      this.playCue(getGaitTypeSoundCue(gaitType));
    }
  }

  public setImuLeveling(
    enabled: boolean,
    options?: { playSound?: boolean }
  ): void {
    if (this.imuLeveling === enabled) return;
    this.imuLeveling = enabled;
    this.emit();
    this.showTransientOverlay(getImuLevelingMatrix(enabled));
    if (options?.playSound !== false) {
      this.playCue(enabled ? "gait-imu-on" : "gait-imu-off");
    }
  }

  public setSpeedScale(
    speedScale: number,
    options?: { playSound?: boolean }
  ): void {
    if (!this.hubController.setSpeedScale(speedScale)) return;
    const next = this.speedScale;
    this.emit();
    this.showTransientOverlay(getSpeedLevelMatrix(next));
    if (this.effectsEnabled && options?.playSound !== false) {
      this.hubController.playHubSound("front", getSpeedStepTones(next));
    }
  }

  public setCommand(command: GaitCommand): void {
    this.command = {
      vx: clamp(command.vx, -1, 1),
      vy: clamp(command.vy, -1, 1),
      yawRate: clamp(command.yawRate, -1, 1),
    };
    this.emit();
  }

  /** Resets world foot anchors back to the origin (e.g. after Reset Pose). */
  public resetWorldOrigin(): void {
    if (this.active) return;
    const nominal = computeNominalWorldFeet(this.config);
    const alreadyNominal =
      this.fault === null &&
      LEG_IDS.every(
        (id) =>
          this.groundedFeet[id] &&
          Math.abs(this.worldFootAnchors[id].x - nominal[id].x) < 1e-4 &&
          Math.abs(this.worldFootAnchors[id].y - nominal[id].y) < 1e-4 &&
          Math.abs(this.worldFootAnchors[id].z - nominal[id].z) < 1e-4
      );
    if (alreadyNominal) return;
    this.worldFootAnchors = nominal;
    this.groundedFeet = { ...ALL_GROUNDED_FEET };
    this.fault = null;
    this.emit();
    this.syncHubVisuals();
  }

  /** Starts walking in the specified direction (or updates direction if already walking). */
  public start(
    command: GaitCommand,
    options?: { playStartSound?: boolean }
  ): void {
    const hubSnap = this.hubController.getSnapshot();
    if (!hubSnap.connected || !hubSnap.allSlidersHomed) return;
    if (isGaitCommandZero(command)) return;

    this.command = {
      vx: clamp(command.vx, -1, 1),
      vy: clamp(command.vy, -1, 1),
      yawRate: clamp(command.yawRate, -1, 1),
    };
    this.fault = null;
    this.stopping = false;
    this.recoveryResetOriginOnComplete = false;
    this.recoveryOnComplete = null;

    if (this.active) {
      this.emit();
      this.syncHubVisuals();
      return;
    }

    if (options?.playStartSound) {
      this.playCue("gait-start");
    }

    const activeEnvelope = this.getWalkEnvelope();
    this.active = true;
    this.groundedFeet = { ...ALL_GROUNDED_FEET };
    const startCenter = estimateStanceCenterPose(
      this.worldFootAnchors,
      activeEnvelope.walkHeight
    );
    this.legSequence = selectCrawlLegSequence(this.command);
    this.legIndex = selectInitialCrawlLegIndex(
      this.config,
      this.worldFootAnchors,
      startCenter,
      this.legSequence
    );
    this.trotPairIndex = selectInitialTrotPairIndex(
      this.config,
      this.worldFootAnchors,
      startCenter
    );
    this.shiftedBodyPose = null;
    this.pendingFoothold = null;
    this.pendingTrotFootholds = null;
    this.phaseCommandDispatched = false;
    this.phase = "idle";
    this.activeLeg = null;
    this.activeLegs = [];

    this.emit();
    this.advanceToNextPhase();
  }

  /**
   * Gracefully stops the gait: places any lifted leg(s), squares up out-of-position
   * feet into a nominal rectangle one leg at a time, and settles to neutral height.
   */
  public requestStop(): void {
    if (!this.active) return;
    this.stopping = true;
    this.emit();
    this.syncHubVisuals();
  }

  /**
   * Safely recovers the robot into a level neutral nominal rectangle stance:
   * places any lifted foot straight down, steps out-of-square feet one at a time
   * back to their nominal corners, and levels the body at nominal height.
   */
  public recoverStance(options?: RecoverStanceOptions): boolean {
    const hubSnap = this.hubController.getSnapshot();
    if (!hubSnap.connected || !hubSnap.allSlidersHomed || this.active) {
      return false;
    }

    this.fault = null;
    this.active = true;
    this.stopping = true;
    this.recovering = true;
    this.recoveryResetOriginOnComplete =
      options?.resetOriginOnComplete ?? false;
    this.recoveryOnComplete = options?.onComplete ?? null;
    this.recoveryStepsTaken = 0;
    this.recoveryUnreachableLegs.clear();
    this.recoveryPlacingLifted = false;
    this.pendingFoothold = null;
    this.pendingTrotFootholds = null;
    this.shiftedBodyPose = null;
    this.phaseCommandDispatched = false;
    this.activeLeg = null;
    this.activeLegs = [];

    const liveSolution = solveRobotFromMotorAngles(
      this.config,
      hubSnap.motorsByLeg,
      this.worldFootAnchors,
      { groundedFeet: this.groundedFeet }
    );
    const liftedLegs = LEG_IDS.filter(
      (id) =>
        !this.groundedFeet[id] ||
        liveSolution.legs[id].achievedFootWorld.z - this.config.leg.tireRadius >
          LIFTED_FOOT_CLEARANCE_THRESHOLD_STUDS
    );

    if (liftedLegs.length > 0) {
      const landedFeet = cloneWorldFeet(this.worldFootAnchors);
      for (const id of liftedLegs) {
        const achieved = liveSolution.legs[id].achievedFootWorld;
        landedFeet[id] = {
          x: achieved.x,
          y: achieved.y,
          z: this.config.leg.tireRadius,
        };
      }
      const straightDownSol = solveRobotBodyPose(
        this.config,
        liveSolution.bodyPose,
        landedFeet
      );
      if (straightDownSol.feasible) {
        this.worldFootAnchors = landedFeet;
        this.recoveryPlacingLifted = true;
        this.phase = "place";
        this.activeLeg = liftedLegs[0]!;
        this.activeLegs = liftedLegs;
        this.dispatchMotors(
          extractMotorsByLeg(straightDownSol),
          this.speedScale * 0.85
        );
        return true;
      }

      const fallbackSol = solveRobotBodyPose(
        this.config,
        liveSolution.bodyPose,
        this.worldFootAnchors
      );
      if (fallbackSol.feasible) {
        this.recoveryPlacingLifted = true;
        this.phase = "place";
        this.activeLeg = liftedLegs[0]!;
        this.activeLegs = liftedLegs;
        this.dispatchMotors(
          extractMotorsByLeg(fallbackSol),
          this.speedScale * 0.85
        );
        return true;
      }

      this.groundedFeet = { ...ALL_GROUNDED_FEET };
    }

    const analysis = analyzeStanceSquareness(
      this.config,
      this.worldFootAnchors
    );
    this.recoveryTargetCenter = analysis.centerPose;
    this.recoveryTargetFeet = analysis.nominalFeet;
    this.phase = "idle";
    this.emit();
    this.advanceRecoveryPhase();
    return true;
  }

  private clearRecoveryState(): void {
    this.recovering = false;
    this.recoveryTargetCenter = null;
    this.recoveryTargetFeet = null;
    this.recoveryStepsTaken = 0;
    this.recoveryResetOriginOnComplete = false;
    this.recoveryOnComplete = null;
    this.recoveryUnreachableLegs.clear();
    this.recoveryPlacingLifted = false;
  }

  private clearImmediateSettleTimer(): void {
    if (this.immediateSettleTimer !== null) {
      clearTimeout(this.immediateSettleTimer);
      this.immediateSettleTimer = null;
    }
  }

  private resetToIdle(
    fault: GaitFaultReason | null,
    resetGroundedFeet: boolean
  ): void {
    const finishedGracefulStop = this.stopping && fault === null;
    this.clearImmediateSettleTimer();
    this.clearRecoveryState();
    this.active = false;
    this.stopping = false;
    this.phase = "idle";
    this.activeLeg = null;
    this.activeLegs = [];
    if (resetGroundedFeet) {
      this.groundedFeet = { ...ALL_GROUNDED_FEET };
    }
    this.pendingFoothold = null;
    this.pendingTrotFootholds = null;
    this.phaseCommandDispatched = false;
    if (fault !== null || !resetGroundedFeet) {
      this.fault = fault;
    }
    if (fault !== null) {
      this.clearOverlayTimer();
      this.overlayMatrix = null;
    }
    this.emit();
    this.syncHubVisuals();
    if (fault !== null) {
      this.playCue("gait-fault");
    } else if (finishedGracefulStop) {
      const now = Date.now();
      if (now - this.lastSettledSoundAtMs >= SETTLED_SOUND_COOLDOWN_MS) {
        this.lastSettledSoundAtMs = now;
        this.playCue("gait-settled");
      }
    }
  }

  /** Immediately halts the gait without waiting for placement (used by E-Stop or disconnects). */
  public abort(fault: GaitFaultReason | null = null): void {
    this.clearImmediateSettleTimer();
    if (!this.active && !fault) return;
    this.resetToIdle(fault, false);
  }

  public dispose(): void {
    this.detach();
    this.listeners.clear();
  }

  private handleTelemetry(hubSnap: DualHubSnapshot): void {
    if (Math.abs(this.snapshot.speedScale - hubSnap.speedScale) >= 1e-4) {
      this.emit();
    }
    if (!hubSnap.connected) {
      this.resetVisualCache();
    } else if (this.shouldDisplayVisuals() && !this.visualsOwned) {
      this.syncHubVisuals();
    }

    if (!this.active) return;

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

    if (!this.phaseCommandDispatched) {
      return;
    }

    if (hubSnap.isMoving) return;

    this.onPhaseSettled();
  }

  private onPhaseSettled(): void {
    this.phaseCommandDispatched = false;

    if (this.recovering) {
      if (this.phase === "place") {
        if (this.recoveryPlacingLifted) {
          this.recoveryPlacingLifted = false;
          this.groundedFeet = { ...ALL_GROUNDED_FEET };
          const analysis = analyzeStanceSquareness(
            this.config,
            this.worldFootAnchors
          );
          this.recoveryTargetCenter = analysis.centerPose;
          this.recoveryTargetFeet = analysis.nominalFeet;
        } else if (this.activeLeg && this.pendingFoothold) {
          this.worldFootAnchors = {
            ...this.worldFootAnchors,
            [this.activeLeg]: { ...this.pendingFoothold.landingFoot },
          };
          this.groundedFeet = { ...ALL_GROUNDED_FEET };
          this.pendingFoothold = null;
        }
      }

      if (this.phase === "advance") {
        this.groundedFeet = { ...ALL_GROUNDED_FEET };
        this.activeLeg = null;
        this.activeLegs = [];
        this.shiftedBodyPose = null;
        if (this.stopping) {
          this.finishRecovery();
          return;
        }
      }

      this.advanceRecoveryPhase();
      return;
    }

    if (this.phase === "place") {
      if (this.gaitType === "trot" && this.pendingTrotFootholds) {
        this.worldFootAnchors = cloneWorldFeet(
          this.pendingTrotFootholds.landingFeet
        );
        this.groundedFeet = { ...ALL_GROUNDED_FEET };
        this.pendingTrotFootholds = null;
        this.stepCount += 2;
      } else if (this.activeLeg && this.pendingFoothold) {
        this.worldFootAnchors = {
          ...this.worldFootAnchors,
          [this.activeLeg]: { ...this.pendingFoothold.landingFoot },
        };
        this.groundedFeet = { ...ALL_GROUNDED_FEET };
        this.pendingFoothold = null;
        this.stepCount += 1;
      }
    }

    if (this.phase === "advance") {
      this.groundedFeet = { ...ALL_GROUNDED_FEET };
      this.activeLeg = null;
      this.activeLegs = [];
      this.shiftedBodyPose = null;
      if (this.stopping) {
        this.resetToIdle(null, true);
        return;
      }
      this.legSequence = selectCrawlLegSequence(this.command);
      this.legIndex = 0;
      this.trotPairIndex = 0;
    }

    if (this.stopping && (this.phase === "shift" || this.phase === "place")) {
      this.beginSquareUpRecovery();
      return;
    }

    this.advanceToNextPhase();
  }

  private beginSquareUpRecovery(): void {
    const analysis = analyzeStanceSquareness(
      this.config,
      this.worldFootAnchors
    );
    this.recovering = true;
    this.phase = "idle";
    this.activeLeg = null;
    this.activeLegs = [];
    this.shiftedBodyPose = null;
    this.recoveryTargetCenter = analysis.centerPose;
    this.recoveryTargetFeet = analysis.nominalFeet;
    this.recoveryStepsTaken = 0;
    this.recoveryUnreachableLegs.clear();
    this.recoveryPlacingLifted = false;
    this.pendingFoothold = null;
    this.pendingTrotFootholds = null;
    this.advanceRecoveryPhase();
  }

  private finishRecovery(): void {
    const onComplete = this.recoveryOnComplete;
    const resetOrigin = this.recoveryResetOriginOnComplete;
    if (resetOrigin) {
      this.worldFootAnchors = computeNominalWorldFeet(this.config);
    }
    this.resetToIdle(null, true);
    onComplete?.();
  }

  private advanceRecoveryPhase(): void {
    if (!this.active) return;

    if (!this.stopping) {
      if (this.phase === "lift") {
        this.dispatchPlace(true);
        return;
      }
      if (this.phase === "swing") {
        this.dispatchPlace(false);
        return;
      }

      const startCenter = estimateStanceCenterPose(
        this.worldFootAnchors,
        this.envelopes[this.gaitType].walkHeight
      );
      this.clearRecoveryState();
      this.legSequence = selectCrawlLegSequence(this.command);
      this.legIndex = selectInitialCrawlLegIndex(
        this.config,
        this.worldFootAnchors,
        startCenter,
        this.legSequence
      );
      this.trotPairIndex = selectInitialTrotPairIndex(
        this.config,
        this.worldFootAnchors,
        startCenter
      );
      this.phase = "idle";
      this.advanceToNextPhase();
      return;
    }

    switch (this.phase) {
      case "shift": {
        this.dispatchLift();
        return;
      }
      case "lift": {
        this.dispatchSwing();
        return;
      }
      case "swing": {
        this.dispatchPlace(false);
        return;
      }
      case "advance": {
        this.finishRecovery();
        return;
      }
      case "idle":
      case "place": {
        if (this.recoveryTargetFeet) {
          while (this.recoveryStepsTaken < MAX_RECOVERY_STEPS) {
            const nextLeg = selectNextRecoveryLeg(
              this.worldFootAnchors,
              this.recoveryTargetFeet,
              STANCE_SQUARE_TOLERANCE_STUDS,
              this.recoveryUnreachableLegs
            );
            if (!nextLeg) break;
            if (this.dispatchRecoveryShift(nextLeg)) {
              return;
            }
            this.recoveryUnreachableLegs.add(nextLeg);
          }
        }
        this.dispatchAdvanceToCenter(this.recoveryTargetCenter ?? undefined);
        return;
      }
    }
  }

  private dispatchRecoveryShift(legId: LegId): boolean {
    if (!this.recoveryTargetFeet) return false;
    const hubSnap = this.hubController.getSnapshot();
    const currentPose = solveRobotFromMotorAngles(
      this.config,
      hubSnap.motorsByLeg,
      this.worldFootAnchors,
      { groundedFeet: ALL_GROUNDED_FEET }
    ).bodyPose;

    const recoveryEnvelope = this.envelopes.crawl;
    const shift = computeWeightShiftPose(
      this.config,
      currentPose,
      this.worldFootAnchors,
      legId,
      recoveryEnvelope.walkHeight,
      recoveryEnvelope.stepHeight
    );
    if (!shift) return false;

    const foothold = planRecoveryFootStep(
      this.config,
      shift.bodyPose,
      this.worldFootAnchors,
      legId,
      this.recoveryTargetFeet[legId],
      recoveryEnvelope
    );
    if (!foothold) return false;

    this.activeLeg = legId;
    this.activeLegs = [legId];
    this.groundedFeet = { ...ALL_GROUNDED_FEET };
    this.shiftedBodyPose = shift.bodyPose;
    this.pendingFoothold = foothold;
    this.recoveryStepsTaken += 1;

    if (
      shift.alreadyStable &&
      Math.abs(currentPose.position.z - shift.bodyPose.position.z) < 0.2
    ) {
      this.dispatchLift();
      return true;
    }

    this.phase = "shift";
    this.dispatchMotors(
      extractMotorsByLeg(shift.solution),
      this.speedScale * 0.85
    );
    return true;
  }

  private advanceToNextPhase(): void {
    if (!this.active) return;

    if (this.gaitType === "trot") {
      this.advanceTrotPhase();
      return;
    }

    switch (this.phase) {
      case "idle":
      case "advance": {
        if (this.stopping) {
          this.resetToIdle(null, true);
          return;
        }
        this.dispatchShift(this.legSequence[this.legIndex]!);
        return;
      }
      case "shift": {
        if (this.stopping) {
          this.beginSquareUpRecovery();
          return;
        }
        this.dispatchLift();
        return;
      }
      case "lift": {
        if (this.stopping) {
          this.dispatchPlace(true);
          return;
        }
        this.dispatchSwing();
        return;
      }
      case "swing": {
        this.dispatchPlace(false);
        return;
      }
      case "place": {
        if (this.stopping) {
          this.beginSquareUpRecovery();
          return;
        }
        this.legIndex += 1;
        if (this.legIndex >= this.legSequence.length) {
          this.legSequence = selectCrawlLegSequence(this.command);
          this.legIndex = 0;
        }
        this.dispatchShift(this.legSequence[this.legIndex]!);
        return;
      }
    }
  }

  private advanceTrotPhase(): void {
    switch (this.phase) {
      case "idle":
      case "advance": {
        if (this.stopping) {
          this.resetToIdle(null, true);
          return;
        }
        this.dispatchTrotLift();
        return;
      }
      case "lift": {
        if (this.stopping) {
          this.dispatchTrotPlace(true);
          return;
        }
        this.dispatchTrotSwing();
        return;
      }
      case "swing": {
        this.dispatchTrotPlace(false);
        return;
      }
      case "place": {
        if (this.stopping) {
          this.beginSquareUpRecovery();
          return;
        }
        this.trotPairIndex =
          (this.trotPairIndex + 1) % TROT_DIAGONAL_PAIRS.length;
        this.dispatchTrotLift();
        return;
      }
      case "shift": {
        this.beginSquareUpRecovery();
        return;
      }
    }
  }

  private applyImuLeveling(pose: BodyPose): BodyPose {
    if (!this.imuLeveling) return pose;
    const imu = getAverageHubImu(this.hubController.getSnapshot());
    const trim = computeImuLevelingOrientation(imu);
    if (trim.roll === 0 && trim.pitch === 0) return pose;
    return {
      position: pose.position,
      orientation: {
        roll: pose.orientation.roll + trim.roll,
        pitch: pose.orientation.pitch + trim.pitch,
        yaw: pose.orientation.yaw,
      },
    };
  }

  private dispatchTrotLift(): void {
    const hubSnap = this.hubController.getSnapshot();
    const liveBody = solveRobotFromMotorAngles(
      this.config,
      hubSnap.motorsByLeg,
      this.worldFootAnchors,
      { groundedFeet: ALL_GROUNDED_FEET }
    ).bodyPose;

    const chosen = planTrotLiftStep(
      this.config,
      this.shiftedBodyPose ?? liveBody,
      this.worldFootAnchors,
      this.trotPairIndex,
      this.command,
      this.envelopes.trot,
      (pose) => this.applyImuLeveling(pose)
    );

    if (!chosen) {
      this.abort("unreachable");
      return;
    }

    this.trotPairIndex = chosen.pairIndex;
    this.shiftedBodyPose = chosen.body;
    this.pendingTrotFootholds = { pair: chosen.pair, ...chosen.plan };
    this.activeLeg = chosen.pair[0];
    this.activeLegs = chosen.pair;
    this.phase = "lift";
    this.groundedFeet = createGroundedFeetExcept(chosen.pair);
    this.dispatchMotors(extractMotorsByLeg(chosen.solution), this.speedScale);
  }

  private dispatchTrotSwing(): void {
    if (!this.pendingTrotFootholds) {
      this.abort("unreachable");
      return;
    }
    const { pair, swingBodyPose, liftedTargetFeet } = this.pendingTrotFootholds;
    const solution = solveRobotBodyPose(
      this.config,
      swingBodyPose,
      liftedTargetFeet
    );
    if (!solution.feasible) {
      this.abort("unreachable");
      return;
    }

    // Body glides continuously forward while the lifted diagonal pair swings ahead
    this.shiftedBodyPose = swingBodyPose;
    this.phase = "swing";
    this.groundedFeet = createGroundedFeetExcept(pair);
    this.dispatchMotors(extractMotorsByLeg(solution), this.speedScale);
  }

  private dispatchTrotPlace(placeAtStart: boolean): void {
    if (!this.shiftedBodyPose || !this.pendingTrotFootholds) {
      this.abort("unreachable");
      return;
    }
    const { pair } = this.pendingTrotFootholds;
    const landingFeet = placeAtStart
      ? cloneWorldFeet(this.worldFootAnchors)
      : this.pendingTrotFootholds.landingFeet;
    if (placeAtStart) {
      this.pendingTrotFootholds = {
        ...this.pendingTrotFootholds,
        landingFeet,
      };
    }

    const solution = solveRobotBodyPose(
      this.config,
      this.shiftedBodyPose,
      landingFeet
    );
    if (!solution.feasible) {
      this.abort("unreachable");
      return;
    }

    this.phase = "place";
    this.groundedFeet = createGroundedFeetExcept(pair);
    this.dispatchMotors(extractMotorsByLeg(solution), this.speedScale * 0.9);
  }

  private dispatchShift(legId: LegId): void {
    const hubSnap = this.hubController.getSnapshot();
    const currentPose = solveRobotFromMotorAngles(
      this.config,
      hubSnap.motorsByLeg,
      this.worldFootAnchors,
      { groundedFeet: ALL_GROUNDED_FEET }
    ).bodyPose;

    const crawlEnvelope = this.envelopes.crawl;
    const shift = computeWeightShiftPose(
      this.config,
      currentPose,
      this.worldFootAnchors,
      legId,
      crawlEnvelope.walkHeight,
      crawlEnvelope.stepHeight
    );
    if (!shift) {
      this.abort("unreachable");
      return;
    }

    const leveledShiftPose = this.applyImuLeveling(shift.bodyPose);
    const leveledSolution = solveRobotBodyPose(
      this.config,
      leveledShiftPose,
      this.worldFootAnchors
    );
    const effectiveShiftPose = leveledSolution.feasible
      ? leveledShiftPose
      : shift.bodyPose;
    const effectiveShiftSolution = leveledSolution.feasible
      ? leveledSolution
      : shift.solution;

    const nextLegId =
      this.legSequence[(this.legIndex + 1) % this.legSequence.length];
    const foothold = computeNextFootholdWorld(
      this.config,
      effectiveShiftPose,
      this.worldFootAnchors,
      legId,
      this.command,
      crawlEnvelope,
      DEFAULT_CRAWL_MIN_SWING_MARGIN_STUDS,
      { nextLegId }
    );
    if (!foothold) {
      this.abort("unreachable");
      return;
    }

    this.activeLeg = legId;
    this.activeLegs = [legId];
    this.groundedFeet = { ...ALL_GROUNDED_FEET };
    this.shiftedBodyPose = effectiveShiftPose;
    this.pendingFoothold = foothold;

    // Skip the shift phase if the CoM is already safely inside the upcoming 3-foot triangle
    if (
      shift.alreadyStable &&
      Math.abs(currentPose.position.z - effectiveShiftPose.position.z) < 0.2
    ) {
      this.dispatchLift();
      return;
    }

    this.phase = "shift";
    this.dispatchMotors(
      extractMotorsByLeg(effectiveShiftSolution),
      this.speedScale * 0.85
    );
  }

  private dispatchLift(): void {
    if (!this.activeLeg || !this.shiftedBodyPose || !this.pendingFoothold) {
      this.abort("unreachable");
      return;
    }

    const legId = this.activeLeg;
    const liftedFeet: Record<LegId, Vec3> = {
      ...this.worldFootAnchors,
      [legId]: this.pendingFoothold.liftedStartFoot,
    };
    const solution = solveRobotBodyPose(
      this.config,
      this.shiftedBodyPose,
      liftedFeet
    );
    if (!solution.feasible) {
      this.abort("unreachable");
      return;
    }

    this.phase = "lift";
    this.groundedFeet = createGroundedFeetExcept([legId]);
    this.dispatchMotors(extractMotorsByLeg(solution), this.speedScale);
  }

  private dispatchSwing(): void {
    if (!this.activeLeg || !this.pendingFoothold) {
      this.abort("unreachable");
      return;
    }

    const legId = this.activeLeg;
    const { swingBodyPose, liftedTargetFoot } = this.pendingFoothold;
    const swungFeet: Record<LegId, Vec3> = {
      ...this.worldFootAnchors,
      [legId]: liftedTargetFoot,
    };
    const solution = solveRobotBodyPose(this.config, swingBodyPose, swungFeet);
    if (!solution.feasible) {
      this.abort("unreachable");
      return;
    }

    this.shiftedBodyPose = swingBodyPose;
    this.phase = "swing";
    this.groundedFeet = createGroundedFeetExcept([legId]);
    this.dispatchMotors(extractMotorsByLeg(solution), this.speedScale);
  }

  private dispatchPlace(placeAtStart: boolean): void {
    if (!this.activeLeg || !this.shiftedBodyPose || !this.pendingFoothold) {
      this.abort("unreachable");
      return;
    }

    const legId = this.activeLeg;
    const landing = placeAtStart
      ? this.worldFootAnchors[legId]
      : this.pendingFoothold.landingFoot;
    if (placeAtStart) {
      this.pendingFoothold = {
        ...this.pendingFoothold,
        landingFoot: { ...landing },
      };
    }

    const placedFeet: Record<LegId, Vec3> = {
      ...this.worldFootAnchors,
      [legId]: landing,
    };
    const solution = solveRobotBodyPose(
      this.config,
      this.shiftedBodyPose,
      placedFeet
    );
    if (!solution.feasible) {
      this.abort("unreachable");
      return;
    }

    this.phase = "place";
    this.groundedFeet = createGroundedFeetExcept([legId]);
    this.dispatchMotors(extractMotorsByLeg(solution), this.speedScale * 0.85);
  }

  private dispatchAdvanceToCenter(targetCenter?: BodyPose): void {
    const rawCenter =
      targetCenter ??
      estimateStanceCenterPose(
        this.worldFootAnchors,
        this.config.body.nominalHeight
      );
    const shouldLevel = this.imuLeveling && !this.recoveryResetOriginOnComplete;
    const candidateCenter = shouldLevel
      ? this.applyImuLeveling(rawCenter)
      : rawCenter;
    const leveledSolution = solveRobotBodyPose(
      this.config,
      candidateCenter,
      this.worldFootAnchors
    );
    const solution = leveledSolution.feasible
      ? leveledSolution
      : solveRobotBodyPose(this.config, rawCenter, this.worldFootAnchors);
    if (!solution.feasible) {
      if (this.recovering) {
        this.finishRecovery();
      } else {
        this.resetToIdle(null, true);
      }
      return;
    }

    this.phase = "advance";
    this.activeLeg = null;
    this.activeLegs = [];
    this.groundedFeet = { ...ALL_GROUNDED_FEET };
    this.dispatchMotors(extractMotorsByLeg(solution), this.speedScale * 0.85);
  }

  private dispatchMotors(
    targetMotors: Record<LegId, LegMotorAngles>,
    speedScale: number
  ): void {
    this.clearImmediateSettleTimer();
    this.phaseCommandDispatched = false;
    this.emit();
    this.syncHubVisuals();

    const commandMagnitude = this.stopping
      ? 1
      : clamp(
          Math.max(
            Math.hypot(this.command.vx, this.command.vy),
            Math.abs(this.command.yawRate)
          ),
          0.25,
          1
        );

    this.hubController.moveToTargets(targetMotors, {
      speedScale: clamp(speedScale * commandMagnitude, 0.15, 1),
    });

    if (!this.active) return;

    this.phaseCommandDispatched = true;

    // If motors are already within tolerance of the target, advance asynchronously
    // on the next tick so rapid zero-delta phases can never overflow the call stack.
    if (!this.hubController.getSnapshot().isMoving) {
      this.immediateSettleTimer = setTimeout(() => {
        this.immediateSettleTimer = null;
        if (!this.active || !this.phaseCommandDispatched) return;
        this.onPhaseSettled();
      }, 0);
    }
  }

  private shouldDisplayVisuals(): boolean {
    return (
      this.effectsEnabled &&
      (this.feedbackActive || this.active || this.fault !== null)
    );
  }

  private clearOverlayTimer(): void {
    if (this.overlayTimer !== null) {
      clearTimeout(this.overlayTimer);
      this.overlayTimer = null;
    }
  }

  private resetVisualCache(): void {
    this.visualsOwned = false;
    this.lastLightKey = null;
    this.lastFrontMatrixKey = null;
    this.lastRearMatrixKey = null;
  }

  private clearOwnedVisuals(): void {
    if (!this.visualsOwned) return;
    this.resetVisualCache();
    this.hubController.clearHubLights();
    this.hubController.clearHubDisplays();
  }

  private showTransientOverlay(matrix: Matrix5x5): void {
    if (!this.shouldDisplayVisuals()) return;
    this.clearOverlayTimer();
    this.overlayMatrix = matrix;
    this.syncHubVisuals();
    this.overlayTimer = setTimeout(() => {
      this.overlayTimer = null;
      this.overlayMatrix = null;
      this.syncHubVisuals();
    }, OVERLAY_DURATION_MS);
  }

  private playCue(cue: GaitSoundCue): void {
    if (!this.effectsEnabled) return;
    this.hubController.playHubSound("front", getGaitSoundCueTones(cue));
  }

  private syncHubVisuals(): void {
    if (!this.shouldDisplayVisuals()) {
      this.clearOwnedVisuals();
      return;
    }

    if (!this.hubController.getSnapshot().connected) {
      return;
    }

    this.visualsOwned = true;

    const lightColor =
      this.fault !== null
        ? GAIT_FAULT_LIGHT_COLOR
        : this.active && this.stopping
          ? GAIT_STOPPING_LIGHT_COLOR
          : GAIT_LIGHT_COLORS[this.gaitType];

    const nextLightKey = lightColorKey(lightColor);
    if (nextLightKey !== this.lastLightKey) {
      this.lastLightKey = nextLightKey;
      this.hubController.setHubLights(lightColor, lightColor);
    }

    const frontMatrix: Matrix5x5 =
      this.fault !== null
        ? MATRIX_EXPRESSIONS.alert
        : (this.overlayMatrix ??
          (this.active
            ? getGaitDirectionMatrix(this.command, this.gaitType)
            : GAIT_TYPE_MATRICES[this.gaitType]));

    const rearMatrix: Matrix5x5 =
      this.fault !== null
        ? MATRIX_EXPRESSIONS.alert
        : this.active
          ? getFootContactMatrix(this.groundedFeet)
          : GAIT_TYPE_MATRICES[this.gaitType];

    const frontPixels = getOrientedMatrixPixels(
      frontMatrix,
      getHubDisplayYawDeg("front")
    );
    const rearPixels = getOrientedMatrixPixels(
      rearMatrix,
      getHubDisplayYawDeg("rear")
    );

    const nextFrontKey = matrixKey(frontPixels);
    const nextRearKey = matrixKey(rearPixels);
    if (
      nextFrontKey !== this.lastFrontMatrixKey ||
      nextRearKey !== this.lastRearMatrixKey
    ) {
      this.lastFrontMatrixKey = nextFrontKey;
      this.lastRearMatrixKey = nextRearKey;
      this.hubController.setHubDisplays(frontPixels, rearPixels);
    }
  }

  private buildSnapshot(): GaitSnapshot {
    const allFeetGrounded = LEG_IDS.every((id) => this.groundedFeet[id]);
    const stanceSquare =
      allFeetGrounded && isStanceSquare(this.config, this.worldFootAnchors);
    return {
      active: this.active,
      stopping: this.stopping,
      recovering: this.recovering,
      stanceSquare,
      gaitType: this.gaitType,
      imuLeveling: this.imuLeveling,
      effectsEnabled: this.effectsEnabled,
      command: { ...this.command },
      speedScale: this.speedScale,
      phase: this.phase,
      activeLeg: this.activeLeg,
      activeLegs: [...this.activeLegs],
      groundedFeet: { ...this.groundedFeet },
      worldFootAnchors: cloneWorldFeet(this.worldFootAnchors),
      stepCount: this.stepCount,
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
