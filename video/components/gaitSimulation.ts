import { DEFAULT_ROBOT_CONFIG } from "@/assembly";
import {
  ALL_GROUNDED_FEET,
  DEFAULT_CRAWL_MIN_SWING_MARGIN_STUDS,
  LEG_IDS,
  TROT_DIAGONAL_PAIRS,
  cloneWorldFeet,
  computeNextFootholdWorld,
  computeNominalWorldFeet,
  computeWalkEnvelope,
  computeWeightShiftPose,
  createGroundedFeetExcept,
  createNeutralBodyPose,
  planTrotLiftStep,
  selectCrawlLegSequence,
  selectInitialCrawlLegIndex,
  selectInitialTrotPairIndex,
  solveRobotBodyPose,
  type BodyPose,
  type GaitCommand,
  type LegId,
  type RobotPoseSolution,
  type Vec3,
} from "@/robot";

export type GaitSimulationPreset =
  | "crawl"
  | "trot"
  | "strafe"
  | "turn-in-place"
  | "curve"
  | "curve-walk-off"
  | "walk-off";

type GaitSimPhase = "shift" | "lift" | "swing" | "place";

interface KeyframeSegment {
  readonly phase: GaitSimPhase;
  readonly duration: number;
  readonly groundedFeet: Record<LegId, boolean>;
  readonly fromPose: BodyPose;
  readonly toPose: BodyPose;
  readonly fromFeet: Record<LegId, Vec3>;
  readonly toFeet: Record<LegId, Vec3>;
}

export interface GaitSimulationSample {
  readonly solution: RobotPoseSolution;
  readonly groundedFeet: Record<LegId, boolean>;
}

const CRAWL_SHIFT_DURATION_SEC = 0.24;
const CRAWL_LIFT_DURATION_SEC = 0.12;
const CRAWL_SWING_DURATION_SEC = 0.28;
const CRAWL_PLACE_DURATION_SEC = 0.12;

const TROT_LIFT_DURATION_SEC = 0.13;
const TROT_SWING_DURATION_SEC = 0.34;
const TROT_PLACE_DURATION_SEC = 0.13;

const MAX_TIMELINE_SECONDS = 18;

interface GaitPresetConfig {
  readonly gaitType: "crawl" | "trot";
  readonly command: GaitCommand;
  readonly startOffsetX?: number;
  readonly startTimeSeconds?: number;
}

const PRESET_CONFIGS: Readonly<Record<GaitSimulationPreset, GaitPresetConfig>> =
  {
    crawl: {
      gaitType: "crawl",
      command: { vx: 1, vy: 0, yawRate: 0 },
    },
    trot: {
      gaitType: "trot",
      command: { vx: 1, vy: 0, yawRate: 0 },
    },
    strafe: {
      gaitType: "trot",
      command: { vx: 0, vy: -1, yawRate: 0 },
    },
    "turn-in-place": {
      gaitType: "trot",
      command: { vx: 0, vy: 0, yawRate: 1 },
    },
    curve: {
      gaitType: "trot",
      command: { vx: 0.6, vy: -0.4, yawRate: 0.8 },
    },
    "curve-walk-off": {
      gaitType: "trot",
      command: { vx: 1, vy: 0, yawRate: 0.8 },
      startOffsetX: 14,
      startTimeSeconds: 9,
    },
    "walk-off": {
      gaitType: "trot",
      command: { vx: 1, vy: 0, yawRate: 0 },
    },
  };

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function lerpAngleDeg(a: number, b: number, t: number): number {
  const delta = ((((b - a) % 360) + 540) % 360) - 180;
  return a + delta * t;
}

function smoothstep(t: number): number {
  const clamped = Math.max(0, Math.min(1, t));
  return clamped * clamped * (3 - 2 * clamped);
}

function lerpVec3(a: Vec3, b: Vec3, t: number): Vec3 {
  return {
    x: lerp(a.x, b.x, t),
    y: lerp(a.y, b.y, t),
    z: lerp(a.z, b.z, t),
  };
}

function lerpBodyPose(a: BodyPose, b: BodyPose, t: number): BodyPose {
  return {
    position: lerpVec3(a.position, b.position, t),
    orientation: {
      roll: lerp(a.orientation.roll, b.orientation.roll, t),
      pitch: lerp(a.orientation.pitch, b.orientation.pitch, t),
      yaw: lerpAngleDeg(a.orientation.yaw, b.orientation.yaw, t),
    },
  };
}

function lerpWorldFeet(
  a: Record<LegId, Vec3>,
  b: Record<LegId, Vec3>,
  t: number
): Record<LegId, Vec3> {
  const result = {} as Record<LegId, Vec3>;
  for (const id of LEG_IDS) {
    result[id] = lerpVec3(a[id], b[id], t);
  }
  return result;
}

