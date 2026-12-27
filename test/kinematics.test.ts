import { describe, expect, it } from "vitest";

import {
  DEFAULT_ROBOT_CONFIG,
  LEG_IDS,
  computeNominalWorldFeet,
  createNeutralBodyPose,
  distVec3,
  jointsToMotorAngles,
  motorAnglesToJoints,
  solveLegFk,
  solveLegIk,
  solveRobotBodyPose,
  subVec3,
  type LegGeometryConfig,
} from "@/robot";

describe("leg kinematics (FK / IK)", () => {
  const { leg, drive, mounts } = DEFAULT_ROBOT_CONFIG;

  it("maintains exact link lengths and coupler geometry in FK", () => {
    const cases = [
      { hipRollDeg: 0, rearSlider: -5, frontSlider: 5 },
      { hipRollDeg: 18, rearSlider: -6.5, frontSlider: 3.5 },
      { hipRollDeg: -22, rearSlider: -3.2, frontSlider: 6.4 },
      { hipRollDeg: 0, rearSlider: -2.5, frontSlider: 2.5 },
    ];

    for (const joints of cases) {
      const pts = solveLegFk(joints, leg);

      expect(distVec3(pts.rearSlider, pts.couplerRearPin)).toBeCloseTo(
        leg.linkLength,
        8
      );
      expect(distVec3(pts.frontSlider, pts.couplerFrontPin)).toBeCloseTo(
        leg.linkLength,
        8
      );
      expect(distVec3(pts.couplerRearPin, pts.couplerFrontPin)).toBeCloseTo(
        leg.couplerWidth,
        8
      );
      expect(distVec3(pts.couplerCenter, pts.tireCenter)).toBeCloseTo(
        leg.tireOffset,
        8
      );

      // Sliding beam is perpendicular to the bottom coupler link
      const beam = subVec3(pts.tireCenter, pts.centerPivot);
      const coupler = subVec3(pts.couplerFrontPin, pts.couplerRearPin);
      const dot = beam.x * coupler.x + beam.y * coupler.y + beam.z * coupler.z;
      expect(dot).toBeCloseTo(0, 8);
    }
  });

  it("round-trips IK -> FK accurately across the reachable workspace", () => {
    const xs = [-1.5, -0.75, 0, 0.75, 1.5];
    const ys = [-2.5, -1.25, 0, 1.25, 2.5];
    const zs = [-12, -12.5, -13];

    for (const x of xs) {
      for (const y of ys) {
        for (const z of zs) {
          const target = { x, y, z };
          const ik = solveLegIk(target, leg, drive, mounts.FL);

          expect(ik.reachable).toBe(true);
          expect(ik.reasons).toEqual([]);
          expect(distVec3(ik.achievedFootLocal, target)).toBeLessThan(1e-7);

          const fk = solveLegFk(ik.joints, leg);
          expect(distVec3(fk.tireCenter, target)).toBeLessThan(1e-7);
        }
      }
    }
  });

  it("round-trips IK -> FK with non-zero rail lateral and vertical offsets", () => {
    const offsetGeom: LegGeometryConfig = {
      ...leg,
      railLateralOffset: 1.5,
      railVerticalOffset: -0.5,
      centerPivotVerticalOffset: -0.75,
    };

    const targets = [
      { x: 0, y: 1.5, z: -12 },
      { x: 1.5, y: 3.0, z: -12 },
      { x: -1.5, y: -1.0, z: -12.5 },
    ];

    for (const target of targets) {
      const ik = solveLegIk(target, offsetGeom, drive);
      expect(ik.reachable).toBe(true);
      expect(distVec3(ik.achievedFootLocal, target)).toBeLessThan(1e-7);
    }
  });

  it("flags hip roll, slider travel, and link reach limits when out of workspace", () => {
    const extremeRoll = solveLegIk({ x: 0, y: 12, z: -6 }, leg, drive);
    expect(extremeRoll.reachable).toBe(false);
    expect(extremeRoll.reasons).toContain("hip_roll_limit");

    const tooLow = solveLegIk({ x: 0, y: 0, z: -20 }, leg, drive);
    expect(tooLow.reachable).toBe(false);
    expect(tooLow.reasons).toContain("link_out_of_reach");

    const tooFarForward = solveLegIk({ x: 8, y: 0, z: -11 }, leg, drive);
    expect(tooFarForward.reachable).toBe(false);
    expect(tooFarForward.reasons).toContain("front_slider_limit");

    const offsetGeom: LegGeometryConfig = { ...leg, railLateralOffset: 3 };
    const insideCylinder = solveLegIk({ x: 0, y: 1, z: -1 }, offsetGeom, drive);
    expect(insideCylinder.reachable).toBe(false);
    expect(insideCylinder.reasons).toContain("lateral_offset_unreachable");
  });

  it("round-trips joint states and motor shaft angles with inversion flags", () => {
    const joints = { hipRollDeg: 14.5, rearSlider: -4.2, frontSlider: 5.1 };
    for (const id of LEG_IDS) {
      const mount = mounts[id];
      const motors = jointsToMotorAngles(joints, drive, mount);
      const back = motorAnglesToJoints(motors, drive, mount);
      expect(back.hipRollDeg).toBeCloseTo(joints.hipRollDeg, 9);
      expect(back.rearSlider).toBeCloseTo(joints.rearSlider, 9);
      expect(back.frontSlider).toBeCloseTo(joints.frontSlider, 9);
    }
  });
});

