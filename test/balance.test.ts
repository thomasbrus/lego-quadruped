import { describe, expect, it } from "vitest";

import { DEFAULT_ROBOT_CONFIG } from "@/assembly";
import { BalanceController, DualHubController } from "@/hubs";
import {
  DEFAULT_BALANCE_CONFIG,
  computeBalancePoseStep,
  computeNominalWorldFeet,
  createNeutralBodyPose,
  extractMotorsByLeg,
  solveRobotBodyPose,
} from "@/robot";

function createNeutralMotors() {
  const config = DEFAULT_ROBOT_CONFIG;
  const solution = solveRobotBodyPose(
    config,
    createNeutralBodyPose(config),
    computeNominalWorldFeet(config)
  );
  return extractMotorsByLeg(solution);
}

describe("computeBalancePoseStep", () => {
  const config = DEFAULT_ROBOT_CONFIG;
  const nominalFeet = computeNominalWorldFeet(config);
  const neutralPose = createNeutralBodyPose(config);

  it("holds neutral pose when tilt is within the deadband", () => {
    const step = computeBalancePoseStep(
      config,
      neutralPose,
      nominalFeet,
      { pitchDeg: 0.5, rollDeg: -0.6 },
      neutralPose.position.z
    );

    expect(step).not.toBeNull();
    expect(step!.targetPose.orientation.pitch).toBeCloseTo(0, 4);
    expect(step!.targetPose.orientation.roll).toBeCloseTo(0, 4);
    expect(step!.solution.feasible).toBe(true);
  });

  it("converges chassis counter-tilt monotonically on a tilted plank without oscillating", () => {
    const plankTilt = { pitchDeg: 4, rollDeg: -3 };
    let currentPose = neutralPose;

    for (let i = 0; i < 12; i++) {
      const measuredImu = {
        pitchDeg: plankTilt.pitchDeg + currentPose.orientation.pitch,
        rollDeg: plankTilt.rollDeg + currentPose.orientation.roll,
      };
      const step = computeBalancePoseStep(
        config,
        currentPose,
        nominalFeet,
        measuredImu,
        neutralPose.position.z
      );
      expect(step).not.toBeNull();
      expect(step!.solution.feasible).toBe(true);
      currentPose = step!.targetPose;
    }

    // Residual IMU tilt should settle within the deadband (~1°)
    expect(
      Math.abs(plankTilt.pitchDeg + currentPose.orientation.pitch)
    ).toBeLessThanOrEqual(DEFAULT_BALANCE_CONFIG.tiltDeadbandDeg + 0.2);
    expect(
      Math.abs(plankTilt.rollDeg + currentPose.orientation.roll)
    ).toBeLessThanOrEqual(DEFAULT_BALANCE_CONFIG.tiltDeadbandDeg + 0.2);

    // CoM shift should lean uphill (negative X for positive pitch, negative Y for negative roll)
    expect(currentPose.position.x).toBeLessThan(-0.2);
    expect(currentPose.position.y).toBeLessThan(-0.15);
  });

  it("respects levelChassis and shiftCom toggles independently", () => {
    const imu = { pitchDeg: 7, rollDeg: 5 };

    const levelOnly = computeBalancePoseStep(
      config,
      neutralPose,
      nominalFeet,
      imu,
      neutralPose.position.z,
      { ...DEFAULT_BALANCE_CONFIG, levelChassis: true, shiftCom: false }
    );
    expect(levelOnly).not.toBeNull();
    expect(levelOnly!.targetPose.orientation.pitch).toBeLessThan(-1);
    expect(levelOnly!.targetPose.orientation.roll).toBeLessThan(-1);
    expect(levelOnly!.targetPose.position.x).toBeCloseTo(0, 4);
    expect(levelOnly!.targetPose.position.y).toBeCloseTo(0, 4);

    const comOnly = computeBalancePoseStep(
      config,
      neutralPose,
      nominalFeet,
      imu,
      neutralPose.position.z,
      { ...DEFAULT_BALANCE_CONFIG, levelChassis: false, shiftCom: true }
    );
    expect(comOnly).not.toBeNull();
    expect(comOnly!.targetPose.orientation.pitch).toBeCloseTo(0, 4);
    expect(comOnly!.targetPose.orientation.roll).toBeCloseTo(0, 4);
    expect(comOnly!.targetPose.position.x).toBeLessThan(-0.3);
    expect(comOnly!.targetPose.position.y).toBeGreaterThan(0.3);
  });

  it("scales back extreme corrections to remain IK-feasible", () => {
    const extreme = computeBalancePoseStep(
      config,
      neutralPose,
      nominalFeet,
      { pitchDeg: 35, rollDeg: -35 },
      neutralPose.position.z
    );

    expect(extreme).not.toBeNull();
    expect(extreme!.solution.feasible).toBe(true);
    expect(extreme!.reachableFraction).toBeGreaterThan(0);
  });
});

describe("BalanceController with simulated hubs", () => {
  it("starts, tracks live simulated hub IMU telemetry, and stops cleanly", async () => {
    const motors = createNeutralMotors();
    const hubController = new DualHubController(motors);
    const balanceController = new BalanceController(hubController);
    balanceController.attach();

    try {
      await hubController.connectSimulation(motors);

      // Wait briefly for simulated hub IMU packets to arrive
      await new Promise((resolve) => setTimeout(resolve, 120));

      expect(balanceController.start()).toBe(true);
      expect(balanceController.getSnapshot().active).toBe(true);

      await new Promise((resolve) => setTimeout(resolve, 150));
      const snap = balanceController.getSnapshot();
      expect(snap.measuredImu).not.toBeNull();
      expect(Number.isFinite(snap.estimatedSurfaceTilt.pitchDeg)).toBe(true);
      expect(Number.isFinite(snap.estimatedSurfaceTilt.rollDeg)).toBe(true);

      balanceController.stop();
      expect(balanceController.getSnapshot().active).toBe(false);
    } finally {
      balanceController.dispose();
      await hubController.disconnectAll();
    }
  });
});
