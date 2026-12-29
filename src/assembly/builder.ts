import * as THREE from "three";

import { getPartById } from "@/parts";
import { computeStandingHeightRange } from "@/robot/body-pose";
import {
  LEG_IDS,
  type LegId,
  type LegMountConfig,
  type RobotConfig,
  type RobotMassModel,
  type Vec3,
} from "@/robot/types";
import {
  getSubmodelById,
  type SubmodelAnchor,
  type SubmodelDefinition,
} from "@/submodels";

import type { RobotAssembly, Vec3Tuple } from "./types";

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

    group.add(instance);
  }

  return group;
}

/**
 * Builds a single submodel instance for a leg rigid body (e.g. hip or worm slider).
 */
export function buildAssemblySubmodelInstance(
  submodelId: string,
  instanceName: string
): THREE.Group {
  const submodel = requireSubmodel(
    submodelId,
    `assembly node "${instanceName}"`
  );
  const group = submodel.buildMesh();
  group.name = instanceName;
  return group;
}

function computeSubmodelMassAndLocalCom(submodel: SubmodelDefinition): {
  massGrams: number;
  comThree: THREE.Vector3;
} {
  let massGrams = 0;
  const weighted = new THREE.Vector3();

  for (const placement of submodel.parts) {
    const part = getPartById(placement.partId);
    const partMass = part?.massGrams ?? 0;
    if (partMass <= 0) continue;
    massGrams += partMass;
    weighted.x += placement.position[0] * partMass;
    weighted.y += placement.position[1] * partMass;
    weighted.z += placement.position[2] * partMass;
  }

  if (massGrams > 0) {
    weighted.divideScalar(massGrams);
  }
  return { massGrams, comThree: weighted };
}

function deriveRobotMassModel(assembly: RobotAssembly): RobotMassModel {
  let chassisMassGrams = 0;
  const chassisWeightedThree = new THREE.Vector3();

  for (const placement of assembly.chassis) {
    const submodel = requireSubmodel(
      placement.submodelId,
      `chassis placement "${placement.id}"`
    );
    const { massGrams, comThree } = computeSubmodelMassAndLocalCom(submodel);
    if (massGrams <= 0) continue;

    const worldComThree = comThree.clone();
    if (placement.rotationDeg) {
      const euler = new THREE.Euler(
        placement.rotationDeg[0] * DEG_TO_RAD,
        placement.rotationDeg[1] * DEG_TO_RAD,
        placement.rotationDeg[2] * DEG_TO_RAD
      );
      worldComThree.applyEuler(euler);
    }
    worldComThree.x += placement.position[0];
    worldComThree.y += placement.position[1];
    worldComThree.z += placement.position[2];

    chassisMassGrams += massGrams;
    chassisWeightedThree.addScaledVector(worldComThree, massGrams);
  }

  if (chassisMassGrams > 0) {
    chassisWeightedThree.divideScalar(chassisMassGrams);
  }

  const submodelMass = (id?: string): number =>
    id
      ? computeSubmodelMassAndLocalCom(
          requireSubmodel(id, `assembly "${assembly.id}" mass model`)
        ).massGrams
      : 0;

  return {
    chassisMassGrams,
    chassisComBody: threeToRobotVec3([
      chassisWeightedThree.x,
      chassisWeightedThree.y,
      chassisWeightedThree.z,
    ]),
    hipMassGrams:
      submodelMass(assembly.leg.hipSubmodelId) +
      submodelMass(assembly.leg.sliderGuideSubmodelId),
    sliderMassGrams: submodelMass(assembly.leg.sliderSubmodelId),
    linkMassGrams: submodelMass(assembly.leg.rearLinkSubmodelId),
    footMassGrams: submodelMass(assembly.leg.footSubmodelId),
  };
}

/**
 * Derives the kinematic `RobotConfig` directly from a `RobotAssembly` and its
 * submodels' anchors so physical placement and kinematics share one source of truth.
 */
