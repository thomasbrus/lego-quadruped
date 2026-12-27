import * as THREE from "three";
import { describe, expect, it } from "vitest";

import {
  QUADRUPED_ASSEMBLY,
  buildChassisAssemblyGroup,
  deriveRobotConfig,
  robotToThreeVec3,
  threeToRobotVec3,
  type RobotAssembly,
} from "@/assembly";
import { DEFAULT_ROBOT_CONFIG } from "@/robot";

describe("assembly coordinate conversion", () => {
  it("round-trips between Three.js Y-up and robot Z-up coordinates", () => {
    const threePos = [14, 2.5, -10] as const;
    const robotPos = threeToRobotVec3(threePos);
    expect(robotPos).toEqual({ x: 14, y: 10, z: 2.5 });
    expect(robotToThreeVec3(robotPos)).toEqual([14, 2.5, -10]);
  });
});

describe("QUADRUPED_ASSEMBLY", () => {
  it("derives RobotConfig body bounds, leg rail length, and mounts from submodels and anchors", () => {
    const config = deriveRobotConfig(QUADRUPED_ASSEMBLY);

    expect(config).toEqual(DEFAULT_ROBOT_CONFIG);

    // Three motor blocks span X in [-28.5, 28.5] (57 studs) and Z in [-12.5, 12.5] (25 studs)
    expect(config.body.length).toBeCloseTo(57, 3);
    expect(config.body.width).toBeCloseTo(25, 3);
    // Motor blocks bottom at Y = -2.5, medium motors top at Y = 8.5 -> 11 studs
    expect(config.body.height).toBeCloseTo(11, 3);

    // Derived from hip turntableRear (-8.5) to turntableFront (+8.5)
    expect(config.leg.railLength).toBeCloseTo(17, 5);
    expect(config.leg.centerPivotVerticalOffset).toBeCloseTo(0, 5);

    // Mounts converted from Three.js Y-up to robot Z-up
    expect(config.mounts.FL.position).toEqual({ x: 14, y: 10, z: 0 });
    expect(config.mounts.FR.position).toEqual({ x: 14, y: -10, z: 0 });
    expect(config.mounts.RL.position).toEqual({ x: -14, y: 10, z: 0 });
    expect(config.mounts.RR.position).toEqual({ x: -14, y: -10, z: 0 });
  });

  it("builds a chassis Three.js group with all placed submodels and hides bounding frames by default", () => {
    const group = buildChassisAssemblyGroup(QUADRUPED_ASSEMBLY);

    expect(group.name).toBe("lego-quadruped-chassis");
    expect(group.children).toHaveLength(QUADRUPED_ASSEMBLY.chassis.length);

    const middle = group.getObjectByName("large-motors-middle");
    expect(middle).toBeDefined();
    expect(middle?.rotation.y).toBeCloseTo(Math.PI / 2, 5);

    const frontEnd = group.getObjectByName("large-motors-front");
    expect(frontEnd).toBeDefined();
    expect(frontEnd?.position.x).toBeCloseTo(26, 5);

    let frameCount = 0;
    group.traverse((obj) => {
      if (obj.userData.isFrame) {
        frameCount += 1;
        expect(obj.visible).toBe(false);
      }
    });
    expect(frameCount).toBe(QUADRUPED_ASSEMBLY.chassis.length);

    const bounds = new THREE.Box3().setFromObject(group);
    expect(bounds.max.x - bounds.min.x).toBeGreaterThan(50);
  });

  it("throws when referencing an unknown submodel or anchor", () => {
    const badSubmodel: RobotAssembly = {
      ...QUADRUPED_ASSEMBLY,
      chassis: [
        { id: "missing", submodelId: "does-not-exist", position: [0, 0, 0] },
      ],
    };
    expect(() => deriveRobotConfig(badSubmodel)).toThrow(/Unknown submodelId/);

    const badAnchor: RobotAssembly = {
      ...QUADRUPED_ASSEMBLY,
      leg: {
        ...QUADRUPED_ASSEMBLY.leg,
        hipAnchors: {
          ...QUADRUPED_ASSEMBLY.leg.hipAnchors,
          turntableFront: "missingAnchor",
        },
      },
    };
    expect(() => deriveRobotConfig(badAnchor)).toThrow(/Unknown anchor/);
  });
});
