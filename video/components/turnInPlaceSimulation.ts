import { DEFAULT_ROBOT_CONFIG } from "@/assembly";
import {
  ALL_GROUNDED_FEET,
  LEG_IDS,
  TROT_DIAGONAL_PAIRS,
  cloneWorldFeet,
  computeNominalWorldFeet,
  computeWalkEnvelope,
  createGroundedFeetExcept,
  createNeutralBodyPose,
  planTrotLiftStep,
  solveRobotBodyPose,
  type BodyPose,
  type GaitCommand,
  type LegId,
  type RobotPoseSolution,
  type Vec3,
} from "@/robot";

export type TurnInPlacePhase = "hold" | "crouch" | "lift" | "swing" | "place";

interface KeyframeSegment {
  readonly phase: TurnInPlacePhase;
  readonly duration: number;
  readonly groundedFeet: Record<LegId, boolean>;
  readonly fromPose: BodyPose;
  readonly toPose: BodyPose;
  readonly fromFeet: Record<LegId, Vec3>;
  readonly toFeet: Record<LegId, Vec3>;
}

export interface TurnInPlaceSample {
  readonly solution: RobotPoseSolution;
  readonly groundedFeet: Record<LegId, boolean>;
  readonly phase: TurnInPlacePhase;
}

const TROT_ENVELOPE = computeWalkEnvelope(DEFAULT_ROBOT_CONFIG, "trot");
const TURN_COMMAND: GaitCommand = { vx: 0, vy: 0, yawRate: 1 };

const HOLD_DURATION_SEC = 2.0;
const CROUCH_DURATION_SEC = 0.4;
const LIFT_DURATION_SEC = 0.14;
const SWING_DURATION_SEC = 0.36;
const PLACE_DURATION_SEC = 0.14;
const MAX_TIMELINE_SECONDS = 26;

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

function buildTurnInPlaceTimeline(): readonly KeyframeSegment[] {
  const neutralPose = createNeutralBodyPose(DEFAULT_ROBOT_CONFIG);
  const startFeet = computeNominalWorldFeet(DEFAULT_ROBOT_CONFIG);
  const walkPose: BodyPose = {
    position: {
      x: neutralPose.position.x,
      y: neutralPose.position.y,
      z: TROT_ENVELOPE.walkHeight,
    },
    orientation: { ...neutralPose.orientation },
  };

  const segments: KeyframeSegment[] = [
    {
      phase: "hold",
      duration: HOLD_DURATION_SEC,
      groundedFeet: { ...ALL_GROUNDED_FEET },
      fromPose: neutralPose,
      toPose: neutralPose,
      fromFeet: cloneWorldFeet(startFeet),
      toFeet: cloneWorldFeet(startFeet),
    },
    {
      phase: "crouch",
      duration: CROUCH_DURATION_SEC,
      groundedFeet: { ...ALL_GROUNDED_FEET },
      fromPose: neutralPose,
      toPose: walkPose,
      fromFeet: cloneWorldFeet(startFeet),
      toFeet: cloneWorldFeet(startFeet),
    },
  ];

  let elapsed = HOLD_DURATION_SEC + CROUCH_DURATION_SEC;
  let currentPose = walkPose;
  let currentFeet = cloneWorldFeet(startFeet);
  let pairIndex = 0;

  while (elapsed < MAX_TIMELINE_SECONDS) {
    const step = planTrotLiftStep(
      DEFAULT_ROBOT_CONFIG,
      currentPose,
      currentFeet,
      pairIndex,
      TURN_COMMAND,
      TROT_ENVELOPE
    );
    if (!step) break;

    const twoGrounded = createGroundedFeetExcept(step.pair);
    segments.push(
      {
        phase: "lift",
        duration: LIFT_DURATION_SEC,
        groundedFeet: twoGrounded,
        fromPose: currentPose,
        toPose: step.body,
        fromFeet: cloneWorldFeet(currentFeet),
        toFeet: cloneWorldFeet(step.plan.liftedStartFeet),
      },
      {
        phase: "swing",
        duration: SWING_DURATION_SEC,
        groundedFeet: twoGrounded,
        fromPose: step.body,
        toPose: step.plan.swingBodyPose,
        fromFeet: cloneWorldFeet(step.plan.liftedStartFeet),
        toFeet: cloneWorldFeet(step.plan.liftedTargetFeet),
      },
      {
        phase: "place",
        duration: PLACE_DURATION_SEC,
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
    elapsed += LIFT_DURATION_SEC + SWING_DURATION_SEC + PLACE_DURATION_SEC;
  }

  return segments;
}

const TIMELINE = buildTurnInPlaceTimeline();

/**
 * Samples a deterministic turn-in-place trot simulation at `timeSeconds`.
 * Holds still at neutral stance before stepping into a steady yaw pivot so the
 * camera can stay fixed while the robot turns to show all sides.
 */
export function sampleTurnInPlaceSimulation(
  timeSeconds: number
): TurnInPlaceSample {
  const targetTime = Math.max(0, timeSeconds);
  let elapsed = 0;
  let activeSeg = TIMELINE[TIMELINE.length - 1]!;
  let localT = 1;

  for (const seg of TIMELINE) {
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
    phase: activeSeg.phase,
  };
}
