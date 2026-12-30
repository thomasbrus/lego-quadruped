import { describe, expect, it } from "vitest";

import { DEFAULT_ROBOT_CONFIG } from "@/assembly";
import {
  LEG_IDS,
  analyzeRobotStability,
  computeConvexHull2D,
  computeNominalWorldFeet,
  computeRobotComWorld,
  computeSupportPolygonMargin,
  computeTriangleIncenter,
  createNeutralBodyPose,
  detectGroundedFeet,
  solveRobotBodyPose,
  solveRobotFromMotorAngles,
  type LegId,
  type LegMotorAngles,
} from "@/robot";

describe("robot stability and mass model", () => {
  const config = DEFAULT_ROBOT_CONFIG;
  const nominalFeet = computeNominalWorldFeet(config);

  it("derives a symmetric chassis mass model from the assembly", () => {
    expect(config.mass).toBeDefined();
    expect(config.mass!.chassisMassGrams).toBeGreaterThan(800);
    // Symmetrical chassis should have X and Y CoM centered at 0
    expect(Math.abs(config.mass!.chassisComBody.x)).toBeLessThan(1e-6);
    expect(Math.abs(config.mass!.chassisComBody.y)).toBeLessThan(1e-6);
    expect(config.mass!.footMassGrams).toBeGreaterThan(10);
  });

  it("computes centered CoM and large positive stability margin at neutral stance", () => {
    const neutral = createNeutralBodyPose(config);
    const solution = solveRobotBodyPose(config, neutral, nominalFeet);
    const analysis = analyzeRobotStability(config, solution);

    expect(analysis.status).toBe("stable");
    expect(analysis.groundedLegs).toHaveLength(4);
    expect(analysis.supportPolygon).toHaveLength(4);
    expect(Math.abs(analysis.comProjection.x)).toBeLessThan(1e-3);
    expect(Math.abs(analysis.comProjection.y)).toBeLessThan(1e-3);
    // Stance width is 22 studs (±11), so margin to nearest edge is ~11 studs
    expect(analysis.marginStuds).toBeGreaterThan(10);
  });

  it("detects lifted feet and reduces the support polygon to a 3-foot triangle", () => {
    const neutral = createNeutralBodyPose(config);
    const liftedFeet = {
      ...nominalFeet,
      RL: { ...nominalFeet.RL, z: config.leg.tireRadius + 1.0 },
    };
    const solution = solveRobotBodyPose(config, neutral, liftedFeet);
    const grounded = detectGroundedFeet(solution);

    expect(grounded.RL).toBe(false);
    expect(grounded.FL).toBe(true);
    expect(grounded.FR).toBe(true);
    expect(grounded.RR).toBe(true);

    const analysis = analyzeRobotStability(config, solution);
    expect(analysis.groundedLegs).toEqual(["FL", "FR", "RR"]);
    expect(analysis.supportPolygon).toHaveLength(3);
    // Unshifted CoM sits right near the diagonal of the 3-foot triangle
    expect(Math.abs(analysis.marginStuds)).toBeLessThan(0.5);
  });

  it("computes convex hull, signed margin, and triangle incenter accurately", () => {
    const hull = computeConvexHull2D([
      { x: 10, y: 10 },
      { x: -10, y: -10 },
      { x: 10, y: -10 },
      { x: -10, y: 10 },
      { x: 0, y: 0 },
    ]);
    expect(hull).toHaveLength(4);

    const inside = computeSupportPolygonMargin({ x: 0, y: 0 }, hull);
    expect(inside.margin).toBeCloseTo(10, 5);

    const outside = computeSupportPolygonMargin({ x: 13, y: 0 }, hull);
    expect(outside.margin).toBeCloseTo(-3, 5);

    // Right triangle (0,0), (3,0), (0,4): inradius = (3*4)/(3+4+5) = 1, incenter = (1,1)
    const { center, inradius } = computeTriangleIncenter(
      { x: 0, y: 0 },
      { x: 3, y: 0 },
      { x: 0, y: 4 }
    );
    expect(inradius).toBeCloseTo(1, 6);
    expect(center.x).toBeCloseTo(1, 6);
    expect(center.y).toBeCloseTo(1, 6);
  });

  it("reconstructs a lifted leg cleanly when solveRobotFromMotorAngles uses grounded stance mask", () => {
    const bodyPose = {
      position: { x: 0, y: -3, z: config.body.nominalHeight + 0.2 },
      orientation: { roll: 0, pitch: 0, yaw: 0 },
    };
    const feetWithLift = {
      ...nominalFeet,
      RL: { ...nominalFeet.RL, z: config.leg.tireRadius + 1.2 },
    };
    const ikSolution = solveRobotBodyPose(config, bodyPose, feetWithLift);
    expect(ikSolution.feasible).toBe(true);

    const motors = {} as Record<LegId, LegMotorAngles>;
    for (const id of LEG_IDS) {
      motors[id] = ikSolution.legs[id].motors;
    }

    const fkSolution = solveRobotFromMotorAngles(config, motors, nominalFeet, {
      groundedFeet: { FL: true, FR: true, RL: false, RR: true },
    });

    expect(fkSolution.legs.RL.pointsWorld.contactPoint.z).toBeCloseTo(1.2, 2);
    expect(fkSolution.legs.FL.pointsWorld.contactPoint.z).toBeCloseTo(0, 2);
    expect(fkSolution.legs.FR.pointsWorld.contactPoint.z).toBeCloseTo(0, 2);
    expect(fkSolution.legs.RR.pointsWorld.contactPoint.z).toBeCloseTo(0, 2);
    expect(computeRobotComWorld(config, fkSolution).y).toBeLessThan(-2);
  });
});