function buildCrawlTimeline(command: GaitCommand): readonly KeyframeSegment[] {
  const envelope = computeWalkEnvelope(DEFAULT_ROBOT_CONFIG, "crawl");
  const neutralPose = createNeutralBodyPose(DEFAULT_ROBOT_CONFIG);
  let currentFeet = computeNominalWorldFeet(DEFAULT_ROBOT_CONFIG);
  let currentPose: BodyPose = {
    position: {
      x: neutralPose.position.x,
      y: neutralPose.position.y,
      z: envelope.walkHeight,
    },
    orientation: { ...neutralPose.orientation },
  };

  const legSequence = selectCrawlLegSequence(command);
  let legIndex = selectInitialCrawlLegIndex(
    DEFAULT_ROBOT_CONFIG,
    currentFeet,
    currentPose,
    legSequence
  );

  const segments: KeyframeSegment[] = [];
  let elapsed = 0;

  while (elapsed < MAX_TIMELINE_SECONDS) {
    const legId = legSequence[legIndex]!;
    const shift = computeWeightShiftPose(
      DEFAULT_ROBOT_CONFIG,
      currentPose,
      currentFeet,
      legId,
      envelope.walkHeight,
      envelope.stepHeight
    );
    if (!shift) break;

    const nextLegId = legSequence[(legIndex + 1) % legSequence.length];
    const foothold = computeNextFootholdWorld(
      DEFAULT_ROBOT_CONFIG,
      shift.bodyPose,
      currentFeet,
      legId,
      command,
      envelope,
      DEFAULT_CRAWL_MIN_SWING_MARGIN_STUDS,
      { nextLegId }
    );
    if (!foothold) break;

    const threeGrounded = createGroundedFeetExcept([legId]);
    const liftedStartFeet: Record<LegId, Vec3> = {
      ...cloneWorldFeet(currentFeet),
      [legId]: foothold.liftedStartFoot,
    };
    const liftedTargetFeet: Record<LegId, Vec3> = {
      ...cloneWorldFeet(currentFeet),
      [legId]: foothold.liftedTargetFoot,
    };
    const landedFeet: Record<LegId, Vec3> = {
      ...cloneWorldFeet(currentFeet),
      [legId]: foothold.landingFoot,
    };

    const needsShift =
      !shift.alreadyStable ||
      Math.hypot(
        shift.bodyPose.position.x - currentPose.position.x,
        shift.bodyPose.position.y - currentPose.position.y
      ) > 0.05;

    if (needsShift) {
      segments.push({
        phase: "shift",
        duration: CRAWL_SHIFT_DURATION_SEC,
        groundedFeet: { ...ALL_GROUNDED_FEET },
        fromPose: currentPose,
        toPose: shift.bodyPose,
        fromFeet: cloneWorldFeet(currentFeet),
        toFeet: cloneWorldFeet(currentFeet),
      });
      elapsed += CRAWL_SHIFT_DURATION_SEC;
    }

    segments.push(
      {
        phase: "lift",
        duration: CRAWL_LIFT_DURATION_SEC,
        groundedFeet: threeGrounded,
        fromPose: shift.bodyPose,
        toPose: shift.bodyPose,
        fromFeet: cloneWorldFeet(currentFeet),
        toFeet: liftedStartFeet,
      },
      {
        phase: "swing",
        duration: CRAWL_SWING_DURATION_SEC,
        groundedFeet: threeGrounded,
        fromPose: shift.bodyPose,
        toPose: foothold.swingBodyPose,
        fromFeet: liftedStartFeet,
        toFeet: liftedTargetFeet,
      },
      {
        phase: "place",
        duration: CRAWL_PLACE_DURATION_SEC,
        groundedFeet: threeGrounded,
        fromPose: foothold.swingBodyPose,
        toPose: foothold.swingBodyPose,
        fromFeet: liftedTargetFeet,
        toFeet: landedFeet,
      }
    );

    currentPose = foothold.swingBodyPose;
    currentFeet = landedFeet;
    legIndex = (legIndex + 1) % legSequence.length;
    elapsed +=
      CRAWL_LIFT_DURATION_SEC +
      CRAWL_SWING_DURATION_SEC +
      CRAWL_PLACE_DURATION_SEC;
  }

  return segments;
}

