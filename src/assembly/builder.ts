import * as THREE from "three";

import {
  LEG_IDS,
  type LegId,
  type LegMountConfig,
  type RobotConfig,
  type Vec3,
} from "@/robot/types";
import {
  getSubmodelById,
  type SubmodelAnchor,
  type SubmodelDefinition,
} from "@/submodels";

import type {
  ChassisSubmodelPlacement,
  RobotAssembly,
  Vec3Tuple,
} from "./types";

const DEG_TO_RAD = Math.PI / 180;

/**
 * Converts a Three.js Y-up vector `[x, y, z]` (+X forward, +Y up, +Z right)
 * to robot Z-up coordinates `{ x, y, z }` (+X forward, +Y left, +Z up).
 */
export function threeToRobotVec3(v: Vec3Tuple): Vec3 {
  return {
    x: v[0],
    y: -v[2],
    z: v[1],
  };
}

/**
 * Converts a robot Z-up vector `{ x, y, z }` to Three.js Y-up `[x, y, z]`.
 */
export function robotToThreeVec3(v: Vec3): Vec3Tuple {
  return [v.x, v.z, -v.y];
}

function requireSubmodel(
  submodelId: string,
  context: string
): SubmodelDefinition {
  const submodel = getSubmodelById(submodelId);
  if (!submodel) {
    throw new Error(`Unknown submodelId "${submodelId}" in ${context}`);
  }
  return submodel;
}

export function getSubmodelAnchor(
  submodel: SubmodelDefinition,
  anchorName: string
): SubmodelAnchor {
  const anchor = submodel.anchors?.[anchorName];
  if (!anchor) {
    throw new Error(
      `Unknown anchor "${anchorName}" on submodel "${submodel.id}"`
    );
  }
  return anchor;
}

function distanceBetweenTuples(a: Vec3Tuple, b: Vec3Tuple): number {
  return Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
}

function computeChassisBounds(chassis: readonly ChassisSubmodelPlacement[]): {
  length: number;
  width: number;
  height: number;
} {
  if (chassis.length === 0) {
    return { length: 0, width: 0, height: 0 };
  }

  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;

  const euler = new THREE.Euler();
  const quat = new THREE.Quaternion();
  const corner = new THREE.Vector3();

  for (const placement of chassis) {
    const submodel = requireSubmodel(
      placement.submodelId,
      `chassis placement "${placement.id}"`
    );
    const hx = submodel.dimensions.x / 2;
    const hy = submodel.dimensions.y / 2;
    const hz = submodel.dimensions.z / 2;

    if (placement.rotationDeg) {
      euler.set(
        placement.rotationDeg[0] * DEG_TO_RAD,
        placement.rotationDeg[1] * DEG_TO_RAD,
        placement.rotationDeg[2] * DEG_TO_RAD
      );
      quat.setFromEuler(euler);
    } else {
      quat.identity();
    }

    for (const sx of [-1, 1]) {
      for (const sy of [-1, 1]) {
        for (const sz of [-1, 1]) {
          corner.set(sx * hx, sy * hy, sz * hz).applyQuaternion(quat);
          const wx = placement.position[0] + corner.x;
          const wy = placement.position[1] + corner.y;
          const wz = placement.position[2] + corner.z;
          if (wx < minX) minX = wx;
          if (wx > maxX) maxX = wx;
          if (wy < minY) minY = wy;
          if (wy > maxY) maxY = wy;
          if (wz < minZ) minZ = wz;
          if (wz > maxZ) maxZ = wz;
        }
      }
    }
  }

  // Three.js X = length, Z = width, Y = height
  return {
    length: Math.round((maxX - minX) * 1000) / 1000,
    width: Math.round((maxZ - minZ) * 1000) / 1000,
    height: Math.round((maxY - minY) * 1000) / 1000,
  };
}

/**
 * Builds a Three.js group containing all rigidly attached chassis submodels
 * in the robot body frame (Three.js Y-up, studs).
 */
