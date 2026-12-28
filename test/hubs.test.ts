import { LEGO_DEVICE_TYPE_ID } from "pybricks-direct";
import { describe, expect, it } from "vitest";

import { DEFAULT_ROBOT_CONFIG } from "@/assembly";
import {
  DualHubController,
  checkMotorDeviceMatch,
  getActuatorCalibrationSpec,
  getSimulatedMechanicalLimits,
  maxMotorAngleErrorDeg,
  planCoordinatedMotorMoves,
  resolveDisplayMotorsByLeg,
} from "@/hubs";
import {
  BODY_POSE_PRESETS,
  LEG_IDS,
  computeNominalWorldFeet,
  createNeutralBodyPose,
  motorAnglesToJoints,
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

  it("supports clearing homing, stall-homing sliders to collapsed limits, and zeroing hips", async () => {
    const config = DEFAULT_ROBOT_CONFIG;
    const nominalFeet = computeNominalWorldFeet(config);
    const neutralMotors = extractMotors(
      solveRobotBodyPose(config, createNeutralBodyPose(config), nominalFeet)
    );
    const nonZeroHipMotors: Record<LegId, LegMotorAngles> = {
      FL: { ...neutralMotors.FL, hipDeg: 45 },
      FR: { ...neutralMotors.FR, hipDeg: -45 },
      RL: { ...neutralMotors.RL, hipDeg: 30 },
      RR: { ...neutralMotors.RR, hipDeg: -30 },
    };

    const controller = new DualHubController(nonZeroHipMotors);
    try {
      await controller.connectSimulated(nonZeroHipMotors);

      const initialSnap = controller.getSnapshot();
      expect(initialSnap.allSlidersHomed).toBe(true);
      for (const port of [
        ...initialSnap.hubs.front.ports,
        ...initialSnap.hubs.rear.ports,
      ]) {
        expect(port.deviceMatch).toBe("match");
      }

      // Clearing homing locks Pose Control moves until sliders are homed again
      await controller.clearHoming();
      expect(controller.getSnapshot().allSlidersHomed).toBe(false);
      expect(controller.moveToTargets(neutralMotors).moves).toHaveLength(0);

      // Zeroing hips drives medium motors to 0°
      await controller.zeroHips();
      await new Promise((resolve) => setTimeout(resolve, 100));
      const afterZeroSnap = controller.getSnapshot();
      for (const legId of LEG_IDS) {
        expect(
          Math.abs(afterZeroSnap.motorsByLeg[legId].hipDeg)
        ).toBeLessThanOrEqual(1);
      }

      // Homing sliders drives all 8 large motors outward until stalled, then returns to neutral
      await controller.homeSliders();
      const homedSnap = controller.getSnapshot();
      expect(homedSnap.allSlidersHomed).toBe(true);
      expect(homedSnap.isHoming).toBe(false);

      for (const legId of LEG_IDS) {
        expect(
          Math.abs(
            homedSnap.motorsByLeg[legId].rearSliderDeg -
              Math.round(neutralMotors[legId].rearSliderDeg)
          )
        ).toBeLessThanOrEqual(2);
        expect(
          Math.abs(
            homedSnap.motorsByLeg[legId].frontSliderDeg -
              Math.round(neutralMotors[legId].frontSliderDeg)
          )
        ).toBeLessThanOrEqual(2);
      }
    } finally {
      await controller.disconnectAll();
    }
  });
});

