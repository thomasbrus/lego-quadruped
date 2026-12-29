import { DEFAULT_ROBOT_CONFIG } from "@/assembly";
import {
  CRAWL_LEG_SEQUENCE,
  LEG_IDS,
  ZERO_GAIT_COMMAND,
  clamp,
  computeNextFootholdWorld,
  computeNominalWorldFeet,
  computeWalkEnvelope,
  computeWeightShiftPose,
  estimateStanceCenterPose,
  isGaitCommandZero,
  selectCrawlLegSequence,
  solveRobotBodyPose,
  solveRobotFromMotorAngles,
  type BodyPose,
  type GaitCommand,
  type GaitType,
  type LegId,
  type LegMotorAngles,
  type RobotConfig,
  type RobotPoseSolution,
  type Vec3,
  type WalkEnvelope,
} from "@/robot";

import type { DualHubController, DualHubSnapshot } from "./dual-hub-controller";
import { HUB_IDS, cloneMotorsByLeg } from "./mapping";
import { DEFAULT_ANGLE_TOLERANCE_DEG, maxMotorAngleErrorDeg } from "./motion";

export type GaitExecutionMode = "continuous" | "step";

export type GaitPhase =
  "idle" | "shift" | "lift" | "swing" | "place" | "advance";

export type GaitFaultReason = "tilt" | "stall" | "unreachable";

export interface GaitSnapshot {
  readonly active: boolean;
  readonly stopping: boolean;
  readonly awaitingStep: boolean;
  readonly gaitType: GaitType;
  readonly executionMode: GaitExecutionMode;
  readonly command: GaitCommand;
  readonly speedScale: number;
  readonly phase: GaitPhase;
  readonly activeLeg: LegId | null;
  readonly groundedFeet: Record<LegId, boolean>;
  readonly worldFootAnchors: Record<LegId, Vec3>;
  readonly stepCount: number;
  readonly fault: GaitFaultReason | null;
}

type GaitListener = () => void;

const ALL_GROUNDED: Record<LegId, boolean> = {
  FL: true,
  FR: true,
  RL: true,
  RR: true,
};

const MAX_SAFE_TILT_DEG = 18;
const GAIT_SETTLE_TOLERANCE_DEG = Math.max(DEFAULT_ANGLE_TOLERANCE_DEG, 3);
const DEFAULT_GAIT_SPEED_SCALE = 0.6;

function cloneFeet(feet: Record<LegId, Vec3>): Record<LegId, Vec3> {
  return {
    FL: { ...feet.FL },
    FR: { ...feet.FR },
    RL: { ...feet.RL },
    RR: { ...feet.RR },
  };
}

function extractMotors(
  solution: RobotPoseSolution
): Record<LegId, LegMotorAngles> {
  const motors = {} as Record<LegId, LegMotorAngles>;
  for (const id of LEG_IDS) {
    motors[id] = solution.legs[id].motors;
  }
  return motors;
}

function groundedExcept(legId: LegId): Record<LegId, boolean> {
  return {
    FL: legId !== "FL",
    FR: legId !== "FR",
    RL: legId !== "RL",
    RR: legId !== "RR",
  };
}

/**
 * Telemetry-driven static crawl gait controller.
 *
 * Subscribes to `DualHubController` telemetry and advances through stability-verified
 * `runTarget` phases (`shift` -> `lift` -> `swing` -> `place` -> `advance`) only after
 * live hub telemetry confirms motors have converged and no tilt/stall fault occurred.
 */
export class GaitController {
  private readonly hubController: DualHubController;
  private readonly config: RobotConfig;
  private readonly envelope: WalkEnvelope;
  private readonly listeners = new Set<GaitListener>();
  private readonly unsubscribeHub: () => void;

  private active = false;
  private stopping = false;
  private awaitingStep = false;
  private gaitType: GaitType = "crawl";
  private executionMode: GaitExecutionMode = "continuous";
  private command: GaitCommand = ZERO_GAIT_COMMAND;
  private speedScale = DEFAULT_GAIT_SPEED_SCALE;
  private phase: GaitPhase = "idle";
  private activeLeg: LegId | null = null;
  private groundedFeet: Record<LegId, boolean> = { ...ALL_GROUNDED };
  private worldFootAnchors: Record<LegId, Vec3>;
  private stepCount = 0;
  private fault: GaitFaultReason | null = null;

