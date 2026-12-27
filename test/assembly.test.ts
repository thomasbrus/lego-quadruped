import * as THREE from "three";
import { describe, expect, it } from "vitest";

import {
  DEFAULT_ROBOT_CONFIG,
  QUADRUPED_ASSEMBLY,
  buildChassisAssemblyGroup,
  deriveRobotConfig,
  getActuatorChassisPartTarget,
  getHubChassisPartTarget,
  resolveChassisPartObject,
  robotToThreeVec3,
  threeToRobotVec3,
  type RobotAssembly,
} from "@/assembly";
import { ACTUATOR_ROLES, HUB_IDS } from "@/hubs";
import { LEG_IDS } from "@/robot";

describe("assembly coordinate conversion", () => {
  it("round-trips between Three.js Y-up and robot Z-up coordinates", () => {
    const threePos = [14, 2.5, -10] as const;
    const robotPos = threeToRobotVec3(threePos);
    expect(robotPos).toEqual({ x: 14, y: 10, z: 2.5 });
    expect(robotToThreeVec3(robotPos)).toEqual([14, 2.5, -10]);
  });
});

describe("QUADRUPED_ASSEMBLY", () => {
  it("derives RobotConfig leg rail length and mounts from submodels and anchors", () => {
    const config = deriveRobotConfig(QUADRUPED_ASSEMBLY);

    expect(config).toEqual(DEFAULT_ROBOT_CONFIG);

    // Derived from hip turntableRear (-8.5) to turntableFront (+8.5)
    expect(config.leg.railLength).toBeCloseTo(17, 5);
    expect(config.leg.centerPivotVerticalOffset).toBeCloseTo(0, 5);
    // Derived from 6L worm screws centered at ±4.5 and 1-stud slider thickness
    expect(config.leg.rearSliderRange).toEqual([-7, -2]);
    expect(config.leg.frontSliderRange).toEqual([2, 7]);
    expect(config.leg.minSliderSeparation).toBeCloseTo(4, 5);
    expect(config.leg.linkLength).toBeCloseTo(8, 5);
    expect(config.leg.tireOffset).toBeCloseTo(3.25, 5);
    expect(config.leg.tireRadius).toBeCloseTo(1.75, 5);
    expect(QUADRUPED_ASSEMBLY.leg.sliderGuideSubmodelId).toBe("slider-guide");
    expect(QUADRUPED_ASSEMBLY.leg.rearLinkSubmodelId).toBe("leg-link");
    expect(QUADRUPED_ASSEMBLY.leg.frontLinkSubmodelId).toBe("leg-link");
    expect(QUADRUPED_ASSEMBLY.leg.footSubmodelId).toBe("foot");

    // Mounts converted from Three.js Y-up to robot Z-up
    expect(config.mounts.FL.position).toEqual({ x: 14, y: 11, z: 0 });
    expect(config.mounts.FR.position).toEqual({ x: 14, y: -11, z: 0 });
    expect(config.mounts.RL.position).toEqual({ x: -14, y: 11, z: 0 });
    expect(config.mounts.RR.position).toEqual({ x: -14, y: -11, z: 0 });
  });

  it("builds a chassis Three.js group with all placed submodels", () => {
    const group = buildChassisAssemblyGroup(QUADRUPED_ASSEMBLY);

    expect(group.name).toBe("lego-quadruped-chassis");
    expect(group.children).toHaveLength(QUADRUPED_ASSEMBLY.chassis.length);

    const middle = group.getObjectByName("large-motors-middle");
    expect(middle).toBeDefined();
    expect(middle?.rotation.y).toBeCloseTo(0, 5);

    const frontEnd = group.getObjectByName("large-motors-front");
    expect(frontEnd).toBeDefined();
    expect(frontEnd?.position.x).toBeCloseTo(26, 5);
    expect(frontEnd?.rotation.y).toBeCloseTo(Math.PI, 5);

    const bounds = new THREE.Box3().setFromObject(group);
    expect(bounds.max.x - bounds.min.x).toBeGreaterThan(50);
  });

  it("resolves every hub and motor target to a distinct mesh at the expected physical quadrant", () => {
    const group = buildChassisAssemblyGroup(QUADRUPED_ASSEMBLY);
    group.updateMatrixWorld(true);

    const resolvedObjects = new Set<THREE.Object3D>();
    const getCenter = (obj: THREE.Object3D) =>
      new THREE.Box3().setFromObject(obj).getCenter(new THREE.Vector3());

    for (const hubId of HUB_IDS) {
      const obj = resolveChassisPartObject(
        group,
        getHubChassisPartTarget(hubId)
      );
      expect(obj).not.toBeNull();
      resolvedObjects.add(obj!);
      const center = getCenter(obj!);
      if (hubId === "front") {
        expect(center.x).toBeGreaterThan(0);
      } else {
        expect(center.x).toBeLessThan(0);
      }
    }

    for (const legId of LEG_IDS) {
      const centers = {} as Record<
        (typeof ACTUATOR_ROLES)[number],
        THREE.Vector3
      >;
      for (const role of ACTUATOR_ROLES) {
        const obj = resolveChassisPartObject(
          group,
          getActuatorChassisPartTarget(legId, role)
        );
        expect(obj).not.toBeNull();
        resolvedObjects.add(obj!);
        centers[role] = getCenter(obj!);

        if (legId === "FL" || legId === "FR") {
          expect(centers[role].x).toBeGreaterThan(0);
        } else {
          expect(centers[role].x).toBeLessThan(0);
        }
        if (legId === "FL" || legId === "RL") {
          expect(centers[role].z).toBeLessThan(0);
        } else {
          expect(centers[role].z).toBeGreaterThan(0);
        }
      }
      expect(centers.frontSlider.x).toBeGreaterThan(centers.rearSlider.x);
    }

    // 2 hubs + 12 motors = 14 unique 3D objects
    expect(resolvedObjects.size).toBe(14);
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