export function deriveRobotConfig(assembly: RobotAssembly): RobotConfig {
  for (const placement of assembly.chassis) {
    requireSubmodel(
      placement.submodelId,
      `chassis placement "${placement.id}"`
    );
  }
  const hipSubmodel = requireSubmodel(
    assembly.leg.hipSubmodelId,
    `assembly "${assembly.id}" leg hip`
  );
  // Validate that all referenced leg submodels and anchors exist.
  requireSubmodel(
    assembly.leg.sliderSubmodelId,
    `assembly "${assembly.id}" leg slider`
  );
  if (assembly.leg.sliderGuideSubmodelId) {
    const guideSubmodel = requireSubmodel(
      assembly.leg.sliderGuideSubmodelId,
      `assembly "${assembly.id}" leg slider guide`
    );
    if (assembly.leg.sliderGuidePivotAnchor) {
      getSubmodelAnchor(guideSubmodel, assembly.leg.sliderGuidePivotAnchor);
    }
  }
  if (assembly.leg.rearLinkSubmodelId) {
    requireSubmodel(
      assembly.leg.rearLinkSubmodelId,
      `assembly "${assembly.id}" leg rear link`
    );
  }
  if (assembly.leg.frontLinkSubmodelId) {
    requireSubmodel(
      assembly.leg.frontLinkSubmodelId,
      `assembly "${assembly.id}" leg front link`
    );
  }
  if (assembly.leg.footSubmodelId) {
    const footSubmodel = requireSubmodel(
      assembly.leg.footSubmodelId,
      `assembly "${assembly.id}" leg foot`
    );
    if (assembly.leg.footCouplerAnchor) {
      getSubmodelAnchor(footSubmodel, assembly.leg.footCouplerAnchor);
    }
  }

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
  const rearWormCenter = getSubmodelAnchor(
    hipSubmodel,
    assembly.leg.hipAnchors.rearWormCenter
  );
  const frontWormCenter = getSubmodelAnchor(
    hipSubmodel,
    assembly.leg.hipAnchors.frontWormCenter
  );

  const railLength = distanceBetweenTuples(
    turntableRear.position,
    turntableFront.position
  );
  const halfSliderTravel = Math.max(
    0,
    (assembly.leg.wormLength - assembly.leg.sliderThickness) / 2
  );
  const rearSliderRange: readonly [number, number] = [
    rearWormCenter.position[0] - halfSliderTravel,
    rearWormCenter.position[0] + halfSliderTravel,
  ];
  const frontSliderRange: readonly [number, number] = [
    frontWormCenter.position[0] - halfSliderTravel,
    frontWormCenter.position[0] + halfSliderTravel,
  ];
  const minSliderSeparation = Math.max(
    0,
    frontSliderRange[0] - rearSliderRange[1]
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

  const config: RobotConfig = {
    body: {
      nominalHeight: assembly.stance.nominalHeight ?? 0,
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
      rearSliderRange,
      frontSliderRange,
      minSliderSeparation,
      hipRollRangeDeg: assembly.leg.hipRollRangeDeg,
    },
    drive: assembly.drive,
    mounts,
    mass: deriveRobotMassModel(assembly),
  };

  if (assembly.stance.nominalHeight === undefined) {
    const { min, max } = computeStandingHeightRange(config);
    config.body.nominalHeight = (min + max) / 2;
  }

  return config;
}

export type SubmodelAssemblySection = "chassis" | "leg";

export interface SubmodelUsage {
  section: SubmodelAssemblySection;
  count: number;
}

export function getSubmodelUsage(
  assembly: RobotAssembly,
  submodelId: string
): SubmodelUsage | null {
  const chassisCount = assembly.chassis.filter(
    (entry) => entry.submodelId === submodelId
  ).length;
  if (chassisCount > 0) {
    return { section: "chassis", count: chassisCount };
  }

  const { leg } = assembly;
  let perLegCount = 0;
  if (leg.hipSubmodelId === submodelId) perLegCount += 1;
  if (leg.sliderSubmodelId === submodelId) perLegCount += 2;
  if (leg.sliderGuideSubmodelId === submodelId) perLegCount += 1;
  if (leg.rearLinkSubmodelId === submodelId) perLegCount += 1;
  if (leg.frontLinkSubmodelId === submodelId) perLegCount += 1;
  if (leg.footSubmodelId === submodelId) perLegCount += 1;

  if (perLegCount > 0) {
    return { section: "leg", count: perLegCount * LEG_IDS.length };
  }

  return null;
}