describe("6-DOF body pose solver", () => {
  const config = DEFAULT_ROBOT_CONFIG;
  const nominalFeet = computeNominalWorldFeet(config);

  it("solves neutral standing pose with all 4 feet planted on z = 0", () => {
    const pose = createNeutralBodyPose(config);
    const solution = solveRobotBodyPose(config, pose, nominalFeet);

    expect(solution.allReachable).toBe(true);
    for (const id of LEG_IDS) {
      const solved = solution.legs[id];
      expect(solved.reachable).toBe(true);
      expect(distVec3(solved.achievedFootWorld, nominalFeet[id])).toBeLessThan(
        1e-7
      );
      expect(solved.pointsWorld.contactPoint.z).toBeCloseTo(0, 7);
    }
  });

  it("keeps all 4 world feet fixed while translating and rotating the body", () => {
    const poses = [
      {
        position: { x: 1.2, y: -1.0, z: 14.5 },
        orientation: { roll: 0, pitch: 0, yaw: 0 },
      },
      {
        position: { x: 0, y: 0, z: 14.5 },
        orientation: { roll: 5, pitch: 0, yaw: 0 },
      },
      {
        position: { x: 0, y: 0, z: 14.5 },
        orientation: { roll: 0, pitch: -4, yaw: 0 },
      },
      {
        position: { x: 0, y: 0, z: 14.5 },
        orientation: { roll: 0, pitch: 0, yaw: 5 },
      },
      {
        position: { x: -0.6, y: 0.6, z: 14.5 },
        orientation: { roll: -2.5, pitch: 2, yaw: -3 },
      },
    ];

    for (const pose of poses) {
      const solution = solveRobotBodyPose(config, pose, nominalFeet);
      for (const id of LEG_IDS) {
        expect(solution.legs[id].reasons).toEqual([]);
        expect(
          distVec3(solution.legs[id].achievedFootWorld, nominalFeet[id])
        ).toBeLessThan(1e-6);
      }
      expect(solution.allReachable).toBe(true);
    }
  });

  it("reports unreachable when body pose exceeds leg workspace", () => {
    const impossiblePose = {
      position: { x: 0, y: 0, z: 24 },
      orientation: { roll: 0, pitch: 0, yaw: 0 },
    };
    const solution = solveRobotBodyPose(config, impossiblePose, nominalFeet);
    expect(solution.allReachable).toBe(false);
    for (const id of LEG_IDS) {
      expect(solution.legs[id].reachable).toBe(false);
    }
  });
});