function buildTrotTimeline(
  command: GaitCommand,
  startOffsetX = 0
): readonly KeyframeSegment[] {
  const envelope = computeWalkEnvelope(DEFAULT_ROBOT_CONFIG, "trot");
  const neutralPose = createNeutralBodyPose(DEFAULT_ROBOT_CONFIG);
  let currentFeet = computeNominalWorldFeet(DEFAULT_ROBOT_CONFIG);
  if (startOffsetX !== 0) {
    for (const id of LEG_IDS) {
      currentFeet[id] = {
        ...currentFeet[id],
        x: currentFeet[id].x + startOffsetX,
      };
    }
  }
  let currentPose: BodyPose = {
    position: {
      x: neutralPose.position.x + startOffsetX,
      y: neutralPose.position.y,
      z: envelope.walkHeight,
    },
    orientation: { ...neutralPose.orientation },
  };

  let pairIndex = selectInitialTrotPairIndex(
    DEFAULT_ROBOT_CONFIG,
    currentFeet,
    currentPose
  );

  const segments: KeyframeSegment[] = [];
  let elapsed = 0;

  while (elapsed < MAX_TIMELINE_SECONDS) {
    const step = planTrotLiftStep(
      DEFAULT_ROBOT_CONFIG,
      currentPose,
      currentFeet,
      pairIndex,
      command,
      envelope
    );
    if (!step) break;

    const twoGrounded = createGroundedFeetExcept(step.pair);
    segments.push(
      {
        phase: "lift",
        duration: TROT_LIFT_DURATION_SEC,
        groundedFeet: twoGrounded,
        fromPose: currentPose,
        toPose: step.body,
        fromFeet: cloneWorldFeet(currentFeet),
        toFeet: cloneWorldFeet(step.plan.liftedStartFeet),
      },
      {
        phase: "swing",
        duration: TROT_SWING_DURATION_SEC,
        groundedFeet: twoGrounded,
        fromPose: step.body,
        toPose: step.plan.swingBodyPose,
        fromFeet: cloneWorldFeet(step.plan.liftedStartFeet),
        toFeet: cloneWorldFeet(step.plan.liftedTargetFeet),
      },
      {
        phase: "place",
        duration: TROT_PLACE_DURATION_SEC,
        groundedFeet: twoGrounded,
        fromPose: step.plan.swingBodyPose,
        toPose: step.plan.swingBodyPose,
        fromFeet: cloneWorldFeet(step.plan.liftedTargetFeet),
        toFeet: cloneWorldFeet(step.plan.landingFeet),
      }
    );

    currentPose = step.plan.swingBodyPose;
    currentFeet = cloneWorldFeet(step.plan.landingFeet);
    pairIndex = (step.pairIndex + 1) % TROT_DIAGONAL_PAIRS.length;
    elapsed +=
      TROT_LIFT_DURATION_SEC +
      TROT_SWING_DURATION_SEC +
      TROT_PLACE_DURATION_SEC;
  }

  return segments;
}

const timelineCache = new Map<
  GaitSimulationPreset,
  readonly KeyframeSegment[]
>();

function getTimeline(preset: GaitSimulationPreset): readonly KeyframeSegment[] {
  const cached = timelineCache.get(preset);
  if (cached) return cached;

  const { gaitType, command, startOffsetX } = PRESET_CONFIGS[preset];
  const built =
    gaitType === "crawl"
      ? buildCrawlTimeline(command)
      : buildTrotTimeline(command, startOffsetX);
  timelineCache.set(preset, built);
  return built;
}

/**
 * Samples a deterministic gait simulation driven by the app's real crawl/trot
 * foothold planners so the robot genuinely translates and turns across the
 * world ground grid instead of stepping in place.
 */
export function sampleGaitSimulation(
  preset: GaitSimulationPreset,
  timeSeconds: number
): GaitSimulationSample {
  const segments = getTimeline(preset);
  if (segments.length === 0) {
    const neutralPose = createNeutralBodyPose(DEFAULT_ROBOT_CONFIG);
    const nominalFeet = computeNominalWorldFeet(DEFAULT_ROBOT_CONFIG);
    return {
      solution: solveRobotBodyPose(
        DEFAULT_ROBOT_CONFIG,
        neutralPose,
        nominalFeet
      ),
      groundedFeet: { ...ALL_GROUNDED_FEET },
    };
  }

  const startTimeSeconds = PRESET_CONFIGS[preset].startTimeSeconds ?? 0;
  const targetTime = Math.max(0, timeSeconds) + startTimeSeconds;
  let elapsed = 0;
  let activeSeg = segments[segments.length - 1]!;
  let localT = 1;

  for (const seg of segments) {
    if (targetTime <= elapsed + seg.duration) {
      activeSeg = seg;
      localT = seg.duration > 0 ? (targetTime - elapsed) / seg.duration : 1;
      break;
    }
    elapsed += seg.duration;
  }

  const eased = smoothstep(localT);
  const bodyPose = lerpBodyPose(activeSeg.fromPose, activeSeg.toPose, eased);
  const worldFeet = lerpWorldFeet(activeSeg.fromFeet, activeSeg.toFeet, eased);
  const solution = solveRobotBodyPose(
    DEFAULT_ROBOT_CONFIG,
    bodyPose,
    worldFeet
  );

  const groundedFeet =
    activeSeg.phase === "place" && localT >= 0.85
      ? { ...ALL_GROUNDED_FEET }
      : activeSeg.groundedFeet;

  return {
    solution,
    groundedFeet,
  };
}
