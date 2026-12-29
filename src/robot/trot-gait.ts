import { solveRobotBodyPose } from "./body-pose";
import {
  TROT_DIAGONAL_PAIRS,
  computeWorldFeetForBodyPose,
  estimateStanceCenterPose,
  legDisplacementFromNominal,
  type DiagonalPair,
  type GaitCommand,
  type WalkEnvelope,
} from "./gait-envelope";
import { clamp, degToRad } from "./math";
import {
  LEG_IDS,
  type BodyPose,
  type LegId,
  type RobotConfig,
  type RobotPoseSolution,
  type Vec3,
} from "./types";

export interface TrotPairFootholdPlan {
  readonly swingBodyPose: BodyPose;
  readonly landingFeet: Record<LegId, Vec3>;
  readonly liftedStartFeet: Record<LegId, Vec3>;
  readonly liftedTargetFeet: Record<LegId, Vec3>;
}

/**
 * Plans a full symmetric trot half-cycle for a diagonal leg pair:
 * while the lifted pair swings forward to `+halfStride` ahead of the body,
 * the body glides forward so the grounded stance pair sweeps smoothly from
 * ahead of the body (`+halfStride`) all the way behind it (`-halfStride`).
 */
export function computeTrotPairFootholds(
  config: RobotConfig,
  currentBodyPose: BodyPose,
  worldFeet: Record<LegId, Vec3>,
  pair: DiagonalPair,
  command: GaitCommand,
  envelope: WalkEnvelope
): TrotPairFootholdPlan | null {
  const vx = clamp(command.vx, -1, 1);
  const vy = clamp(command.vy, -1, 1);
  const yawRate = clamp(command.yawRate, -1, 1);

  const yawRad = degToRad(currentBodyPose.orientation.yaw);
  const cosY = Math.cos(yawRad);
  const sinY = Math.sin(yawRad);

  const [legA, legB] = pair;
  const stancePair = LEG_IDS.filter((id) => id !== legA && id !== legB);
  const [stanceA, stanceB] = stancePair as [LegId, LegId];

  // Measure the stance pair's midpoint relative to the body so the body sweeps
  // from whatever stance lead it currently has (0 on first step, +half on steady-state)
  // all the way to -half behind the body.
  const stanceMidX = (worldFeet[stanceA].x + worldFeet[stanceB].x) / 2;
  const stanceMidY = (worldFeet[stanceA].y + worldFeet[stanceB].y) / 2;

  const halfDxLocal = vx * envelope.stepLengthX * 0.75;
  const halfDyLocal = vy * envelope.stepLengthY * 0.75;
  const halfDYawDeg = yawRate * envelope.stepYawDeg * 0.75;

  const liftCandidates = [
    envelope.stepHeight,
    Number((envelope.stepHeight * 0.75).toFixed(2)),
    0.8,
    0.6,
  ];
  const minNextLiftZ = config.leg.tireRadius + 0.6;

  for (const liftHeight of liftCandidates) {
    const liftZ = config.leg.tireRadius + liftHeight;
    const liftedStartFeet: Record<LegId, Vec3> = {
      ...worldFeet,
      [legA]: { x: worldFeet[legA].x, y: worldFeet[legA].y, z: liftZ },
      [legB]: { x: worldFeet[legB].x, y: worldFeet[legB].y, z: liftZ },
    };
    if (
      !solveRobotBodyPose(config, currentBodyPose, liftedStartFeet).feasible
    ) {
      continue;
    }

    for (const frac of [1, 0.85, 0.7, 0.55, 0.4, 0.25, 0]) {
      const leadX = (halfDxLocal * cosY - halfDyLocal * sinY) * frac;
      const leadY = (halfDxLocal * sinY + halfDyLocal * cosY) * frac;
      const leadYaw = halfDYawDeg * frac;

      // Advance body to `+halfStride` past the grounded stance midpoint
      // (so the stance pair ends at `-halfStride` behind the body).
      // When `frac === 0`, stay at `currentBodyPose` to square up staggered feet in place.
      const swingBodyPose: BodyPose =
        frac === 0
          ? currentBodyPose
          : {
              position: {
                x: stanceMidX + leadX,
                y: stanceMidY + leadY,
                z: currentBodyPose.position.z,
              },
              orientation: {
                roll: currentBodyPose.orientation.roll,
                pitch: currentBodyPose.orientation.pitch,
                yaw: currentBodyPose.orientation.yaw + leadYaw,
              },
            };

      // Place the swinging diagonal pair at `+halfStride` ahead of `swingBodyPose`
      const swingYawRad = degToRad(swingBodyPose.orientation.yaw);
      const swingCos = Math.cos(swingYawRad);
      const swingSin = Math.sin(swingYawRad);
      const footLeadPose: BodyPose = {
        position: {
          x:
            swingBodyPose.position.x +
            (halfDxLocal * swingCos - halfDyLocal * swingSin) * frac,
          y:
            swingBodyPose.position.y +
            (halfDxLocal * swingSin + halfDyLocal * swingCos) * frac,
          z: swingBodyPose.position.z,
        },
        orientation: {
          roll: 0,
          pitch: 0,
          yaw: swingBodyPose.orientation.yaw + leadYaw,
        },
      };
      const targetFeet = computeWorldFeetForBodyPose(config, footLeadPose);

      const landingA = targetFeet[legA];
      const landingB = targetFeet[legB];
      const bodyMove = Math.hypot(
        swingBodyPose.position.x - currentBodyPose.position.x,
        swingBodyPose.position.y - currentBodyPose.position.y
      );
      const yawMove = Math.abs(
        swingBodyPose.orientation.yaw - currentBodyPose.orientation.yaw
      );
      const moveA = Math.hypot(
        landingA.x - worldFeet[legA].x,
        landingA.y - worldFeet[legA].y
      );
      const moveB = Math.hypot(
        landingB.x - worldFeet[legB].x,
        landingB.y - worldFeet[legB].y
      );
      if (bodyMove < 0.1 && yawMove < 0.5 && moveA < 0.15 && moveB < 0.15) {
        continue;
      }

      const liftedTargetFeet: Record<LegId, Vec3> = {
        ...worldFeet,
        [legA]: { x: landingA.x, y: landingA.y, z: liftZ },
        [legB]: { x: landingB.x, y: landingB.y, z: liftZ },
      };
      const landingFeet: Record<LegId, Vec3> = {
        ...worldFeet,
        [legA]: landingA,
        [legB]: landingB,
      };
      // Ensure the grounded stance pair remains liftable at the end of this
      // half-cycle so staggered transitions (e.g. crawl -> trot) never drag a
      // trailing leg out of its lift envelope.
      const nextLiftFeet: Record<LegId, Vec3> = {
        ...landingFeet,
        [stanceA]: {
          x: landingFeet[stanceA].x,
          y: landingFeet[stanceA].y,
          z: minNextLiftZ,
        },
        [stanceB]: {
          x: landingFeet[stanceB].x,
          y: landingFeet[stanceB].y,
          z: minNextLiftZ,
        },
      };

      const checkSwing = solveRobotBodyPose(
        config,
        swingBodyPose,
        liftedTargetFeet
      );
      const checkPlace = solveRobotBodyPose(config, swingBodyPose, landingFeet);
      const checkNextLift = solveRobotBodyPose(
        config,
        swingBodyPose,
        nextLiftFeet
      );

      if (
        checkSwing.feasible &&
        checkPlace.feasible &&
        checkNextLift.feasible
      ) {
        return {
          swingBodyPose,
          landingFeet,
          liftedStartFeet,
          liftedTargetFeet,
        };
      }
    }
  }

  return null;
}

