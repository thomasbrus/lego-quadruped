import { DEFAULT_ROBOT_CONFIG } from "@/assembly";
import {
  ALL_GROUNDED_FEET,
  LEG_IDS,
  STANCE_SQUARE_TOLERANCE_STUDS,
  analyzeStanceSquareness,
  cloneWorldFeet,
  computeNominalWorldFeet,
  computeWalkEnvelope,
  computeWeightShiftPose,
  createGroundedFeetExcept,
  planRecoveryFootStep,
  selectNextRecoveryLeg,
  solveRobotBodyPose,
  type BodyPose,
  type LegId,
  type RobotPoseSolution,
  type Vec3,
} from "@/robot";

export type SquareUpPhase =
  "hold-start" | "shift" | "lift" | "swing" | "place" | "recenter" | "settled";

interface KeyframeSegment {
  readonly phase: SquareUpPhase;
  readonly duration: number;
  readonly activeLeg: LegId | null;
  readonly groundedFeet: Record<LegId, boolean>;
  readonly fromPose: BodyPose;
  readonly toPose: BodyPose;
  readonly fromFeet: Record<LegId, Vec3>;
  readonly toFeet: Record<LegId, Vec3>;
}

export interface SquareUpSample {
  readonly solution: RobotPoseSolution;
  readonly groundedFeet: Record<LegId, boolean>;
  readonly activeLeg: LegId | null;
  readonly phase: SquareUpPhase;
}

const CRAWL_ENVELOPE = computeWalkEnvelope(DEFAULT_ROBOT_CONFIG, "crawl");

/**
 * Arbitrary staggered starting stance (all four feet displaced from their
 * nominal standing rectangle) used for the fallback 3D twin simulation before
 * recorded hardware telemetry JSON is attached.
 */