describe("calibration helpers", () => {
  it("derives ±150° hip motor limits and outward directions for hips and sliders", () => {
    const config = DEFAULT_ROBOT_CONFIG;
    const flHip = getActuatorCalibrationSpec(config, "FL", "hip");
    expect(flHip.minAngleDeg).toBe(-150);
    expect(flHip.maxAngleDeg).toBe(150);
    expect(flHip.collapseStopAngleDeg).toBeNull();
    expect(flHip.outwardDirection).toBe(1);

    const frHip = getActuatorCalibrationSpec(config, "FR", "hip");
    expect(frHip.outwardDirection).toBe(1);

    const flRear = getActuatorCalibrationSpec(config, "FL", "rearSlider");
    const flFront = getActuatorCalibrationSpec(config, "FL", "frontSlider");
    expect(flRear.collapseDirection).toBe(-1);
    expect(flRear.outwardDirection).toBe(-1);
    expect(flRear.collapseStopAngleDeg).toBe(flRear.minAngleDeg);
    expect(flFront.collapseDirection).toBe(-1);
    expect(flFront.outwardDirection).toBe(-1);
    expect(flFront.collapseStopAngleDeg).toBe(flFront.minAngleDeg);

    // Non-zero hip roll shifts slider rail-stop motor angles by ∓hipRollDeg
    const flRearRolled = getActuatorCalibrationSpec(
      config,
      "FL",
      "rearSlider",
      30
    );
    const flFrontRolled = getActuatorCalibrationSpec(
      config,
      "FL",
      "frontSlider",
      30
    );
    expect(flRearRolled.minAngleDeg).toBe(flRear.minAngleDeg - 30);
    expect(flRearRolled.maxAngleDeg).toBe(flRear.maxAngleDeg - 30);
    expect(flRearRolled.collapseStopAngleDeg).toBe(flRearRolled.minAngleDeg);
    expect(flFrontRolled.minAngleDeg).toBe(flFront.minAngleDeg + 30);
    expect(flFrontRolled.maxAngleDeg).toBe(flFront.maxAngleDeg + 30);
    expect(flFrontRolled.collapseStopAngleDeg).toBe(flFrontRolled.minAngleDeg);

    // Simulated mechanical limits cover the full hip-coupled motor envelope
    const rearSimLimits = getSimulatedMechanicalLimits(
      config,
      "FL",
      "rearSlider"
    );
    expect(rearSimLimits.minAngle).toBe(flRear.minAngleDeg - 30);
    expect(rearSimLimits.maxAngle).toBe(flRear.maxAngleDeg + 30);
  });

  it("detects expected, mismatched, and missing motor devices", () => {
    expect(
      checkMotorDeviceMatch(
        "medium",
        true,
        true,
        LEGO_DEVICE_TYPE_ID.SPIKE_M_MOTOR
      )
    ).toBe("match");
    expect(
      checkMotorDeviceMatch(
        "medium",
        true,
        true,
        LEGO_DEVICE_TYPE_ID.TECHNIC_L_MOTOR
      )
    ).toBe("mismatch");
    expect(checkMotorDeviceMatch("large", true, false, undefined)).toBe(
      "missing"
    );
    expect(checkMotorDeviceMatch("large", false, false, undefined)).toBe(
      "unknown"
    );
  });

  it("falls back unhomed sliders to neutral while preserving live hip roll", () => {
    const config = DEFAULT_ROBOT_CONFIG;
    const nominalFeet = computeNominalWorldFeet(config);
    const neutralSolution = solveRobotBodyPose(
      config,
      createNeutralBodyPose(config),
      nominalFeet
    );
    const controller = new DualHubController(extractMotors(neutralSolution));
    const snapshot = controller.getSnapshot();

    // Simulate raw unhomed single-turn slider angles near 0° alongside a live tilted hip
    const rawMotors: Record<LegId, LegMotorAngles> = {
      FL: { hipDeg: 50, rearSliderDeg: 10, frontSliderDeg: -15 },
      FR: { hipDeg: -50, rearSliderDeg: 0, frontSliderDeg: 0 },
      RL: { hipDeg: 0, rearSliderDeg: 25, frontSliderDeg: -20 },
      RR: { hipDeg: 0, rearSliderDeg: -5, frontSliderDeg: 5 },
    };

    const display = resolveDisplayMotorsByLeg(config, snapshot, rawMotors);

    for (const legId of LEG_IDS) {
      expect(display[legId].hipDeg).toBe(rawMotors[legId].hipDeg);
      const displayJoints = motorAnglesToJoints(
        display[legId],
        config.drive,
        config.mounts[legId]
      );
      const neutralJoints = neutralSolution.legs[legId].joints;
      expect(displayJoints.rearSlider).toBeCloseTo(neutralJoints.rearSlider, 4);
      expect(displayJoints.frontSlider).toBeCloseTo(
        neutralJoints.frontSlider,
        4
      );
    }

    controller.dispose();
  });
});
