import { describe, expect, it } from "vitest";

import { DEFAULT_ROBOT_CONFIG } from "@/assembly";
import {
  BODY_POSE_PRESETS,
  LEG_IDS,
  computeEffectiveHipGearRatio,
  computeEffectiveWormStudsPerRev,
  computeGearTrainDirection,
  computeGearTrainRatio,
  computeNominalWorldFeet,
  computeStandingHeightRange,
  createNeutralBodyPose,
  distVec3,
  jointsToMotorAngles,
  linearOutputToMotorDeg,
  motorAnglesToJoints,
  resolveBodyPosePreset,
  rotaryOutputToMotorDeg,
  solveLegFk,
  solveLegIk,
  solveRobotBodyPose,
  solveRobotFromMotorAngles,
  subVec3,
  type LegGeometryConfig,
  type LegId,
  type LegMotorAngles,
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
    const xs = [-1.0, -0.5, 0, 0.5, 1.0];
    const ys = [-2.0, -1.0, 0, 1.0, 2.0];
    const zs = [-10.6, -11.0, -11.4];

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
      { x: 0, y: 1.5, z: -10.2 },
      { x: 1.5, y: 2.5, z: -10.2 },
      { x: -1.5, y: -1.0, z: -10.5 },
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
    expect(tooFarForward.joints.frontSlider).toBeLessThanOrEqual(
      leg.frontSliderRange[1]
    );

    const tooHigh = solveLegIk({ x: 0, y: 0, z: -12.24 }, leg, drive);
    expect(tooHigh.reachable).toBe(false);
    expect(tooHigh.reasons).toContain("rear_slider_limit");
    expect(tooHigh.reasons).toContain("front_slider_limit");
    expect(tooHigh.joints.rearSlider).toBeLessThanOrEqual(
      leg.rearSliderRange[1]
    );
    expect(tooHigh.joints.frontSlider).toBeGreaterThanOrEqual(
      leg.frontSliderRange[0]
    );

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

    expect(solution.feasible).toBe(true);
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
    const z = config.body.nominalHeight;
    const poses = [
      {
        position: { x: 1.2, y: -1.0, z },
        orientation: { roll: 0, pitch: 0, yaw: 0 },
      },
      {
        position: { x: 0, y: 0, z },
        orientation: { roll: 5, pitch: 0, yaw: 0 },
      },
      {
        position: { x: 0, y: 0, z },
        orientation: { roll: 0, pitch: -3, yaw: 0 },
      },
      {
        position: { x: 0, y: 0, z },
        orientation: { roll: 0, pitch: 0, yaw: 5 },
      },
      {
        position: { x: -0.6, y: 0.6, z },
        orientation: { roll: -1.5, pitch: 1.5, yaw: -3 },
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
      expect(solution.feasible).toBe(true);
    }
  });

  it("reports unreachable when body pose exceeds leg workspace", () => {
    const impossiblePose = {
      position: { x: 0, y: 0, z: 24 },
      orientation: { roll: 0, pitch: 0, yaw: 0 },
    };
    const solution = solveRobotBodyPose(config, impossiblePose, nominalFeet);
    expect(solution.feasible).toBe(false);
    for (const id of LEG_IDS) {
      expect(solution.legs[id].reachable).toBe(false);
    }
  });

  it("derives standing height range directly from worm slider travel limits", () => {
    const range = computeStandingHeightRange(config);
    expect(config.body.nominalHeight).toBeCloseTo(
      (range.min + range.max) / 2,
      8
    );

    const minSolution = solveRobotBodyPose(
      config,
      {
        position: { x: 0, y: 0, z: range.min },
        orientation: { roll: 0, pitch: 0, yaw: 0 },
      },
      nominalFeet
    );
    expect(minSolution.feasible).toBe(true);
    for (const id of LEG_IDS) {
      const solved = minSolution.legs[id];
      expect(solved.joints.rearSlider).toBeCloseTo(
        config.leg.rearSliderRange[0],
        6
      );
      expect(solved.joints.frontSlider).toBeCloseTo(
        config.leg.frontSliderRange[1],
        6
      );
      expect(solved.pointsWorld.contactPoint.z).toBeCloseTo(0, 6);
    }

    const maxSolution = solveRobotBodyPose(
      config,
      {
        position: { x: 0, y: 0, z: range.max },
        orientation: { roll: 0, pitch: 0, yaw: 0 },
      },
      nominalFeet
    );
    expect(maxSolution.feasible).toBe(true);
    for (const id of LEG_IDS) {
      const solved = maxSolution.legs[id];
      expect(solved.joints.rearSlider).toBeCloseTo(
        config.leg.rearSliderRange[1],
        6
      );
      expect(solved.joints.frontSlider).toBeCloseTo(
        config.leg.frontSliderRange[0],
        6
      );
      expect(solved.pointsWorld.contactPoint.z).toBeCloseTo(0, 6);
    }
  });

  it("aligns shift, rotate, and compound presets with nominal and mechanical limits", () => {
    const range = computeStandingHeightRange(config);
    const byId = new Map(BODY_POSE_PRESETS.map((p) => [p.id, p]));

    expect(
      resolveBodyPosePreset(config, byId.get("down")!).position.z
    ).toBeCloseTo(range.min, 8);
    expect(
      resolveBodyPosePreset(config, byId.get("up")!).position.z
    ).toBeCloseTo(range.max, 8);

    for (const preset of BODY_POSE_PRESETS) {
      if (
        (preset.group === "shift" &&
          preset.id !== "up" &&
          preset.id !== "down") ||
        preset.group === "rotate"
      ) {
        expect(
          resolveBodyPosePreset(config, preset).position.z,
          preset.id
        ).toBeCloseTo(config.body.nominalHeight, 8);
      }
    }

    const swayForward = solveRobotBodyPose(
      config,
      resolveBodyPosePreset(config, byId.get("sway-forward")!),
      nominalFeet
    );
    expect(swayForward.feasible).toBe(true);
    for (const id of LEG_IDS) {
      expect(swayForward.legs[id].joints.rearSlider).toBeCloseTo(
        config.leg.rearSliderRange[0],
        1
      );
      expect(swayForward.legs[id].joints.frontSlider).toBeCloseTo(
        config.leg.frontSliderRange[0],
        1
      );
    }

    const swayLeft = solveRobotBodyPose(
      config,
      resolveBodyPosePreset(config, byId.get("sway-left")!),
      nominalFeet
    );
    expect(swayLeft.feasible).toBe(true);
    for (const id of LEG_IDS) {
      expect(swayLeft.legs[id].joints.hipRollDeg).toBeCloseTo(
        config.leg.hipRollRangeDeg[0],
        1
      );
      expect(swayLeft.legs[id].joints.rearSlider).toBeCloseTo(
        config.leg.rearSliderRange[1],
        1
      );
      expect(swayLeft.legs[id].joints.frontSlider).toBeCloseTo(
        config.leg.frontSliderRange[0],
        1
      );
    }

    const swayRight = solveRobotBodyPose(
      config,
      resolveBodyPosePreset(config, byId.get("sway-right")!),
      nominalFeet
    );
    expect(swayRight.feasible).toBe(true);
    for (const id of LEG_IDS) {
      expect(swayRight.legs[id].joints.hipRollDeg).toBeCloseTo(
        config.leg.hipRollRangeDeg[1],
        1
      );
      expect(swayRight.legs[id].joints.rearSlider).toBeCloseTo(
        config.leg.rearSliderRange[1],
        1
      );
      expect(swayRight.legs[id].joints.frontSlider).toBeCloseTo(
        config.leg.frontSliderRange[0],
        1
      );
    }

    const leanForward = solveRobotBodyPose(
      config,
      resolveBodyPosePreset(config, byId.get("lean-forward")!),
      nominalFeet
    );
    expect(leanForward.feasible).toBe(true);
    for (const frontId of ["FL", "FR"] as const) {
      expect(leanForward.legs[frontId].joints.rearSlider).toBeCloseTo(
        config.leg.rearSliderRange[0],
        1
      );
      expect(leanForward.legs[frontId].joints.frontSlider).toBeCloseTo(
        config.leg.frontSliderRange[1],
        1
      );
    }
    for (const rearId of ["RL", "RR"] as const) {
      expect(leanForward.legs[rearId].joints.rearSlider).toBeCloseTo(
        config.leg.rearSliderRange[1],
        1
      );
    }
  });

  it("keeps all built-in body pose presets reachable", () => {
    for (const preset of BODY_POSE_PRESETS) {
      const pose = resolveBodyPosePreset(config, preset);
      const solution = solveRobotBodyPose(config, pose, nominalFeet);
      expect(solution.feasible, preset.id).toBe(true);
      for (const id of LEG_IDS) {
        expect(solution.legs[id].reasons, `${preset.id}:${id}`).toEqual([]);
      }
    }
  });

  it("reconstructs exact 6-DOF body pose from 12 motor angles across all presets", () => {
    for (const preset of BODY_POSE_PRESETS) {
      const pose = resolveBodyPosePreset(config, preset);
      const ikSolution = solveRobotBodyPose(config, pose, nominalFeet);
      const motorsByLeg = {} as Record<LegId, LegMotorAngles>;
      for (const id of LEG_IDS) {
        motorsByLeg[id] = ikSolution.legs[id].motors;
      }

      const fkSolution = solveRobotFromMotorAngles(
        config,
        motorsByLeg,
        nominalFeet
      );

      expect(fkSolution.bodyPose.position.x, preset.id).toBeCloseTo(
        pose.position.x,
        4
      );
      expect(fkSolution.bodyPose.position.y, preset.id).toBeCloseTo(
        pose.position.y,
        4
      );
      expect(fkSolution.bodyPose.position.z, preset.id).toBeCloseTo(
        pose.position.z,
        4
      );
      expect(fkSolution.bodyPose.orientation.roll, preset.id).toBeCloseTo(
        pose.orientation.roll,
        3
      );
      expect(fkSolution.bodyPose.orientation.pitch, preset.id).toBeCloseTo(
        pose.orientation.pitch,
        3
      );
      expect(fkSolution.bodyPose.orientation.yaw, preset.id).toBeCloseTo(
        pose.orientation.yaw,
        3
      );

      for (const id of LEG_IDS) {
        expect(
          fkSolution.legs[id].pointsWorld.contactPoint.z,
          `${preset.id}:${id}`
        ).toBeGreaterThanOrEqual(-1e-4);
      }
    }
  });
});