function createStaggeredStartFeet(): Record<LegId, Vec3> {
  const nominal = computeNominalWorldFeet(DEFAULT_ROBOT_CONFIG);
  return {
    FL: { x: nominal.FL.x + 0.95, y: nominal.FL.y + 0.4, z: nominal.FL.z },
    FR: { x: nominal.FR.x - 0.85, y: nominal.FR.y - 0.35, z: nominal.FR.z },
    RL: { x: nominal.RL.x - 0.9, y: nominal.RL.y + 0.35, z: nominal.RL.z },
    RR: { x: nominal.RR.x + 0.8, y: nominal.RR.y - 0.4, z: nominal.RR.z },
  };
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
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
      yaw: lerp(a.orientation.yaw, b.orientation.yaw, t),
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

function buildSquareUpTimeline(): {
  readonly segments: readonly KeyframeSegment[];
  readonly totalDuration: number;
  readonly settledProgress: number;
} {
  const startFeet = createStaggeredStartFeet();
  const initialAnalysis = analyzeStanceSquareness(
    DEFAULT_ROBOT_CONFIG,
    startFeet
  );
  const targetCenter = initialAnalysis.centerPose;
  const targetFeet = initialAnalysis.nominalFeet;

  let currentFeet = cloneWorldFeet(startFeet);
  let currentPose: BodyPose = {
    position: {
      x: targetCenter.position.x + 0.2,
      y: targetCenter.position.y - 0.2,
      z: CRAWL_ENVELOPE.walkHeight,
    },
    orientation: {
      roll: 0,
      pitch: 0,
      yaw: 0,
    },
  };

  const segments: KeyframeSegment[] = [
    {
      phase: "hold-start",
      duration: 0.75,
      activeLeg: null,
      groundedFeet: { ...ALL_GROUNDED_FEET },
      fromPose: currentPose,
      toPose: currentPose,
      fromFeet: cloneWorldFeet(currentFeet),
      toFeet: cloneWorldFeet(currentFeet),
    },
  ];

  const unreachable = new Set<LegId>();
  const maxSteps = 8;

  for (let step = 0; step < maxSteps; step++) {
    const nextLeg = selectNextRecoveryLeg(
      currentFeet,
      targetFeet,
      STANCE_SQUARE_TOLERANCE_STUDS,
      unreachable
    );
    if (!nextLeg) break;

    const shift = computeWeightShiftPose(
      DEFAULT_ROBOT_CONFIG,
      currentPose,
      currentFeet,
      nextLeg,
      CRAWL_ENVELOPE.walkHeight,
      CRAWL_ENVELOPE.stepHeight
    );
    if (!shift) {
      unreachable.add(nextLeg);
      continue;
    }

    const foothold = planRecoveryFootStep(
      DEFAULT_ROBOT_CONFIG,
      shift.bodyPose,
      currentFeet,
      nextLeg,
      targetFeet[nextLeg],
      CRAWL_ENVELOPE
    );
    if (!foothold) {
      unreachable.add(nextLeg);
      continue;
    }

    const threeGrounded = createGroundedFeetExcept([nextLeg]);
    const liftedStartFeet: Record<LegId, Vec3> = {
      ...cloneWorldFeet(currentFeet),
      [nextLeg]: foothold.liftedStartFoot,
    };
    const liftedTargetFeet: Record<LegId, Vec3> = {
      ...cloneWorldFeet(currentFeet),
      [nextLeg]: foothold.liftedTargetFoot,
    };
    const landedFeet: Record<LegId, Vec3> = {
      ...cloneWorldFeet(currentFeet),
      [nextLeg]: foothold.landingFoot,
    };

    segments.push(
      {
        phase: "shift",
        duration: 0.45,
        activeLeg: nextLeg,
        groundedFeet: { ...ALL_GROUNDED_FEET },
        fromPose: currentPose,
        toPose: shift.bodyPose,
        fromFeet: cloneWorldFeet(currentFeet),
        toFeet: cloneWorldFeet(currentFeet),
      },
      {
        phase: "lift",
        duration: 0.25,
        activeLeg: nextLeg,
        groundedFeet: threeGrounded,
        fromPose: shift.bodyPose,
        toPose: shift.bodyPose,
        fromFeet: cloneWorldFeet(currentFeet),
        toFeet: liftedStartFeet,
      },
      {
        phase: "swing",
        duration: 0.4,
        activeLeg: nextLeg,
        groundedFeet: threeGrounded,
        fromPose: shift.bodyPose,
        toPose: shift.bodyPose,
        fromFeet: liftedStartFeet,
        toFeet: liftedTargetFeet,
      },
      {
        phase: "place",
        duration: 0.25,
        activeLeg: nextLeg,
        groundedFeet: threeGrounded,
        fromPose: shift.bodyPose,
        toPose: shift.bodyPose,
        fromFeet: liftedTargetFeet,
        toFeet: landedFeet,
      }
    );

    currentPose = shift.bodyPose;
    currentFeet = landedFeet;
  }

  segments.push({
    phase: "recenter",
    duration: 0.7,
    activeLeg: null,
    groundedFeet: { ...ALL_GROUNDED_FEET },
    fromPose: currentPose,
    toPose: targetCenter,
    fromFeet: cloneWorldFeet(currentFeet),
    toFeet: cloneWorldFeet(currentFeet),
  });

  const beforeSettledDuration = segments.reduce(
    (sum, seg) => sum + seg.duration,
    0
  );

  segments.push({
    phase: "settled",
    duration: 1.15,
    activeLeg: null,
    groundedFeet: { ...ALL_GROUNDED_FEET },
    fromPose: targetCenter,
    toPose: targetCenter,
    fromFeet: cloneWorldFeet(currentFeet),
    toFeet: cloneWorldFeet(currentFeet),
  });

  const totalDuration = segments.reduce((sum, seg) => sum + seg.duration, 0);

  return {
    segments,
    totalDuration,
    settledProgress: beforeSettledDuration / totalDuration,
  };
}

const TIMELINE = buildSquareUpTimeline();

export const SQUARE_UP_SETTLED_PROGRESS = TIMELINE.settledProgress;

/**
 * Samples the synthetic square-up recovery simulation at normalized progress
 * `t` in `[0, 1]`, returning a live solved `RobotPoseSolution` and grounded
 * foot mask suitable for `DigitalTwinView`.
 */
export function sampleSquareUpSimulation(progress: number): SquareUpSample {
  const clamped = Math.max(0, Math.min(1, progress));
  const targetTime = clamped * TIMELINE.totalDuration;

  let elapsed = 0;
  let activeSeg = TIMELINE.segments[TIMELINE.segments.length - 1]!;
  let localT = 1;

  for (const seg of TIMELINE.segments) {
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
    activeLeg: activeSeg.activeLeg,
    phase: activeSeg.phase,
  };
}
