import type { RobotAssembly } from "./types";

/**
 * Physical assembly of the LEGO quadruped in body-local Three.js Y-up
 * coordinates (studs: +X forward, +Y up, -Z left, +Z right).
 *
 * Chassis placement:
 * - `large-motors-middle` sits at the center (X in [-4.5, 4.5], Z in [-12.5, 12.5]),
 *   with 4 motor outputs at X = ±4, Z = ±10 driving the inner worm screws of all 4 legs.
 * - `large-motors-front` and `large-motors-rear` sit at X = ±26 (inward faces at X = ±23.5),
 *   with outputs at X = ±24, Z = ±10 driving the outer worm screws.
 * - The 4 `hip` submodels (19 studs long) span the 19-stud bays between X = ±4.5 and X = ±23.5,
 *   centered at X = ±14, Z = ±10.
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
      id: "medium-motor-fl",
      submodelId: "medium-motor",
      position: [20, 6, -7],
      rotationDeg: [0, 0, 0],
    },
    {
      id: "medium-motor-fr",
      submodelId: "medium-motor",
      position: [14, 6, 7],
      rotationDeg: [0, 180, 0],
    },
    {
      id: "medium-motor-rl",
      submodelId: "medium-motor",
      position: [-14, 6, -7],
      rotationDeg: [0, 0, 0],
    },
    {
      id: "medium-motor-rr",
      submodelId: "medium-motor",
      position: [-14, 6, 7],
      rotationDeg: [0, 180, 0],
    },
  ],
  leg: {
    hipSubmodelId: "hip",
    hipAnchors: {
      turntableRear: "turntableRear",
      turntableFront: "turntableFront",
      centerPivot: "centerPivot",
    },
    sliderSubmodelId: "worm-slider",
    rearSliderRotationDeg: [0, 180, 0],
    frontSliderRotationDeg: [0, 0, 0],
    railVerticalOffset: 0,
    railLateralOffset: 0,
    linkLength: 11,
    couplerWidth: 2,
    tireOffset: 2.5,
    tireRadius: 2.25,
    tireWidth: 1.75,
    turntableRadius: 3.75,
    rearSliderRange: [-8.5, -1.25],
    frontSliderRange: [1.25, 8.5],
    minSliderSeparation: 2.5,
    hipRollRangeDeg: [-35, 35],
  },
  mounts: {
    FL: {
      id: "FL",
      position: [14, 0, -10],
      side: 1,
      invertHip: false,
      invertRearSlider: false,
      invertFrontSlider: false,
    },
    FR: {
      id: "FR",
      position: [14, 0, 10],
      side: -1,
      invertHip: true,
      invertRearSlider: false,
      invertFrontSlider: false,
    },
    RL: {
      id: "RL",
      position: [-14, 0, -10],
      side: 1,
      invertHip: false,
      invertRearSlider: false,
      invertFrontSlider: false,
    },
    RR: {
      id: "RR",
      position: [-14, 0, 10],
      side: -1,
      invertHip: true,
      invertRearSlider: false,
      invertFrontSlider: false,
    },
  },
  stance: {
    nominalHeight: 14.5,
    nominalStanceOutward: 0,
    nominalStanceForeAft: 0,
  },
  drive: {
    // 6L worm screw (73763) has 1-stud axial pitch per revolution
    wormStudsPerMotorRev: 1,
    // 20T/12T gear stage into 60T turntable (adjust to match final gear train)
    hipTurntableGearRatio: 60 / 12,
  },
};
