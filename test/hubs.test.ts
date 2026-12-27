import { describe, expect, it } from "vitest";

import { DEFAULT_ROBOT_CONFIG } from "@/assembly";
import {
  DualHubController,
  maxMotorAngleErrorDeg,
  planCoordinatedMotorMoves,
} from "@/hubs";
import {
  BODY_POSE_PRESETS,
  LEG_IDS,
  computeNominalWorldFeet,
  createNeutralBodyPose,
  resolveBodyPosePreset,
  solveRobotBodyPose,
  type LegId,
  type LegMotorAngles,
  type RobotPoseSolution,
} from "@/robot";

function extractMotors(
  solution: RobotPoseSolution
): Record<LegId, LegMotorAngles> {
  const motors = {} as Record<LegId, LegMotorAngles>;
  for (const id of LEG_IDS) {
    motors[id] = solution.legs[id].motors;
  }
  return motors;
}

describe("coordinated motor motion planner", () => {
  it("scales motor speeds proportionally so all moving actuators finish together", () => {
    const current: Record<LegId, LegMotorAngles> = {
      FL: { hipDeg: 0, rearSliderDeg: 0, frontSliderDeg: 0 },
      FR: { hipDeg: 0, rearSliderDeg: 0, frontSliderDeg: 0 },
      RL: { hipDeg: 0, rearSliderDeg: 0, frontSliderDeg: 0 },
      RR: { hipDeg: 0, rearSliderDeg: 0, frontSliderDeg: 0 },
    };
    const target: Record<LegId, LegMotorAngles> = {
      FL: { hipDeg: 180, rearSliderDeg: 540, frontSliderDeg: -270 },
      FR: { hipDeg: 0, rearSliderDeg: 0, frontSliderDeg: 0 },
      RL: { hipDeg: 0, rearSliderDeg: 0, frontSliderDeg: 0 },
      RR: { hipDeg: 0, rearSliderDeg: 0, frontSliderDeg: 0 },
    };

    const plan = planCoordinatedMotorMoves(current, target, {
      maxSpeedDegPerSec: 540,
      minDurationSec: 0.25,
    });

    expect(plan.durationSec).toBeCloseTo(1.0, 5);
    expect(plan.moves).toHaveLength(3);

    const byRole = new Map(plan.moves.map((m) => [m.mapping.role, m]));
    expect(byRole.get("rearSlider")?.speedDegPerSec).toBe(540);
    expect(byRole.get("frontSlider")?.speedDegPerSec).toBe(270);
    expect(byRole.get("hip")?.speedDegPerSec).toBe(180);
  });

  it("respects per-motor hardware speed limits so the bottleneck motor runs at full limit", () => {
    const current: Record<LegId, LegMotorAngles> = {
      FL: { hipDeg: 0, rearSliderDeg: 0, frontSliderDeg: 0 },
      FR: { hipDeg: 0, rearSliderDeg: 0, frontSliderDeg: 0 },
      RL: { hipDeg: 0, rearSliderDeg: 0, frontSliderDeg: 0 },
      RR: { hipDeg: 0, rearSliderDeg: 0, frontSliderDeg: 0 },
    };
    const target: Record<LegId, LegMotorAngles> = {
      FL: { hipDeg: 400, rearSliderDeg: 500, frontSliderDeg: 0 },
      FR: { hipDeg: 0, rearSliderDeg: 0, frontSliderDeg: 0 },
      RL: { hipDeg: 0, rearSliderDeg: 0, frontSliderDeg: 0 },
      RR: { hipDeg: 0, rearSliderDeg: 0, frontSliderDeg: 0 },
    };

    // Hip motor has a lower speed limit (400 deg/s) than slider motor (1000 deg/s),
    // so hip is the 1.0 s bottleneck and rearSlider slows to 500 deg/s to arrive together.
    const plan = planCoordinatedMotorMoves(current, target, {
      getMaxSpeedDegPerSec: (mapping) => (mapping.role === "hip" ? 400 : 1000),
      minDurationSec: 0.1,
    });

    expect(plan.durationSec).toBeCloseTo(1.0, 5);
    const byRole = new Map(plan.moves.map((m) => [m.mapping.role, m]));
    expect(byRole.get("hip")?.speedDegPerSec).toBe(400);
    expect(byRole.get("rearSlider")?.speedDegPerSec).toBe(500);
  });

  it("returns no moves when all motors are within tolerance", () => {
    const current: Record<LegId, LegMotorAngles> = {
      FL: { hipDeg: 10, rearSliderDeg: -200, frontSliderDeg: 200 },
      FR: { hipDeg: 10, rearSliderDeg: -200, frontSliderDeg: 200 },
      RL: { hipDeg: 10, rearSliderDeg: -200, frontSliderDeg: 200 },
      RR: { hipDeg: 10, rearSliderDeg: -200, frontSliderDeg: 200 },
    };
    const plan = planCoordinatedMotorMoves(current, current);
    expect(plan.moves).toHaveLength(0);
    expect(plan.durationSec).toBe(0);
  });
});

describe("DualHubController with simulated transports", () => {
  it("connects Front and Rear hubs, seeds multi-turn angles, and animates to a pose via telemetry", async () => {
    const config = DEFAULT_ROBOT_CONFIG;
    const nominalFeet = computeNominalWorldFeet(config);
    const neutralMotors = extractMotors(
      solveRobotBodyPose(config, createNeutralBodyPose(config), nominalFeet)
    );

    const controller = new DualHubController(neutralMotors);
    try {
      await controller.connectSimulated(neutralMotors);

      const initialSnap = controller.getSnapshot();
      expect(initialSnap.connected).toBe(true);
      expect(initialSnap.mode).toBe("simulated");
      expect(initialSnap.hubs.front.connectionState).toBe("connected");
      expect(initialSnap.hubs.rear.connectionState).toBe("connected");
      expect(initialSnap.hubs.front.ports).toHaveLength(6);
      expect(initialSnap.hubs.rear.ports).toHaveLength(6);
      expect(
        maxMotorAngleErrorDeg(initialSnap.motorsByLeg, neutralMotors)
      ).toBeLessThanOrEqual(1);

      const rollLeftPreset = BODY_POSE_PRESETS.find(
        (p) => p.id === "roll-left"
      )!;
      const targetMotors = extractMotors(
        solveRobotBodyPose(
          config,
          resolveBodyPosePreset(config, rollLeftPreset),
          nominalFeet
        )
      );

      controller.moveToTargets(targetMotors, {
        maxSpeedDegPerSec: 1200,
        minDurationSec: 0.1,
      });

      // Wait for simulated hub telemetry ticks to drive motors to target
      const deadline = Date.now() + 2500;
      while (Date.now() < deadline) {
        const snap = controller.getSnapshot();
        if (
          !snap.isMoving &&
          maxMotorAngleErrorDeg(snap.motorsByLeg, targetMotors) <= 2
        ) {
          break;
        }
        await new Promise((resolve) => setTimeout(resolve, 40));
      }

      const finalSnap = controller.getSnapshot();
      expect(finalSnap.isMoving).toBe(false);
      expect(
        maxMotorAngleErrorDeg(finalSnap.motorsByLeg, targetMotors)
      ).toBeLessThanOrEqual(2);
    } finally {
      await controller.disconnectAll();
    }
  });
});
