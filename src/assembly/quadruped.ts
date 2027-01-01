import type * as THREE from "three";

import type { ActuatorRole, HubId } from "@/hubs";
import { WORM_LENGTH_STUDS, WORM_SLIDER_THICKNESS_STUDS } from "@/parts";
import type { LegId, RobotConfig } from "@/robot";
import { getSubmodelById } from "@/submodels";

import { deriveRobotConfig } from "./builder";
import type { RobotAssembly } from "./types";

export interface ChassisPartTarget {
  readonly chassisId: string;
  readonly partLabel: string;
}

const HUB_CHASSIS_TARGETS: Record<HubId, ChassisPartTarget> = {
  front: { chassisId: "front-hub", partLabel: "hub" },
  rear: { chassisId: "rear-hub", partLabel: "hub" },
};

const ACTUATOR_CHASSIS_TARGETS: Record<
  LegId,
  Record<ActuatorRole, ChassisPartTarget>
> = {
  FL: {
    hip: { chassisId: "medium-motor-2", partLabel: "motor" },
    rearSlider: {
      chassisId: "large-motors-middle",
      partLabel: "motor-front-left",
    },
    frontSlider: { chassisId: "large-motors-front", partLabel: "motor-right" },
  },
  FR: {
    hip: { chassisId: "medium-motor-1", partLabel: "motor" },
    rearSlider: {
      chassisId: "large-motors-middle",
      partLabel: "motor-front-right",
    },
    frontSlider: { chassisId: "large-motors-front", partLabel: "motor-left" },
  },
  RL: {
    hip: { chassisId: "medium-motor-4", partLabel: "motor" },
    rearSlider: { chassisId: "large-motors-rear", partLabel: "motor-left" },
    frontSlider: {
      chassisId: "large-motors-middle",
      partLabel: "motor-rear-left",
    },
  },
  RR: {
    hip: { chassisId: "medium-motor-3", partLabel: "motor" },
    rearSlider: { chassisId: "large-motors-rear", partLabel: "motor-right" },
    frontSlider: {
      chassisId: "large-motors-middle",
      partLabel: "motor-rear-right",
    },
  },
};

export function getHubChassisPartTarget(hubId: HubId): ChassisPartTarget {
  return HUB_CHASSIS_TARGETS[hubId];
}

export function getHubDisplayYawDeg(
  hubId: HubId,
  assembly: RobotAssembly = QUADRUPED_ASSEMBLY
): number {
  const target = HUB_CHASSIS_TARGETS[hubId];
  const chassisEntry = assembly.chassis.find(
    (entry) => entry.id === target.chassisId
  );
  if (!chassisEntry) return 0;
  const submodel = getSubmodelById(chassisEntry.submodelId);
  const partEntry = submodel?.parts.find(
    (part) => part.label === target.partLabel
  );
  return (
    (chassisEntry.rotationDeg?.[1] ?? 0) + (partEntry?.rotationDeg?.[1] ?? 0)
  );
}

export function getActuatorChassisPartTarget(
  legId: LegId,
  role: ActuatorRole
): ChassisPartTarget {
  return ACTUATOR_CHASSIS_TARGETS[legId][role];
}

export function resolveChassisPartObject(
  root: THREE.Object3D,
  target: ChassisPartTarget
): THREE.Object3D | null {
  const chassisNode = root.getObjectByName(target.chassisId);
  if (!chassisNode) return null;
  return chassisNode.getObjectByName(target.partLabel) ?? null;
}

/**
 * Physical assembly of the LEGO quadruped in body-local Three.js Y-up
 * coordinates (studs: +X forward, +Y up, -Z left, +Z right).
 *
 * Chassis placement:
 * - `large-motors-middle` sits at the center (X in [-4.5, 4.5], Z in [-13.5, 13.5]),
 *   with 4 motor outputs at X = ±4, Z = ±11 driving the inner worm screws of all 4 legs.
 * - `large-motors-front` and `large-motors-rear` sit at X = ±26 (inward faces at X = ±23.5),
 *   with outputs at X = ±24, Z = ±11 driving the outer worm screws.
 * - The 4 `hip` submodels (19 studs long) span the 19-stud bays between X = ±4.5 and X = ±23.5,
 *   centered at X = ±14, Z = ±11.
 * - `front-hub` and `rear-hub` sit in the 13-stud center bays between the left and right hips.
 * - Four `medium-motor` submodels sit above the chassis to drive the 60T hip turntables.
 */