export function buildChassisAssemblyGroup(
  assembly: RobotAssembly
): THREE.Group {
  const group = new THREE.Group();
  group.name = `${assembly.id}-chassis`;

  for (const placement of assembly.chassis) {
    const submodel = requireSubmodel(
      placement.submodelId,
      `chassis placement "${placement.id}"`
    );
    const instance = submodel.buildMesh();
    instance.name = placement.id;
    instance.position.set(
      placement.position[0],
      placement.position[1],
      placement.position[2]
    );

    if (placement.rotationDeg) {
      instance.rotation.set(
        placement.rotationDeg[0] * DEG_TO_RAD,
        placement.rotationDeg[1] * DEG_TO_RAD,
        placement.rotationDeg[2] * DEG_TO_RAD
      );
    }

    const showFrame = placement.showFrame ?? false;
    instance.traverse((obj) => {
      if (obj.userData.isFrame) {
        obj.visible = showFrame;
      }
    });

    group.add(instance);
  }

  return group;
}

/**
 * Builds a single submodel instance for a leg rigid body (e.g. hip or worm slider),
 * hiding the translucent bounding frame by default.
 */
export function buildAssemblySubmodelInstance(
  submodelId: string,
  instanceName: string,
  showFrame = false
): THREE.Group {
  const submodel = requireSubmodel(
    submodelId,
    `assembly node "${instanceName}"`
  );
  const group = submodel.buildMesh();
  group.name = instanceName;
  group.traverse((obj) => {
    if (obj.userData.isFrame) {
      obj.visible = showFrame;
    }
  });
  return group;
}

/**
 * Derives the kinematic `RobotConfig` directly from a `RobotAssembly` and its
 * submodels' anchors so physical placement and kinematics share one source of truth.
 */
export function deriveRobotConfig(assembly: RobotAssembly): RobotConfig {
  const bounds = computeChassisBounds(assembly.chassis);
  const hipSubmodel = requireSubmodel(
    assembly.leg.hipSubmodelId,
    `assembly "${assembly.id}" leg hip`
  );
  // Validate that the slider submodel exists as well.
  requireSubmodel(
    assembly.leg.sliderSubmodelId,
    `assembly "${assembly.id}" leg slider`
  );

  const turntableRear = getSubmodelAnchor(
    hipSubmodel,
    assembly.leg.hipAnchors.turntableRear
  );
  const turntableFront = getSubmodelAnchor(
    hipSubmodel,
    assembly.leg.hipAnchors.turntableFront
  );
  const centerPivot = getSubmodelAnchor(
    hipSubmodel,
    assembly.leg.hipAnchors.centerPivot
  );

  const railLength = distanceBetweenTuples(
    turntableRear.position,
    turntableFront.position
  );

  const mounts = {} as Record<LegId, LegMountConfig>;
  for (const id of LEG_IDS) {
    const mount = assembly.mounts[id];
    mounts[id] = {
      id,
      position: threeToRobotVec3(mount.position),
      orientation: mount.orientation ?? { roll: 0, pitch: 0, yaw: 0 },
      side: mount.side,
      invertHip: mount.invertHip,
      invertRearSlider: mount.invertRearSlider,
      invertFrontSlider: mount.invertFrontSlider,
    };
  }

  return {
    body: {
      length: bounds.length,
      width: bounds.width,
      height: bounds.height,
      nominalHeight: assembly.stance.nominalHeight,
      nominalStanceOutward: assembly.stance.nominalStanceOutward,
      nominalStanceForeAft: assembly.stance.nominalStanceForeAft,
    },
    leg: {
      railLength,
      railVerticalOffset: assembly.leg.railVerticalOffset,
      railLateralOffset: assembly.leg.railLateralOffset,
      centerPivotVerticalOffset: centerPivot.position[1],
      linkLength: assembly.leg.linkLength,
      couplerWidth: assembly.leg.couplerWidth,
      tireOffset: assembly.leg.tireOffset,
      tireRadius: assembly.leg.tireRadius,
      tireWidth: assembly.leg.tireWidth,
      turntableRadius: assembly.leg.turntableRadius,
      rearSliderRange: assembly.leg.rearSliderRange,
      frontSliderRange: assembly.leg.frontSliderRange,
      minSliderSeparation: assembly.leg.minSliderSeparation,
      hipRollRangeDeg: assembly.leg.hipRollRangeDeg,
    },
    drive: assembly.drive,
    mounts,
  };
}
