import { describe, expect, it } from "vitest";

import { DEFAULT_ROBOT_CONFIG } from "@/assembly";
import { DualHubController, GaitController } from "@/hubs";
import {
  CRAWL_LEG_SEQUENCE,
  LEG_IDS,
  TROT_DIAGONAL_PAIRS,
  computeImuLevelingOrientation,
  computeNextFootholdWorld,
  computeNominalWorldFeet,
  computeTrotPairFootholds,
  computeWalkEnvelope,
  computeWeightShiftPose,
  createNeutralBodyPose,
  estimateStanceCenterPose,
  solveRobotBodyPose,
  type LegId,
  type LegMotorAngles,
} from "@/robot";

function createNeutralMotors(): Record<LegId, LegMotorAngles> {
  const config = DEFAULT_ROBOT_CONFIG;
  const solution = solveRobotBodyPose(
    config,
    createNeutralBodyPose(config),
    computeNominalWorldFeet(config)
  );
  const motors = {} as Record<LegId, LegMotorAngles>;
  for (const id of LEG_IDS) {
    motors[id] = solution.legs[id].motors;
  }
  return motors;
}

async function waitFor(
  predicate: () => boolean,
  timeoutMs = 8000,
  intervalMs = 20
): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (predicate()) return;
    await new Promise((resolve) => setTimeout(resolve, intervalMs));
  }
  throw new Error("Timed out waiting for condition");
}

describe("crawl gait math and workspace", () => {
  const config = DEFAULT_ROBOT_CONFIG;
  const nominalFeet = computeNominalWorldFeet(config);

  it("derives an optimal walking envelope within the robot standing range", () => {
    const envelope = computeWalkEnvelope(config);
    expect(envelope.walkHeight).toBeGreaterThan(12.2);
    expect(envelope.walkHeight).toBeLessThan(13.3);
    expect(envelope.stepHeight).toBeGreaterThanOrEqual(0.8);
    expect(envelope.stepLengthX).toBeGreaterThanOrEqual(1.4);
  });

  it("finds a minimal feasible weight-shift pose just inside the 3-foot triangle for every leg", () => {
    const envelope = computeWalkEnvelope(config);
    const neutral = estimateStanceCenterPose(nominalFeet, envelope.walkHeight);

    for (const legId of CRAWL_LEG_SEQUENCE) {
      const shift = computeWeightShiftPose(
        config,
        neutral,
        nominalFeet,
        legId,
        envelope.walkHeight,
        envelope.stepHeight
      );
      expect(shift).not.toBeNull();
      expect(shift!.solution.feasible).toBe(true);
      expect(shift!.marginStuds).toBeGreaterThan(0.4);
      // Should stay subtle (well under 2 studs of total body shift)
      const shiftDist = Math.hypot(
        shift!.bodyPose.position.x - neutral.position.x,
        shift!.bodyPose.position.y - neutral.position.y
      );
      expect(shiftDist).toBeLessThan(2.0);
    }
  });

  it("plans feasible footholds for forward, backward, strafe, diagonal, and turning commands", () => {
    const envelope = computeWalkEnvelope(config);
    const neutral = estimateStanceCenterPose(nominalFeet, envelope.walkHeight);
    const shift = computeWeightShiftPose(
      config,
      neutral,
      nominalFeet,
      "RL",
      envelope.walkHeight,
      envelope.stepHeight
    )!;

    const commands = [
      { vx: 1, vy: 0, yawRate: 0 },
      { vx: -1, vy: 0, yawRate: 0 },
      { vx: 0, vy: 1, yawRate: 0 },
      { vx: 0.7, vy: 0.7, yawRate: 0 },
      { vx: 0, vy: 0, yawRate: 1 },
    ];

    for (const cmd of commands) {
      const foothold = computeNextFootholdWorld(
        config,
        shift.bodyPose,
        neutral,
        nominalFeet,
        "RL",
        cmd,
        envelope
      );
      expect(foothold).not.toBeNull();
      expect(foothold!.liftedStartFoot.z).toBeGreaterThanOrEqual(
        config.leg.tireRadius + 0.6
      );
    }
  });

  it("plans feasible diagonal pair footholds for trot gait and computes bounded IMU leveling trim", () => {
    const envelope = computeWalkEnvelope(config);
    const neutral = estimateStanceCenterPose(nominalFeet, envelope.walkHeight);

    for (const pair of TROT_DIAGONAL_PAIRS) {
      const plan = computeTrotPairFootholds(
        config,
        neutral,
        neutral,
        nominalFeet,
        pair,
        { vx: 1, vy: 0, yawRate: 0 },
        envelope
      );
      expect(plan).not.toBeNull();
      expect(plan!.landingFeet[pair[0]].x).toBeGreaterThan(
        nominalFeet[pair[0]].x
      );
      expect(plan!.landingFeet[pair[1]].x).toBeGreaterThan(
        nominalFeet[pair[1]].x
      );
    }

    // Inside deadband -> zero correction
    expect(
      computeImuLevelingOrientation({ pitchDeg: 1.0, rollDeg: -1.2 })
    ).toEqual({
      pitch: 0,
      roll: 0,
    });
    // Outside deadband -> counter-tilt clamped to maxCorrectionDeg
    const trim = computeImuLevelingOrientation({ pitchDeg: 15, rollDeg: -15 });
    expect(trim.pitch).toBe(-6);
    expect(trim.roll).toBe(6);
  });
});

