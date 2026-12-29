import { DEFAULT_ROBOT_CONFIG } from "@/assembly";
import {
  CRAWL_LEG_SEQUENCE,
  LEG_IDS,
  TROT_DIAGONAL_PAIRS,
  ZERO_GAIT_COMMAND,
  clamp,
  computeImuLevelingOrientation,
  computeNextFootholdWorld,
  computeNominalWorldFeet,
  computeTrotPairFootholds,
  computeWalkEnvelope,
  computeWeightShiftPose,
  estimateStanceCenterPose,
  isGaitCommandZero,
  selectCrawlLegSequence,
  selectInitialCrawlLegIndex,
  selectInitialTrotPairIndex,
  solveRobotBodyPose,
  solveRobotFromMotorAngles,
  type BodyPose,
  type DiagonalPair,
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

export type GaitPhase =
  "idle" | "shift" | "lift" | "swing" | "place" | "advance";

export type GaitFaultReason = "tilt" | "stall" | "unreachable";

export interface GaitSnapshot {
  readonly active: boolean;
  readonly stopping: boolean;
  readonly gaitType: GaitType;
  readonly imuLeveling: boolean;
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

const ALL_GROUNDED: Record<LegId, boolean> = {
  FL: true,
  FR: true,
  RL: true,
  RR: true,
};

const MAX_SAFE_TILT_DEG = 18;
const GAIT_SETTLE_TOLERANCE_DEG = Math.max(DEFAULT_ANGLE_TOLERANCE_DEG, 3);
const DEFAULT_GAIT_SPEED_SCALE = 1;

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

function groundedExcept(legs: readonly LegId[]): Record<LegId, boolean> {
  const lifted = new Set(legs);
  return {
    FL: !lifted.has("FL"),
    FR: !lifted.has("FR"),
    RL: !lifted.has("RL"),
    RR: !lifted.has("RR"),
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
  private unsubscribeHub: (() => void) | null = null;

  private active = false;
  private stopping = false;
  private gaitType: GaitType = "crawl";
  private imuLeveling = false;
  private command: GaitCommand = ZERO_GAIT_COMMAND;
  private speedScale = DEFAULT_GAIT_SPEED_SCALE;
  private phase: GaitPhase = "idle";
  private activeLeg: LegId | null = null;
  private activeLegs: readonly LegId[] = [];
  private groundedFeet: Record<LegId, boolean> = { ...ALL_GROUNDED };
  private worldFootAnchors: Record<LegId, Vec3>;
  private stepCount = 0;
  private fault: GaitFaultReason | null = null;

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
  private pendingTargetMotors: Record<LegId, LegMotorAngles> | null = null;
  private phaseCommandDispatched = false;
  private immediateSettleTimer: ReturnType<typeof setTimeout> | null = null;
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
    this.attach();
  }

  public attach(): void {
    if (this.unsubscribeHub) return;
    this.unsubscribeHub = this.hubController.subscribe(() => {
      this.handleTelemetry(this.hubController.getSnapshot());
    });
  }

  public detach(): void {
    this.abort(null);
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

  public getWalkEnvelope(): WalkEnvelope {
    return this.envelope;
  }

  public setGaitType(gaitType: GaitType): void {
    if (this.gaitType === gaitType) return;
    if (this.active) return;
    this.gaitType = gaitType;
    this.emit();
  }

  public setImuLeveling(enabled: boolean): void {
    if (this.imuLeveling === enabled) return;
    this.imuLeveling = enabled;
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
      this.emit();
      return;
    }

    this.active = true;
    this.groundedFeet = { ...ALL_GROUNDED };
    const startCenter = estimateStanceCenterPose(
      this.worldFootAnchors,
      this.envelope.walkHeight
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
    this.pendingTargetMotors = null;
    this.phaseCommandDispatched = false;
    this.phase = "idle";
    this.activeLeg = null;
    this.activeLegs = [];

    this.emit();
    this.advanceToNextPhase();
  }

  /**
   * Gracefully stops the gait: if a leg is currently lifted, places it safely
   * onto the ground and settles into a 4-foot stance before going idle.
   */
  public requestStop(): void {
    if (!this.active) return;
    this.stopping = true;
    this.emit();
  }

  /**
   * Immediately halts the gait without waiting for placement (used by E-Stop or disconnects).
   */
  private clearImmediateSettleTimer(): void {
    if (this.immediateSettleTimer !== null) {
      clearTimeout(this.immediateSettleTimer);
      this.immediateSettleTimer = null;
    }
  }

  public abort(fault: GaitFaultReason | null = null): void {
    this.clearImmediateSettleTimer();
    if (!this.active && !fault) return;
    this.active = false;
    this.stopping = false;
    this.phase = "idle";
    this.activeLeg = null;
    this.activeLegs = [];
    this.pendingTargetMotors = null;
    this.pendingFoothold = null;
    this.pendingTrotFootholds = null;
    this.phaseCommandDispatched = false;
    this.fault = fault;
    this.emit();
  }

  public dispose(): void {
    this.detach();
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

    if (!this.phaseCommandDispatched || !this.pendingTargetMotors) {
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

    if (this.phase === "place") {
      if (this.gaitType === "trot" && this.pendingTrotFootholds) {
        this.worldFootAnchors = cloneFeet(
          this.pendingTrotFootholds.landingFeet
        );
        this.groundedFeet = { ...ALL_GROUNDED };
        this.pendingTrotFootholds = null;
        this.stepCount += 2;
      } else if (this.activeLeg && this.pendingFoothold) {
        this.worldFootAnchors = {
          ...this.worldFootAnchors,
          [this.activeLeg]: { ...this.pendingFoothold.landingFoot },
        };
        this.groundedFeet = { ...ALL_GROUNDED };
        this.pendingFoothold = null;
        this.stepCount += 1;
      }
    }

    if (this.phase === "advance") {
      this.groundedFeet = { ...ALL_GROUNDED };
      this.activeLeg = null;
      this.activeLegs = [];
      this.shiftedBodyPose = null;
      if (this.stopping) {
        this.finishToIdle();
        return;
      }
      this.legSequence = selectCrawlLegSequence(this.command);
      this.legIndex = 0;
      this.trotPairIndex = 0;
    }

    if (this.stopping && this.phase === "shift") {
      this.dispatchAdvanceToCenter();
      return;
    }

    if (this.stopping && this.phase === "place") {
      this.dispatchAdvanceToCenter();
      return;
    }

    this.advanceToNextPhase();
  }

  private advanceToNextPhase(): void {
    if (!this.active) return;

    if (this.gaitType === "trot") {
      this.advanceTrotPhase();
      return;
    }

    // Crawl state machine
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
          this.legSequence = selectCrawlLegSequence(this.command);
          this.legIndex = 0;
        }
        const nextLeg = this.legSequence[this.legIndex]!;
        this.dispatchShift(nextLeg);
        return;
      }
    }
  }

  private advanceTrotPhase(): void {
    switch (this.phase) {
      case "idle":
      case "advance": {
        if (this.stopping) {
          this.finishToIdle();
          return;
        }
        const pair = TROT_DIAGONAL_PAIRS[this.trotPairIndex]!;
        this.dispatchTrotLift(pair);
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
          this.dispatchAdvanceToCenter();
          return;
        }
        this.trotPairIndex =
          (this.trotPairIndex + 1) % TROT_DIAGONAL_PAIRS.length;
        const nextPair = TROT_DIAGONAL_PAIRS[this.trotPairIndex]!;
        this.dispatchTrotLift(nextPair);
        return;
      }
      case "shift": {
        this.dispatchAdvanceToCenter();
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

  private dispatchTrotLift(pair: DiagonalPair): void {
    const hubSnap = this.hubController.getSnapshot();
    const liveBody = solveRobotFromMotorAngles(
      this.config,
      hubSnap.motorsByLeg,
      this.worldFootAnchors,
      { groundedFeet: ALL_GROUNDED }
    ).bodyPose;
    const rawBody = this.shiftedBodyPose ?? liveBody;
    const stanceCenter = estimateStanceCenterPose(
      this.worldFootAnchors,
      this.envelope.walkHeight
    );

    const baseBodyCandidates: BodyPose[] = [
      this.applyImuLeveling({
        position: {
          x: rawBody.position.x,
          y: rawBody.position.y,
          z: this.envelope.walkHeight,
        },
        orientation: { roll: 0, pitch: 0, yaw: rawBody.orientation.yaw },
      }),
      this.applyImuLeveling({
        position: stanceCenter.position,
        orientation: { roll: 0, pitch: 0, yaw: stanceCenter.orientation.yaw },
      }),
    ];

    const altIndex = (this.trotPairIndex + 1) % TROT_DIAGONAL_PAIRS.length;
    const pairCandidates: Array<{ pair: DiagonalPair; index: number }> = [
      { pair, index: this.trotPairIndex },
      { pair: TROT_DIAGONAL_PAIRS[altIndex]!, index: altIndex },
    ];

    let chosen: {
      pair: DiagonalPair;
      index: number;
      body: BodyPose;
      plan: NonNullable<ReturnType<typeof computeTrotPairFootholds>>;
      solution: RobotPoseSolution;
    } | null = null;

    for (const candidatePair of pairCandidates) {
      const [legA, legB] = candidatePair.pair;
      const pairMidX =
        (this.worldFootAnchors[legA].x + this.worldFootAnchors[legB].x) / 2;
      const pairMidY =
        (this.worldFootAnchors[legA].y + this.worldFootAnchors[legB].y) / 2;
      const bodyCandidates: BodyPose[] = [
        ...baseBodyCandidates,
        ...[0.35, 0.7].map((t) =>
          this.applyImuLeveling({
            position: {
              x:
                stanceCenter.position.x +
                (pairMidX - stanceCenter.position.x) * t,
              y:
                stanceCenter.position.y +
                (pairMidY - stanceCenter.position.y) * t,
              z: this.envelope.walkHeight,
            },
            orientation: {
              roll: 0,
              pitch: 0,
              yaw: stanceCenter.orientation.yaw,
            },
          })
        ),
      ];

      for (const candidateBody of bodyCandidates) {
        const plan = computeTrotPairFootholds(
          this.config,
          candidateBody,
          this.worldFootAnchors,
          candidatePair.pair,
          this.command,
          this.envelope
        );
        if (!plan) continue;
        const solution = solveRobotBodyPose(
          this.config,
          candidateBody,
          plan.liftedStartFeet
        );
        if (!solution.feasible) continue;
        chosen = {
          pair: candidatePair.pair,
          index: candidatePair.index,
          body: candidateBody,
          plan,
          solution,
        };
        break;
      }
      if (chosen) break;
    }

    if (!chosen) {
      this.abort("unreachable");
      return;
    }

    this.trotPairIndex = chosen.index;
    this.shiftedBodyPose = chosen.body;
    this.pendingTrotFootholds = { pair: chosen.pair, ...chosen.plan };
    this.activeLeg = chosen.pair[0];
    this.activeLegs = chosen.pair;
    this.phase = "lift";
    this.groundedFeet = groundedExcept(chosen.pair);
    this.dispatchMotors(extractMotors(chosen.solution), this.speedScale);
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
    this.groundedFeet = groundedExcept(pair);
    this.dispatchMotors(extractMotors(solution), this.speedScale);
  }

  private dispatchTrotPlace(placeAtStart: boolean): void {
    if (!this.shiftedBodyPose || !this.pendingTrotFootholds) {
      this.abort("unreachable");
      return;
    }
    const { pair } = this.pendingTrotFootholds;
    const landingFeet = placeAtStart
      ? cloneFeet(this.worldFootAnchors)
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
    this.groundedFeet = groundedExcept(pair);
    this.dispatchMotors(extractMotors(solution), this.speedScale * 0.9);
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

    const foothold = computeNextFootholdWorld(
      this.config,
      effectiveShiftPose,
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
    this.activeLegs = [legId];
    this.groundedFeet = { ...ALL_GROUNDED };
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
      extractMotors(effectiveShiftSolution),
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
    this.groundedFeet = groundedExcept([legId]);
    this.dispatchMotors(extractMotors(solution), this.speedScale);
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
    this.groundedFeet = groundedExcept([legId]);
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
    this.groundedFeet = groundedExcept([legId]);
    this.dispatchMotors(extractMotors(solution), this.speedScale * 0.85);
  }

  private dispatchAdvanceToCenter(): void {
    const rawCenter = estimateStanceCenterPose(
      this.worldFootAnchors,
      this.envelope.walkHeight
    );
    const leveledCenter = this.applyImuLeveling(rawCenter);
    const leveledSolution = solveRobotBodyPose(
      this.config,
      leveledCenter,
      this.worldFootAnchors
    );
    const solution = leveledSolution.feasible
      ? leveledSolution
      : solveRobotBodyPose(this.config, rawCenter, this.worldFootAnchors);
    if (!solution.feasible) {
      this.finishToIdle();
      return;
    }

    this.phase = "advance";
    this.activeLeg = null;
    this.activeLegs = [];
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

    const plan = this.hubController.moveToTargets(targetMotors, {
      speedScale: clamp(speedScale * commandMagnitude, 0.15, 1),
    });

    // If motors are already within tolerance of the target, advance asynchronously
    // on the next tick so rapid zero-delta phases can never overflow the call stack.
    if (plan.moves.length === 0) {
      this.clearImmediateSettleTimer();
      this.immediateSettleTimer = setTimeout(() => {
        this.immediateSettleTimer = null;
        if (!this.active || !this.phaseCommandDispatched) return;
        this.onPhaseSettled();
      }, 0);
    }
  }

  private finishToIdle(): void {
    this.clearImmediateSettleTimer();
    this.active = false;
    this.stopping = false;
    this.phase = "idle";
    this.activeLeg = null;
    this.activeLegs = [];
    this.groundedFeet = { ...ALL_GROUNDED };
    this.pendingTargetMotors = null;
    this.pendingFoothold = null;
    this.pendingTrotFootholds = null;
    this.phaseCommandDispatched = false;
    this.emit();
  }

  private buildSnapshot(): GaitSnapshot {
    return {
      active: this.active,
      stopping: this.stopping,
      gaitType: this.gaitType,
      imuLeveling: this.imuLeveling,
      command: { ...this.command },
      speedScale: this.speedScale,
      phase: this.phase,
      activeLeg: this.activeLeg,
      activeLegs: [...this.activeLegs],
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