export const QUADRUPED_ASSEMBLY: RobotAssembly = {
  id: "lego-quadruped",
  chassis: [
    {
      id: "large-motors-middle",
      submodelId: "large-motors-middle",
      position: [0, 0, 0],
    },
    {
      id: "large-motors-front",
      submodelId: "large-motors-end",
      position: [26, 0, 0],
      rotationDeg: [0, 180, 0],
    },
    {
      id: "large-motors-rear",
      submodelId: "large-motors-end",
      position: [-26, 0, 0],
    },
    {
      id: "front-hub",
      submodelId: "front-hub",
      position: [14, 0.5, 0],
    },
    {
      id: "rear-hub",
      submodelId: "rear-hub",
      position: [-14, 0.5, 0],
    },
    {
      id: "medium-motor-1",
      submodelId: "medium-motor",
      position: [21, 0, 0],
    },
    {
      id: "medium-motor-2",
      submodelId: "medium-motor",
      position: [7, 0, 0],
      rotationDeg: [0, 180, 0],
    },
    {
      id: "medium-motor-3",
      submodelId: "medium-motor",
      position: [-7, 0, 0],
    },
    {
      id: "medium-motor-4",
      submodelId: "medium-motor",
      position: [-21, 0, 0],
      rotationDeg: [0, 180, 0],
    },
  ],
  leg: {
    hipSubmodelId: "hip",
    hipAnchors: {
      turntableRear: "turntableRear",
      turntableFront: "turntableFront",
      centerPivot: "centerPivot",
      rearWormCenter: "rearWormCenter",
      frontWormCenter: "frontWormCenter",
    },
    sliderSubmodelId: "worm-slider",
    rearSliderRotationDeg: [0, 180, 0],
    sliderGuideSubmodelId: "slider-guide",
    sliderGuidePivotAnchor: "topPivot",
    rearLinkSubmodelId: "leg-link",
    frontLinkSubmodelId: "leg-link",
    footSubmodelId: "foot",
    footCouplerAnchor: "topCenter",
    railVerticalOffset: -1,
    railLateralOffset: 0,
    linkLength: 8,
    couplerWidth: 2,
    tireOffset: 3.0,
    tireRadius: 0.875,
    tireWidth: 1.75,
    turntableRadius: 3.75,
    wormLength: WORM_LENGTH_STUDS,
    sliderThickness: WORM_SLIDER_THICKNESS_STUDS,
    hipRollRangeDeg: [-30, 30],
  },
  mounts: {
    // Rear slider motors point +X into the hip, front slider motors point -X into the hip.
    // With right-handed worm screws, positive (CW) motor rotation pushes every slider inward
    // away from its motor, so front sliders (+X = outward) are inverted relative to +X.
    FL: {
      id: "FL",
      position: [14, 0, -11],
      side: 1,
      invertHip: false,
      invertRearSlider: false,
      invertFrontSlider: true,
    },
    FR: {
      id: "FR",
      position: [14, 0, 11],
      side: -1,
      invertHip: true,
      invertRearSlider: false,
      invertFrontSlider: true,
    },
    RL: {
      id: "RL",
      position: [-14, 0, -11],
      side: 1,
      invertHip: false,
      invertRearSlider: false,
      invertFrontSlider: true,
    },
    RR: {
      id: "RR",
      position: [-14, 0, 11],
      side: -1,
      invertHip: true,
      invertRearSlider: false,
      invertFrontSlider: true,
    },
  },
  stance: {
    nominalStanceOutward: 0,
    nominalStanceForeAft: 0,
  },
  drive: {
    // 12T gear driving the 60T hip turntable (5:1 reduction).
    // Capped below hardware max so pure lateral sway doesn't fling the chassis.
    hip: {
      gears: [[12, 60]],
      maxMotorSpeedDegPerSec: 260,
    },
    // Direct-drive 6L 4-start worm screw (#73763): 1-stud thread pitch × 4 starts = 4 studs/rev
    // (5 studs of travel across the 6L screw = 1.25 rev = 450°)
    wormSlider: {
      gears: [],
      leadStudsPerRev: 4,
    },
  },
};

/**
 * Default LEGO quadruped kinematic configuration, derived directly from the
 * physical submodel assembly (`QUADRUPED_ASSEMBLY`).
 */
export const DEFAULT_ROBOT_CONFIG: RobotConfig =
  deriveRobotConfig(QUADRUPED_ASSEMBLY);
