import { LEGO_DEVICE_TYPE_ID } from "pybricks-direct";
import { describe, expect, it } from "vitest";

import { DEFAULT_ROBOT_CONFIG } from "@/assembly";
import {
  DEFAULT_ACTUATOR_MAPPINGS,
  DualHubController,
  checkMotorDeviceMatch,
  clampMotorsToSoftLimits,
  getActuatorCalibrationSpec,
  getSimulatedMechanicalLimits,
  maxMotorAngleErrorDeg,
  planCoordinatedMotorMoves,
  resolveActuatorMaxSpeedDegPerSec,
  resolveDisplayMotorsByLeg,
  shouldRouteViaNeutral,
} from "@/hubs";
import { buildDualHubSnapshot } from "@/hubs/hub-snapshot";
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

  it("resolves per-drive max motor speed caps alongside hardware limits", () => {
    const drive = {
      hip: { gears: [[12, 60]] as const, maxMotorSpeedDegPerSec: 350 },
      wormSlider: { gears: [] as const, leadStudsPerRev: 4 },
    };

    expect(resolveActuatorMaxSpeedDegPerSec(drive, "hip", 1000)).toBe(350);
    expect(resolveActuatorMaxSpeedDegPerSec(drive, "hip", 200)).toBe(200);
    expect(resolveActuatorMaxSpeedDegPerSec(drive, "hip")).toBe(350);
    expect(resolveActuatorMaxSpeedDegPerSec(drive, "rearSlider", 1000)).toBe(
      1000
    );
    expect(resolveActuatorMaxSpeedDegPerSec(drive, "frontSlider")).toBe(
      undefined
    );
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

  it("routes via neutral only when a direct transition would lift or scrub feet beyond thresholds", () => {
    const config = DEFAULT_ROBOT_CONFIG;
    const nominalFeet = computeNominalWorldFeet(config);
    const motorsForPreset = (id: (typeof BODY_POSE_PRESETS)[number]["id"]) =>
      extractMotors(
        solveRobotBodyPose(
          config,
          resolveBodyPosePreset(
            config,
            BODY_POSE_PRESETS.find((p) => p.id === id)!
          ),
          nominalFeet
        )
      );

    // Simple vertical / lateral / low-slip transitions stay direct and smooth
    expect(
      shouldRouteViaNeutral(
        config,
        motorsForPreset("down"),
        motorsForPreset("up"),
        nominalFeet
      )
    ).toBe(false);
    expect(
      shouldRouteViaNeutral(
        config,
        motorsForPreset("sway-left"),
        motorsForPreset("sway-right"),
        nominalFeet
      )
    ).toBe(false);
    expect(
      shouldRouteViaNeutral(
        config,
        motorsForPreset("sway-left"),
        motorsForPreset("lean-forward"),
        nominalFeet
      )
    ).toBe(false);

    // Roll-to-pitch diagonal rocking (4.5 mm lift) routes via neutral
    expect(
      shouldRouteViaNeutral(
        config,
        motorsForPreset("lean-right"),
        motorsForPreset("lean-forward"),
        nominalFeet
      )
    ).toBe(true);

    // Opposing yaw scrub (2.1 mm per foot / 4.2 mm pairwise) routes via neutral
    expect(
      shouldRouteViaNeutral(
        config,
        motorsForPreset("turn-left"),
        motorsForPreset("turn-right"),
        nominalFeet
      )
    ).toBe(true);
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
      await controller.connectSimulation(neutralMotors);

      const initialSnap = controller.getSnapshot();
      expect(initialSnap.connected).toBe(true);
      expect(initialSnap.mode).toBe("simulation");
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

  it("caps hip motor speed via drive config on lateral sway while keeping sliders at full limit", async () => {
    const config = DEFAULT_ROBOT_CONFIG;
    const nominalFeet = computeNominalWorldFeet(config);
    const motorsForPreset = (id: (typeof BODY_POSE_PRESETS)[number]["id"]) =>
      extractMotors(
        solveRobotBodyPose(
          config,
          resolveBodyPosePreset(
            config,
            BODY_POSE_PRESETS.find((p) => p.id === id)!
          ),
          nominalFeet
        )
      );

    const swayLeft = motorsForPreset("sway-left");
    const swayRight = motorsForPreset("sway-right");
    const hipCap = config.drive.hip.maxMotorSpeedDegPerSec!;
    expect(hipCap).toBeGreaterThan(0);

    const controller = new DualHubController(swayLeft, undefined, config);
    try {
      await controller.connectSimulation(swayLeft);

      const swayPlan = controller.moveToTargets(swayRight);
      const hipMoves = swayPlan.moves.filter((m) => m.mapping.role === "hip");
      expect(hipMoves.length).toBe(4);
      for (const move of hipMoves) {
        expect(move.maxSpeedDegPerSec).toBe(hipCap);
        expect(move.speedDegPerSec).toBe(hipCap);
      }

      const upPlan = controller.moveToTargets(motorsForPreset("up"));
      const sliderMoves = upPlan.moves.filter((m) => m.mapping.role !== "hip");
      expect(sliderMoves.length).toBeGreaterThan(0);
      expect(
        Math.max(...sliderMoves.map((m) => m.maxSpeedDegPerSec))
      ).toBeGreaterThan(hipCap);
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
      await controller.connectSimulation(nonZeroHipMotors);

      const initialSnap = controller.getSnapshot();
      expect(initialSnap.allSlidersHomed).toBe(true);
      for (const port of [
        ...initialSnap.hubs.front.ports,
        ...initialSnap.hubs.rear.ports,
      ]) {
        expect(port.deviceMatch).toBe("match");
      }

      // Forgetting homing locks Pose Control moves until sliders are homed again
      await controller.forgetHoming();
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

  it("zeros and resets IMU tare offsets per hub", async () => {
    const config = DEFAULT_ROBOT_CONFIG;
    const nominalFeet = computeNominalWorldFeet(config);
    const neutralMotors = extractMotors(
      solveRobotBodyPose(config, createNeutralBodyPose(config), nominalFeet)
    );

    const controller = new DualHubController(neutralMotors);
    try {
      expect(await controller.zeroImu(0)).toEqual({
        ok: false,
        reason: "no-imu",
      });

      await controller.connectSimulation(neutralMotors);

      // Wait until simulated telemetry delivers non-null IMU snapshots
      const deadline = Date.now() + 2000;
      while (Date.now() < deadline) {
        const snap = controller.getSnapshot();
        if (snap.hubs.front.rawImu && snap.hubs.rear.rawImu) break;
        await new Promise((resolve) => setTimeout(resolve, 40));
      }

      const beforeSnap = controller.getSnapshot();
      expect(beforeSnap.allImusZeroed).toBe(false);
      expect(beforeSnap.anyImuZeroed).toBe(false);
      expect(beforeSnap.hubs.front.rawImu).not.toBeNull();
      expect(beforeSnap.hubs.rear.rawImu).not.toBeNull();

      expect(await controller.zeroImu(0)).toEqual({ ok: true });

      const afterZeroSnap = controller.getSnapshot();
      expect(afterZeroSnap.isZeroingImu).toBe(false);
      expect(afterZeroSnap.allImusZeroed).toBe(true);
      expect(afterZeroSnap.anyImuZeroed).toBe(true);
      expect(afterZeroSnap.hubs.front.imuTare).toEqual({
        pitchDeg: afterZeroSnap.hubs.front.rawImu!.pitch,
        rollDeg: afterZeroSnap.hubs.front.rawImu!.roll,
      });
      expect(afterZeroSnap.hubs.front.imu?.pitch).toBe(0);
      expect(afterZeroSnap.hubs.front.imu?.roll).toBe(0);
      expect(afterZeroSnap.hubs.rear.imu?.pitch).toBe(0);
      expect(afterZeroSnap.hubs.rear.imu?.roll).toBe(0);

      controller.clearImuZero();

      const afterClearSnap = controller.getSnapshot();
      expect(afterClearSnap.allImusZeroed).toBe(false);
      expect(afterClearSnap.anyImuZeroed).toBe(false);
      expect(afterClearSnap.hubs.front.imuTare).toBeNull();
      expect(afterClearSnap.hubs.front.imu).toEqual(
        afterClearSnap.hubs.front.rawImu
      );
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

  it("clamps out-of-range targets and colliding sliders to soft limits in moveToTargets", async () => {
    const config = DEFAULT_ROBOT_CONFIG;
    const nominalFeet = computeNominalWorldFeet(config);
    const neutralMotors = extractMotors(
      solveRobotBodyPose(config, createNeutralBodyPose(config), nominalFeet)
    );

    // Valid neutral targets pass through untouched
    expect(clampMotorsToSoftLimits(config, neutralMotors)).toEqual(
      neutralMotors
    );

    const controller = new DualHubController(neutralMotors);
    try {
      await controller.connectSimulation(neutralMotors);

      const extremeTargets: Record<LegId, LegMotorAngles> = {
        FL: { hipDeg: 9999, rearSliderDeg: -99999, frontSliderDeg: 99999 },
        FR: { hipDeg: -9999, rearSliderDeg: 99999, frontSliderDeg: -99999 },
        RL: { hipDeg: 0, rearSliderDeg: 0, frontSliderDeg: 0 },
        RR: { ...neutralMotors.RR },
      };

      const plan = controller.moveToTargets(extremeTargets);
      expect(plan.moves.length).toBeGreaterThan(0);

      const commanded = controller.getSnapshot().targetMotorsByLeg;
      expect(commanded).not.toBeNull();

      for (const legId of LEG_IDS) {
        const legTarget = commanded![legId];
        const hipSpec = getActuatorCalibrationSpec(config, legId, "hip");
        expect(legTarget.hipDeg).toBeGreaterThanOrEqual(hipSpec.minAngleDeg);
        expect(legTarget.hipDeg).toBeLessThanOrEqual(hipSpec.maxAngleDeg);

        const joints = motorAnglesToJoints(
          legTarget,
          config.drive,
          config.mounts[legId]
        );
        const rearSpec = getActuatorCalibrationSpec(
          config,
          legId,
          "rearSlider",
          joints.hipRollDeg
        );
        const frontSpec = getActuatorCalibrationSpec(
          config,
          legId,
          "frontSlider",
          joints.hipRollDeg
        );
        expect(legTarget.rearSliderDeg).toBeGreaterThanOrEqual(
          rearSpec.minAngleDeg
        );
        expect(legTarget.rearSliderDeg).toBeLessThanOrEqual(
          rearSpec.maxAngleDeg
        );
        expect(legTarget.frontSliderDeg).toBeGreaterThanOrEqual(
          frontSpec.minAngleDeg
        );
        expect(legTarget.frontSliderDeg).toBeLessThanOrEqual(
          frontSpec.maxAngleDeg
        );
        expect(joints.frontSlider - joints.rearSlider).toBeGreaterThanOrEqual(
          config.leg.minSliderSeparation - 1e-3
        );
      }

      for (const move of plan.moves) {
        const legTarget = commanded![move.mapping.legId];
        const expected =
          move.mapping.role === "hip"
            ? legTarget.hipDeg
            : move.mapping.role === "rearSlider"
              ? legTarget.rearSliderDeg
              : legTarget.frontSliderDeg;
        expect(move.targetAngleDeg).toBe(Math.round(expected));
      }
    } finally {
      controller.dispose();
      await controller.disconnectAll();
    }
  });

  it("shuts down individual or all connected hubs and notifies emergency stop listeners", async () => {
    const config = DEFAULT_ROBOT_CONFIG;
    const nominalFeet = computeNominalWorldFeet(config);
    const neutralMotors = extractMotors(
      solveRobotBodyPose(config, createNeutralBodyPose(config), nominalFeet)
    );

    const controller = new DualHubController(neutralMotors);
    try {
      await controller.connectSimulation(neutralMotors);
      expect(controller.getSnapshot().connectedHubCount).toBe(2);

      let estopCalls = 0;
      const unsubscribe = controller.onEmergencyStop(() => {
        estopCalls++;
      });
      controller.emergencyStop();
      expect(estopCalls).toBe(1);
      unsubscribe();
      controller.emergencyStop();
      expect(estopCalls).toBe(1);

      await controller.shutdownHub("front");
      expect(controller.getSnapshot().hubs.front.connectionState).toBe(
        "disconnected"
      );
      expect(controller.getSnapshot().hubs.rear.connectionState).toBe(
        "connected"
      );
      expect(controller.getSnapshot().connectedHubCount).toBe(1);

      await controller.shutdownAll();
      expect(controller.getSnapshot().hubs.rear.connectionState).toBe(
        "disconnected"
      );
      expect(controller.getSnapshot().connectedHubCount).toBe(0);
    } finally {
      controller.dispose();
      await controller.disconnectAll();
    }
  });

  it("routes moveToTargetsVia through a waypoint before advancing to the final target", async () => {
    const config = DEFAULT_ROBOT_CONFIG;
    const nominalFeet = computeNominalWorldFeet(config);
    const neutralMotors = extractMotors(
      solveRobotBodyPose(config, createNeutralBodyPose(config), nominalFeet)
    );
    const swayLeftMotors = extractMotors(
      solveRobotBodyPose(
        config,
        resolveBodyPosePreset(
          config,
          BODY_POSE_PRESETS.find((p) => p.id === "sway-left")!
        ),
        nominalFeet
      )
    );
    const leanForwardMotors = extractMotors(
      solveRobotBodyPose(
        config,
        resolveBodyPosePreset(
          config,
          BODY_POSE_PRESETS.find((p) => p.id === "lean-forward")!
        ),
        nominalFeet
      )
    );

    const controller = new DualHubController(swayLeftMotors);
    try {
      await controller.connectSimulation(swayLeftMotors);

      let reachedNeutral = false;
      const unsubscribe = controller.subscribe(() => {
        const snap = controller.getSnapshot();
        if (maxMotorAngleErrorDeg(snap.motorsByLeg, neutralMotors) <= 3) {
          reachedNeutral = true;
        }
      });

      controller.moveToTargetsVia(neutralMotors, leanForwardMotors, {
        maxSpeedDegPerSec: 1500,
        minDurationSec: 0.08,
      });

      // Stage 1 targets neutral first
      const stage1Targets = controller.getSnapshot().targetMotorsByLeg;
      expect(stage1Targets).not.toBeNull();
      expect(
        maxMotorAngleErrorDeg(stage1Targets!, neutralMotors)
      ).toBeLessThanOrEqual(1);

      // Wait for stage 1 (neutral) -> stage 2 (lean-forward) to complete
      const deadline = Date.now() + 4000;
      while (Date.now() < deadline) {
        const snap = controller.getSnapshot();
        if (
          !snap.isMoving &&
          snap.targetMotorsByLeg === null &&
          maxMotorAngleErrorDeg(snap.motorsByLeg, leanForwardMotors) <= 2
        ) {
          break;
        }
        await new Promise((resolve) => setTimeout(resolve, 30));
      }

      unsubscribe();
      const finalSnap = controller.getSnapshot();
      expect(reachedNeutral).toBe(true);
      expect(finalSnap.isMoving).toBe(false);
      expect(
        maxMotorAngleErrorDeg(finalSnap.motorsByLeg, leanForwardMotors)
      ).toBeLessThanOrEqual(2);
    } finally {
      controller.dispose();
      await controller.disconnectAll();
    }
  });

  it("skips the waypoint in moveToTargetsVia when already at neutral or already at the target", async () => {
    const config = DEFAULT_ROBOT_CONFIG;
    const nominalFeet = computeNominalWorldFeet(config);
    const neutralMotors = extractMotors(
      solveRobotBodyPose(config, createNeutralBodyPose(config), nominalFeet)
    );
    const swayLeftMotors = extractMotors(
      solveRobotBodyPose(
        config,
        resolveBodyPosePreset(
          config,
          BODY_POSE_PRESETS.find((p) => p.id === "sway-left")!
        ),
        nominalFeet
      )
    );

    // Starting at neutral: moves directly to sway-left
    const fromNeutral = new DualHubController(neutralMotors);
    try {
      await fromNeutral.connectSimulation(neutralMotors);
      fromNeutral.moveToTargetsVia(neutralMotors, swayLeftMotors, {
        maxSpeedDegPerSec: 1200,
        minDurationSec: 0.1,
      });
      const activeTarget = fromNeutral.getSnapshot().targetMotorsByLeg;
      expect(activeTarget).not.toBeNull();
      expect(
        maxMotorAngleErrorDeg(activeTarget!, swayLeftMotors)
      ).toBeLessThanOrEqual(1);
    } finally {
      fromNeutral.dispose();
      await fromNeutral.disconnectAll();
    }

    // Already at sway-left: does not bounce through neutral
    const alreadyAtTarget = new DualHubController(swayLeftMotors);
    try {
      await alreadyAtTarget.connectSimulation(swayLeftMotors);
      const plan = alreadyAtTarget.moveToTargetsVia(
        neutralMotors,
        swayLeftMotors
      );
      expect(plan.moves).toHaveLength(0);
      expect(alreadyAtTarget.getSnapshot().targetMotorsByLeg).toBeNull();
    } finally {
      alreadyAtTarget.dispose();
      await alreadyAtTarget.disconnectAll();
    }
  });

  it("cancels the queued follow-up move on emergencyStop", async () => {
    const config = DEFAULT_ROBOT_CONFIG;
    const nominalFeet = computeNominalWorldFeet(config);
    const neutralMotors = extractMotors(
      solveRobotBodyPose(config, createNeutralBodyPose(config), nominalFeet)
    );
    const swayLeftMotors = extractMotors(
      solveRobotBodyPose(
        config,
        resolveBodyPosePreset(
          config,
          BODY_POSE_PRESETS.find((p) => p.id === "sway-left")!
        ),
        nominalFeet
      )
    );
    const leanForwardMotors = extractMotors(
      solveRobotBodyPose(
        config,
        resolveBodyPosePreset(
          config,
          BODY_POSE_PRESETS.find((p) => p.id === "lean-forward")!
        ),
        nominalFeet
      )
    );

    const controller = new DualHubController(swayLeftMotors);
    try {
      await controller.connectSimulation(swayLeftMotors);
      controller.moveToTargetsVia(neutralMotors, leanForwardMotors, {
        maxSpeedDegPerSec: 1200,
        minDurationSec: 0.2,
      });

      controller.emergencyStop();
      expect(controller.getSnapshot().targetMotorsByLeg).toBeNull();

      await new Promise((resolve) => setTimeout(resolve, 250));
      expect(controller.getSnapshot().targetMotorsByLeg).toBeNull();
      expect(
        maxMotorAngleErrorDeg(
          controller.getSnapshot().motorsByLeg,
          leanForwardMotors
        )
      ).toBeGreaterThan(20);
    } finally {
      controller.dispose();
      await controller.disconnectAll();
    }
  });

  it("derives isMoving from motor busy state rather than idle speed noise", () => {
    const config = DEFAULT_ROBOT_CONFIG;
    const nominalFeet = computeNominalWorldFeet(config);
    const neutralMotors = extractMotors(
      solveRobotBodyPose(config, createNeutralBodyPose(config), nominalFeet)
    );

    const makeRawHub = (speed: number, busy = false) => ({
      name: "Hub",
      connectionState: "connected" as const,
      battery: null,
      imu: null,
      light: { on: false, h: 200, s: 100, v: 100 },
      display: { pixels: Array(5).fill(Array(5).fill(0)) },
      speaker: { volume: 100, playing: false },
      motors: {
        A: {
          angle: 0,
          speed,
          load: 0,
          busy,
          stalled: false,
          deviceId: LEGO_DEVICE_TYPE_ID.TECHNIC_M_ANGULAR_MOTOR,
          deviceName: "Technic Medium Angular Motor",
          limits: null,
          hasTelemetry: true,
        },
      },
    });

    const buildWith = (speed: number, busy = false, speedScale = 1) =>
      buildDualHubSnapshot({
        mode: "hardware",
        mappings: DEFAULT_ACTUATOR_MAPPINGS,
        hubSnapshots: {
          front: makeRawHub(speed, busy) as never,
          rear: makeRawHub(0, false) as never,
        },
        connectingHubs: { front: false, rear: false },
        flashProgress: { front: null, rear: null },
        sliderHoming: new Map(),
        activeImuTares: { front: null, rear: null },
        isZeroingImu: false,
        speedScale,
        lastTelemetryMs: 0,
        lastMotorAngles: neutralMotors,
        targetMotorsByLeg: null,
      });

    expect(buildWith(10, false).isMoving).toBe(false);
    expect(buildWith(-15, false).isMoving).toBe(false);
    expect(buildWith(0, true).isMoving).toBe(true);
    expect(buildWith(0, false, Number.NaN).speedScale).toBe(1);
  });

  it("ignores non-finite speedScale values in DualHubController.setSpeedScale", () => {
    const config = DEFAULT_ROBOT_CONFIG;
    const nominalFeet = computeNominalWorldFeet(config);
    const neutralMotors = extractMotors(
      solveRobotBodyPose(config, createNeutralBodyPose(config), nominalFeet)
    );
    const controller = new DualHubController(neutralMotors);
    try {
      expect(controller.setSpeedScale(Number.NaN)).toBe(false);
      expect(controller.setSpeedScale(Number.POSITIVE_INFINITY)).toBe(false);
      expect(controller.getSpeedScale()).toBe(1);
      expect(controller.getSnapshot().speedScale).toBe(1);
    } finally {
      controller.dispose();
    }
  });

  it("flushes persisted slider angles before shutdown/disconnect when homed, but not when unhomed", async () => {
    const config = DEFAULT_ROBOT_CONFIG;
    const nominalFeet = computeNominalWorldFeet(config);
    const neutralMotors = extractMotors(
      solveRobotBodyPose(config, createNeutralBodyPose(config), nominalFeet)
    );
    const rollLeftPreset = BODY_POSE_PRESETS.find((p) => p.id === "roll-left")!;
    const targetMotors = extractMotors(
      solveRobotBodyPose(
        config,
        resolveBodyPosePreset(config, rollLeftPreset),
        nominalFeet
      )
    );

    const controller = new DualHubController(neutralMotors);
    try {
      await controller.connectSimulation(neutralMotors);

      // Move to a new pose and immediately shut down before the 250ms debounce fires
      controller.moveToTargets(targetMotors, {
        maxSpeedDegPerSec: 1200,
        minDurationSec: 0.1,
      });
      const deadline = Date.now() + 2500;
      while (Date.now() < deadline) {
        const snap = controller.getSnapshot();
        if (
          !snap.isMoving &&
          maxMotorAngleErrorDeg(snap.motorsByLeg, targetMotors) <= 2
        ) {
          break;
        }
        await new Promise((resolve) => setTimeout(resolve, 10));
      }
      await controller.shutdownAll();

      // Reconnecting both hubs should restore the flushed homed angles
      await controller.connectHub("front");
      await controller.connectHub("rear");
      expect(controller.getSnapshot().allSlidersHomed).toBe(true);
      expect(
        maxMotorAngleErrorDeg(
          controller.getSnapshot().motorsByLeg,
          targetMotors
        )
      ).toBeLessThanOrEqual(2);

      // Forgetting homing and shutting down must NOT re-persist unhomed angles
      await controller.forgetHoming();
      await controller.shutdownAll();
      await controller.connectHub("front");
      await controller.connectHub("rear");
      expect(controller.getSnapshot().allSlidersHomed).toBe(false);
    } finally {
      await controller.disconnectAll();
    }
  });

  it("marks isMoving immediately on moveToTargets before notifying subscribers, even for small moves", async () => {
    const config = DEFAULT_ROBOT_CONFIG;
    const nominalFeet = computeNominalWorldFeet(config);
    const neutralMotors = extractMotors(
      solveRobotBodyPose(config, createNeutralBodyPose(config), nominalFeet)
    );
    const smallOffsetMotors: Record<LegId, LegMotorAngles> = {
      ...neutralMotors,
      FL: {
        ...neutralMotors.FL,
        hipDeg: neutralMotors.FL.hipDeg + 2,
      },
    };

    const controller = new DualHubController(neutralMotors);
    try {
      await controller.connectSimulation(neutralMotors);

      const observedIsMovingOnDispatch: boolean[] = [];
      const unsubscribe = controller.subscribe(() => {
        observedIsMovingOnDispatch.push(controller.getSnapshot().isMoving);
      });

      const plan = controller.moveToTargets(smallOffsetMotors);
      unsubscribe();

      expect(plan.moves.length).toBeGreaterThan(0);
      expect(observedIsMovingOnDispatch[0]).toBe(true);
      expect(controller.getSnapshot().isMoving).toBe(true);

      const deadline = Date.now() + 2500;
      while (Date.now() < deadline && controller.getSnapshot().isMoving) {
        await new Promise((resolve) => setTimeout(resolve, 20));
      }
      expect(controller.getSnapshot().isMoving).toBe(false);
      expect(controller.getSnapshot().targetMotorsByLeg).toBeNull();
    } finally {
      await controller.disconnectAll();
    }
  });
});