  private legSequence: readonly LegId[] = CRAWL_LEG_SEQUENCE;
  private legIndex = 0;
  private cycleStartPose: BodyPose | null = null;
  private shiftedBodyPose: BodyPose | null = null;
  private pendingFoothold: {
    landingFoot: Vec3;
    liftedStartFoot: Vec3;
    liftedTargetFoot: Vec3;
  } | null = null;
  private pendingTargetMotors: Record<LegId, LegMotorAngles> | null = null;
  private phaseCommandDispatched = false;
  private snapshot: GaitSnapshot;

  constructor(
    hubController: DualHubController,
    config: RobotConfig = DEFAULT_ROBOT_CONFIG
  ) {
    this.hubController = hubController;
    this.config = config;
    this.envelope = computeWalkEnvelope(config);
    this.worldFootAnchors = computeNominalWorldFeet(config);
    this.snapshot = this.buildSnapshot();
    this.unsubscribeHub = this.hubController.subscribe(() => {
      this.handleTelemetry(this.hubController.getSnapshot());
    });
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

  public getWalkEnvelope(): WalkEnvelope {
    return this.envelope;
  }

  public setGaitType(gaitType: GaitType): void {
    this.gaitType = gaitType;
    this.emit();
  }

  public setExecutionMode(mode: GaitExecutionMode): void {
    if (this.executionMode === mode) return;
    this.executionMode = mode;
    if (mode === "continuous" && this.active && this.awaitingStep) {
      this.awaitingStep = false;
      this.emit();
      this.advanceToNextPhase();
      return;
    }
    this.emit();
  }

  public setSpeedScale(speedScale: number): void {
    const next = clamp(speedScale, 0.2, 1);
    if (Math.abs(next - this.speedScale) < 1e-4) return;
    this.speedScale = next;
    this.emit();
  }

  public setCommand(command: GaitCommand): void {
    this.command = {
      vx: clamp(command.vx, -1, 1),
      vy: clamp(command.vy, -1, 1),
      yawRate: clamp(command.yawRate, -1, 1),
    };
    this.emit();
  }

  /**
   * Resets world foot anchors back to the origin (e.g. after Reset Pose).
   */
  public resetWorldOrigin(): void {
    if (this.active) return;
    this.worldFootAnchors = computeNominalWorldFeet(this.config);
    this.groundedFeet = { ...ALL_GROUNDED };
    this.fault = null;
    this.emit();
  }

  /**
   * Starts walking in the specified direction (or resumes/updates direction if already walking).
   */
  public start(command: GaitCommand): void {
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

    if (this.active) {
      if (this.awaitingStep && this.executionMode === "continuous") {
        this.awaitingStep = false;
        this.emit();
        this.advanceToNextPhase();
      } else {
        this.emit();
      }
      return;
    }

    this.active = true;
    this.awaitingStep = false;
    this.groundedFeet = { ...ALL_GROUNDED };
    this.legSequence = selectCrawlLegSequence(this.command);
    this.legIndex = 0;
    this.cycleStartPose = estimateStanceCenterPose(
      this.worldFootAnchors,
      this.envelope.walkHeight
    );
    this.shiftedBodyPose = null;
    this.pendingFoothold = null;
    this.pendingTargetMotors = null;
    this.phaseCommandDispatched = false;
    this.phase = "idle";
    this.activeLeg = null;

    this.emit();
    this.advanceToNextPhase();
  }

  /**
   * Executes the next single phase when in Single Phase mode (or starts a new
   * crawl in Single Phase mode if currently idle).
   */
  public triggerNextPhase(command?: GaitCommand): void {
    if (!this.active) {
      this.executionMode = "step";
      const nextCmd = command ?? this.command;
      if (isGaitCommandZero(nextCmd)) return;
      this.start(nextCmd);
      return;
    }

    if (this.awaitingStep) {
      this.awaitingStep = false;
      this.emit();
      this.advanceToNextPhase();
    }
  }

  /**
   * Gracefully stops the gait: if a leg is currently lifted, places it safely
   * onto the ground and settles into a 4-foot stance before going idle.
   */
  public requestStop(): void {
    if (!this.active) return;
    this.stopping = true;
    if (this.awaitingStep) {
      this.awaitingStep = false;
      this.emit();
      this.advanceToNextPhase();
      return;
    }
    this.emit();
  }

  /**
   * Immediately halts the gait without waiting for placement (used by E-Stop or disconnects).
   */
  public abort(fault: GaitFaultReason | null = null): void {
    if (!this.active && !fault) return;
    this.active = false;
    this.stopping = false;
    this.awaitingStep = false;
    this.phase = "idle";
    this.activeLeg = null;
    this.pendingTargetMotors = null;
    this.pendingFoothold = null;
    this.phaseCommandDispatched = false;
    this.fault = fault;
    this.emit();
  }

  public dispose(): void {
    this.unsubscribeHub();
    this.listeners.clear();
  }

  private handleTelemetry(hubSnap: DualHubSnapshot): void {
    if (!this.active) return;

    // Hardware safety checks
    if (!hubSnap.connected || !hubSnap.allSlidersHomed) {
      this.abort(null);
      return;
    }

    for (const hubId of HUB_IDS) {
      const hub = hubSnap.hubs[hubId];
      if (hub.imu) {
        if (
          Math.abs(hub.imu.pitch) > MAX_SAFE_TILT_DEG ||
          Math.abs(hub.imu.roll) > MAX_SAFE_TILT_DEG
        ) {
          this.hubController.emergencyStop();
          this.abort("tilt");
          return;
        }
      }
      if (hub.ports.some((port) => port.stalled)) {
        this.hubController.emergencyStop();
        this.abort("stall");
        return;
      }
    }

    if (
      this.awaitingStep ||
      !this.phaseCommandDispatched ||
      !this.pendingTargetMotors
    ) {
      return;
    }

    // Check if all 12 motors have converged to the current phase target
    if (hubSnap.isMoving) return;

    const maxErr = maxMotorAngleErrorDeg(
      hubSnap.motorsByLeg,
      this.pendingTargetMotors
    );
    if (maxErr > GAIT_SETTLE_TOLERANCE_DEG) {
      return;
    }

    // Current phase has physically completed!
    this.onPhaseSettled();
  }

  private onPhaseSettled(): void {
    this.phaseCommandDispatched = false;
    this.pendingTargetMotors = null;

    if (this.phase === "place" && this.activeLeg && this.pendingFoothold) {
      this.worldFootAnchors = {
        ...this.worldFootAnchors,
        [this.activeLeg]: { ...this.pendingFoothold.landingFoot },
      };
      this.groundedFeet = { ...ALL_GROUNDED };
      this.pendingFoothold = null;
      this.stepCount += 1;
    }

    if (this.phase === "advance") {
      this.groundedFeet = { ...ALL_GROUNDED };
      this.activeLeg = null;
      this.shiftedBodyPose = null;
      this.cycleStartPose = estimateStanceCenterPose(
        this.worldFootAnchors,
        this.envelope.walkHeight
      );
      if (this.stopping) {
        this.finishToIdle();
        return;
      }
      this.legSequence = selectCrawlLegSequence(this.command);
      this.legIndex = 0;
    }

    if (this.stopping && this.phase === "shift") {
      this.dispatchAdvanceToCenter();
      return;
    }

    if (this.stopping && this.phase === "place") {
      this.dispatchAdvanceToCenter();
      return;
    }

    if (this.executionMode === "step" && !this.stopping) {
      this.awaitingStep = true;
      this.emit();
      return;
    }

    this.advanceToNextPhase();
  }

  private advanceToNextPhase(): void {
    if (!this.active) return;

    // Determine next phase in the state machine
    switch (this.phase) {
      case "idle":
      case "advance": {
        if (this.stopping) {
          this.finishToIdle();
          return;
        }
        const legId = this.legSequence[this.legIndex]!;
        this.dispatchShift(legId);
        return;
      }
      case "shift": {
        if (this.stopping) {
          this.dispatchAdvanceToCenter();
          return;
        }
        this.dispatchLift();
        return;
      }
      case "lift": {
        if (this.stopping) {
          // Lower straight back onto the ground safely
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
          this.dispatchAdvanceToCenter();
          return;
        }
        this.legIndex += 1;
        if (this.legIndex >= this.legSequence.length) {
          this.dispatchAdvanceToCenter();
        } else {
          const nextLeg = this.legSequence[this.legIndex]!;
          this.dispatchShift(nextLeg);
        }
        return;
      }
    }
  }

  private dispatchShift(legId: LegId): void {
    const hubSnap = this.hubController.getSnapshot();
    const currentPose = solveRobotFromMotorAngles(
      this.config,
      hubSnap.motorsByLeg,
      this.worldFootAnchors,
      { groundedFeet: ALL_GROUNDED }
    ).bodyPose;

    const shift = computeWeightShiftPose(
      this.config,
      currentPose,
      this.worldFootAnchors,
      legId,
      this.envelope.walkHeight,
      this.envelope.stepHeight
    );
    if (!shift) {
      this.abort("unreachable");
      return;
    }

    const cycleStart =
      this.cycleStartPose ??
      estimateStanceCenterPose(this.worldFootAnchors, this.envelope.walkHeight);
    this.cycleStartPose = cycleStart;

    const foothold = computeNextFootholdWorld(
      this.config,
      shift.bodyPose,
      cycleStart,
      this.worldFootAnchors,
      legId,
      this.command,
      this.envelope
    );
    if (!foothold) {
      this.abort("unreachable");
      return;
    }

    this.activeLeg = legId;
    this.phase = "shift";
    this.groundedFeet = { ...ALL_GROUNDED };
    this.shiftedBodyPose = shift.bodyPose;
    this.pendingFoothold = foothold;

    this.dispatchMotors(extractMotors(shift.solution), this.speedScale * 0.85);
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
    this.groundedFeet = groundedExcept(legId);
    this.dispatchMotors(extractMotors(solution), this.speedScale);
  }

  private dispatchSwing(): void {
    if (!this.activeLeg || !this.shiftedBodyPose || !this.pendingFoothold) {
      this.abort("unreachable");
      return;
    }

    const legId = this.activeLeg;
    const swungFeet: Record<LegId, Vec3> = {
      ...this.worldFootAnchors,
      [legId]: this.pendingFoothold.liftedTargetFoot,
    };
    const solution = solveRobotBodyPose(
      this.config,
      this.shiftedBodyPose,
      swungFeet
    );
    if (!solution.feasible) {
      this.abort("unreachable");
      return;
    }

    this.phase = "swing";
    this.groundedFeet = groundedExcept(legId);
    this.dispatchMotors(extractMotors(solution), this.speedScale);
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
    this.groundedFeet = groundedExcept(legId);
    this.dispatchMotors(extractMotors(solution), this.speedScale * 0.85);
  }

  private dispatchAdvanceToCenter(): void {
    const centerPose = estimateStanceCenterPose(
      this.worldFootAnchors,
      this.envelope.walkHeight
    );
    const solution = solveRobotBodyPose(
      this.config,
      centerPose,
      this.worldFootAnchors
    );
    if (!solution.feasible) {
      this.finishToIdle();
      return;
    }

    this.phase = "advance";
    this.activeLeg = null;
    this.groundedFeet = { ...ALL_GROUNDED };
    this.dispatchMotors(extractMotors(solution), this.speedScale * 0.85);
  }

  private dispatchMotors(
    targetMotors: Record<LegId, LegMotorAngles>,
    speedScale: number
  ): void {
    this.pendingTargetMotors = cloneMotorsByLeg(targetMotors);
    this.phaseCommandDispatched = true;
    this.emit();

    const plan = this.hubController.moveToTargets(targetMotors, {
      speedScale: clamp(speedScale, 0.15, 1),
    });

    // If motors are already within tolerance of the target, advance immediately
    if (plan.moves.length === 0) {
      this.onPhaseSettled();
    }
  }

  private finishToIdle(): void {
    this.active = false;
    this.stopping = false;
    this.awaitingStep = false;
    this.phase = "idle";
    this.activeLeg = null;
    this.groundedFeet = { ...ALL_GROUNDED };
    this.pendingTargetMotors = null;
    this.pendingFoothold = null;
    this.phaseCommandDispatched = false;
    this.emit();
  }

  private buildSnapshot(): GaitSnapshot {
    return {
      active: this.active,
      stopping: this.stopping,
      awaitingStep: this.awaitingStep,
      gaitType: this.gaitType,
      executionMode: this.executionMode,
      command: { ...this.command },
      speedScale: this.speedScale,
      phase: this.phase,
      activeLeg: this.activeLeg,
      groundedFeet: { ...this.groundedFeet },
      worldFootAnchors: cloneFeet(this.worldFootAnchors),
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