describe("GaitController with simulated hubs", () => {
  it("steps through shift -> lift -> swing -> place in Single Phase mode and advances foothold", async () => {
    const hubController = new DualHubController(createNeutralMotors());
    const gaitController = new GaitController(hubController);

    try {
      await hubController.connectSimulated(createNeutralMotors());
      gaitController.setSpeedScale(1);
      gaitController.setExecutionMode("step");

      const initialRlX = gaitController.getSnapshot().worldFootAnchors.RL.x;

      // Phase 1: shift weight for RL
      gaitController.triggerNextPhase({ vx: 1, vy: 0, yawRate: 0 });
      expect(gaitController.getSnapshot().phase).toBe("shift");
      expect(gaitController.getSnapshot().activeLeg).toBe("RL");
      await waitFor(() => gaitController.getSnapshot().awaitingStep);

      // Phase 2: lift RL
      gaitController.triggerNextPhase();
      expect(gaitController.getSnapshot().phase).toBe("lift");
      expect(gaitController.getSnapshot().groundedFeet.RL).toBe(false);
      await waitFor(() => gaitController.getSnapshot().awaitingStep);

      // Phase 3: swing RL forward
      gaitController.triggerNextPhase();
      expect(gaitController.getSnapshot().phase).toBe("swing");
      await waitFor(() => gaitController.getSnapshot().awaitingStep);

      // Phase 4: place RL on ground
      gaitController.triggerNextPhase();
      expect(gaitController.getSnapshot().phase).toBe("place");
      await waitFor(() => gaitController.getSnapshot().awaitingStep);

      const afterPlace = gaitController.getSnapshot();
      expect(afterPlace.groundedFeet.RL).toBe(true);
      expect(afterPlace.stepCount).toBe(1);
      expect(afterPlace.worldFootAnchors.RL.x).toBeGreaterThan(
        initialRlX + 0.5
      );

      // Graceful stop returns to idle with all feet grounded
      gaitController.requestStop();
      await waitFor(() => !gaitController.getSnapshot().active);
      expect(gaitController.getSnapshot().phase).toBe("idle");
      expect(gaitController.getSnapshot().groundedFeet).toEqual({
        FL: true,
        FR: true,
        RL: true,
        RR: true,
      });
    } finally {
      gaitController.dispose();
      await hubController.disconnectAll();
    }
  });

  it("steps a diagonal pair together in trot gait mode and advances both feet", async () => {
    const hubController = new DualHubController(createNeutralMotors());
    const gaitController = new GaitController(hubController);

    try {
      await hubController.connectSimulated(createNeutralMotors());
      gaitController.setGaitType("trot");
      gaitController.setSpeedScale(1);
      gaitController.setExecutionMode("step");

      const initialFlX = gaitController.getSnapshot().worldFootAnchors.FL.x;
      const initialRrX = gaitController.getSnapshot().worldFootAnchors.RR.x;

      // Lift diagonal pair FL + RR
      gaitController.triggerNextPhase({ vx: 1, vy: 0, yawRate: 0 });
      expect(gaitController.getSnapshot().phase).toBe("lift");
      expect(gaitController.getSnapshot().activeLegs).toEqual(["FL", "RR"]);
      expect(gaitController.getSnapshot().groundedFeet).toEqual({
        FL: false,
        FR: true,
        RL: true,
        RR: false,
      });
      await waitFor(() => gaitController.getSnapshot().awaitingStep);

      // Swing pair forward
      gaitController.triggerNextPhase();
      expect(gaitController.getSnapshot().phase).toBe("swing");
      await waitFor(() => gaitController.getSnapshot().awaitingStep);

      // Place pair on ground
      gaitController.triggerNextPhase();
      expect(gaitController.getSnapshot().phase).toBe("place");
      await waitFor(() => gaitController.getSnapshot().awaitingStep);

      const afterPlace = gaitController.getSnapshot();
      expect(afterPlace.stepCount).toBe(2);
      expect(afterPlace.worldFootAnchors.FL.x).toBeGreaterThan(
        initialFlX + 0.5
      );
      expect(afterPlace.worldFootAnchors.RR.x).toBeGreaterThan(
        initialRrX + 0.5
      );

      gaitController.requestStop();
      await waitFor(() => !gaitController.getSnapshot().active);
      expect(gaitController.getSnapshot().phase).toBe("idle");
    } finally {
      gaitController.dispose();
      await hubController.disconnectAll();
    }
  });

  it("walks multiple continuous crawl steps forward without hitting unreachable faults", async () => {
    const hubController = new DualHubController(createNeutralMotors());
    const gaitController = new GaitController(hubController);

    try {
      await hubController.connectSimulated(createNeutralMotors());
      gaitController.setSpeedScale(1);
      gaitController.setExecutionMode("continuous");

      const initialFlX = gaitController.getSnapshot().worldFootAnchors.FL.x;
      gaitController.start({ vx: 1, vy: 0, yawRate: 0 });
      await waitFor(
        () =>
          gaitController.getSnapshot().stepCount >= 5 ||
          !gaitController.getSnapshot().active,
        10000
      );

      const snap = gaitController.getSnapshot();
      expect(snap.fault).toBeNull();
      expect(snap.stepCount).toBeGreaterThanOrEqual(5);
      expect(snap.worldFootAnchors.FL.x).toBeGreaterThan(initialFlX + 1.5);

      gaitController.requestStop();
      await waitFor(() => !gaitController.getSnapshot().active);
    } finally {
      gaitController.dispose();
      await hubController.disconnectAll();
    }
  }, 15000);
});
