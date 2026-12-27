import { WORM_LENGTH_STUDS, WORM_SLIDER_THICKNESS_STUDS } from "@/parts";

import type { RobotAssembly } from "./types";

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
      rotationDeg: [0, 90, 0],
    },
    {
      id: "large-motors-front",
      submodelId: "large-motors-end",
      position: [26, 0, 0],
      rotationDeg: [0, -90, 0],
    },
    {
      id: "large-motors-rear",
      submodelId: "large-motors-end",
      position: [-26, 0, 0],
      rotationDeg: [0, 90, 0],
    },
    {
      id: "front-hub",
      submodelId: "front-hub",
      position: [14, 0.5, 0],
      rotationDeg: [0, 90, 0],
    },
    {
      id: "rear-hub",
      submodelId: "rear-hub",
      position: [-14, 0.5, 0],
      rotationDeg: [0, 90, 0],
    },
    {
      id: "medium-motor-1",
      submodelId: "medium-motor",
      position: [21, 0, 0],
      rotationDeg: [0, 90, 0],
    },
    {
      id: "medium-motor-2",
      submodelId: "medium-motor",
      position: [7, 0, 0],
      rotationDeg: [0, -90, 0],
    },
    {
      id: "medium-motor-3",
      submodelId: "medium-motor",
      position: [-7, 0, 0],
      rotationDeg: [0, 90, 0],
    },
    {
      id: "medium-motor-4",
      submodelId: "medium-motor",
      position: [-21, 0, 0],
      rotationDeg: [0, -90, 0],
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
    frontSliderRotationDeg: [0, 0, 0],
    sliderGuideSubmodelId: "slider-guide",
    sliderGuideRotationDeg: [0, 90, 0],
    sliderGuidePivotAnchor: "topPivot",
    rearLinkSubmodelId: "leg",
    frontLinkSubmodelId: "leg",
    footSubmodelId: "foot",
    footRotationDeg: [0, 90, 0],
    footCouplerAnchor: "topCenter",
    railVerticalOffset: -1,
    railLateralOffset: 0,
    linkLength: 8,
    couplerWidth: 2,
    tireOffset: 3.25,
    tireRadius: 1.75,
    tireWidth: 3.5,
    turntableRadius: 3.75,
    wormLength: WORM_LENGTH_STUDS,
    sliderThickness: WORM_SLIDER_THICKNESS_STUDS,
    hipRollRangeDeg: [-35, 35],
  },
  mounts: {
    FL: {
      id: "FL",
      position: [14, 0, -11],
      side: 1,
      invertHip: false,
      invertRearSlider: false,
      invertFrontSlider: false,
    },
    FR: {
      id: "FR",
      position: [14, 0, 11],
      side: -1,
      invertHip: true,
      invertRearSlider: false,
      invertFrontSlider: false,
    },
    RL: {
      id: "RL",
      position: [-14, 0, -11],
      side: 1,
      invertHip: false,
      invertRearSlider: false,
      invertFrontSlider: false,
    },
    RR: {
      id: "RR",
      position: [-14, 0, 11],
      side: -1,
      invertHip: true,
      invertRearSlider: false,
      invertFrontSlider: false,
    },
  },
  stance: {
    nominalStanceOutward: 0,
    nominalStanceForeAft: 0,
  },
  drive: {
    // 12T gear driving the 60T hip turntable (5:1 reduction)
    hip: {
      gears: [[12, 60]],
    },
    // Direct-drive 6L 4-start worm screw (#73763): 1-stud thread pitch × 4 starts = 4 studs/rev
    // (5 studs of travel across the 6L screw = 1.25 rev = 450°)
    wormSlider: {
      gears: [],
      leadStudsPerRev: 4,
    },
  },
};