export interface PlannedTrotLiftStep {
  readonly pair: DiagonalPair;
  readonly pairIndex: number;
  readonly body: BodyPose;
  readonly plan: TrotPairFootholdPlan;
  readonly solution: RobotPoseSolution;
}

/**
 * Searches candidate diagonal pairs and body-center offsets to find a feasible
 * trot lift pose and matching swing/landing plan.
 */
export function planTrotLiftStep(
  config: RobotConfig,
  rawBody: BodyPose,
  worldFeet: Record<LegId, Vec3>,
  preferredPairIndex: number,
  command: GaitCommand,
  envelope: WalkEnvelope,
  adjustBodyPose: (pose: BodyPose) => BodyPose = (pose) => pose
): PlannedTrotLiftStep | null {
  const stanceCenter = estimateStanceCenterPose(worldFeet, envelope.walkHeight);

  const baseBodyCandidates: BodyPose[] = [
    adjustBodyPose({
      position: {
        x: rawBody.position.x,
        y: rawBody.position.y,
        z: envelope.walkHeight,
      },
      orientation: { roll: 0, pitch: 0, yaw: rawBody.orientation.yaw },
    }),
    adjustBodyPose({
      position: stanceCenter.position,
      orientation: { roll: 0, pitch: 0, yaw: stanceCenter.orientation.yaw },
    }),
  ];

  const altIndex = (preferredPairIndex + 1) % TROT_DIAGONAL_PAIRS.length;
  const pairCandidates = [
    {
      pair: TROT_DIAGONAL_PAIRS[preferredPairIndex]!,
      index: preferredPairIndex,
    },
    { pair: TROT_DIAGONAL_PAIRS[altIndex]!, index: altIndex },
  ];

  for (const candidatePair of pairCandidates) {
    const [legA, legB] = candidatePair.pair;
    const pairMidX = (worldFeet[legA].x + worldFeet[legB].x) / 2;
    const pairMidY = (worldFeet[legA].y + worldFeet[legB].y) / 2;
    const bodyCandidates: BodyPose[] = [
      ...baseBodyCandidates,
      ...[0.35, 0.7].map((t) =>
        adjustBodyPose({
          position: {
            x:
              stanceCenter.position.x +
              (pairMidX - stanceCenter.position.x) * t,
            y:
              stanceCenter.position.y +
              (pairMidY - stanceCenter.position.y) * t,
            z: envelope.walkHeight,
          },
          orientation: { roll: 0, pitch: 0, yaw: stanceCenter.orientation.yaw },
        })
      ),
    ];

    for (const candidateBody of bodyCandidates) {
      const plan = computeTrotPairFootholds(
        config,
        candidateBody,
        worldFeet,
        candidatePair.pair,
        command,
        envelope
      );
      if (!plan) continue;
      const solution = solveRobotBodyPose(
        config,
        candidateBody,
        plan.liftedStartFeet
      );
      if (!solution.feasible) continue;
      return {
        pair: candidatePair.pair,
        pairIndex: candidatePair.index,
        body: candidateBody,
        plan,
        solution,
      };
    }
  }

  return null;
}

/**
 * Picks the diagonal pair in `TROT_DIAGONAL_PAIRS` that is currently farthest
 * from its nominal stance positions so Trot lifts the most-stretched pair first.
 */
export function selectInitialTrotPairIndex(
  config: RobotConfig,
  worldFeet: Record<LegId, Vec3>,
  bodyPose: BodyPose
): number {
  const nominal = computeWorldFeetForBodyPose(config, bodyPose);
  let bestIndex = 0;
  let bestScore = -1;
  for (let i = 0; i < TROT_DIAGONAL_PAIRS.length; i++) {
    const [legA, legB] = TROT_DIAGONAL_PAIRS[i]!;
    const score =
      legDisplacementFromNominal(worldFeet[legA], nominal[legA]) +
      legDisplacementFromNominal(worldFeet[legB], nominal[legB]);
    if (score > bestScore + 1e-4) {
      bestScore = score;
      bestIndex = i;
    }
  }
  return bestIndex;
}
