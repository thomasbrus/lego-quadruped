import { describe, expect, it } from "vitest";

import { DEFAULT_ROBOT_CONFIG } from "@/assembly";
import { DualHubController, GaitController } from "@/hubs";
import {
  CRAWL_LEG_SEQUENCE,
  LEG_IDS,
  computeNextFootholdWorld,
  computeNominalWorldFeet,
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

  it("finds a feasible weight-shift pose with positive 3-foot stability margin for every leg", () => {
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
      expect(shift!.marginStuds).toBeGreaterThan(1.5);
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
      expect(foothold!.liftedStartFoot.z).toBeCloseTo(
        config.leg.tireRadius + envelope.stepHeight,
        5
      );
    }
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
});