describe("declarative gear-train drive model", () => {
  it("computes ratios and direction parity for single, idler, and compound stages", () => {
    expect(computeGearTrainRatio([[12, 60]])).toBeCloseTo(5, 8);
    expect(computeGearTrainDirection([[12, 60]])).toBe(-1);

    // 20T idler keeps 5:1 ratio while flipping direction back to +1
    expect(computeGearTrainRatio([[12, 20, 60]])).toBeCloseTo(5, 8);
    expect(computeGearTrainDirection([[12, 20, 60]])).toBe(1);

    // Compound stage: 20T -> 12T coaxial with 12T -> 60T = 3:1
    expect(
      computeGearTrainRatio([
        [20, 12],
        [12, 60],
      ])
    ).toBeCloseTo(3, 8);
    expect(
      computeGearTrainDirection([
        [20, 12],
        [12, 60],
      ])
    ).toBe(1);
  });

  it("matches the physical 6L worm screw (5 studs = 450 deg) and 12T->60T turntable", () => {
    const { drive } = DEFAULT_ROBOT_CONFIG;
    expect(computeEffectiveHipGearRatio(drive)).toBeCloseTo(5, 8);
    expect(computeEffectiveWormStudsPerRev(drive)).toBeCloseTo(4, 8);

    // Full 5-stud travel of a 1-stud slider across the 6L worm screw = 360° + 90° = 450°
    expect(linearOutputToMotorDeg(5, drive.wormSlider)).toBeCloseTo(450, 8);
    // 10° hip roll through 12T -> 60T turntable = 50° motor shaft rotation
    expect(rotaryOutputToMotorDeg(10, drive.hip)).toBeCloseTo(50, 8);
  });
});
