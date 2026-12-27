import type { RobotConfig } from "./types";

/**
 * Default LEGO quadruped dimensions in LEGO studs (1 stud = 8 mm).
 *
 * Edit these values directly as you measure your physical build — both the
 * kinematics solver and the Three.js schematic update from this config.
 */
export const DEFAULT_ROBOT_CONFIG: RobotConfig = {
  body: {
    length: 28,
    width: 14,
    height: 6,
    nominalHeight: 14.5,
    nominalStanceOutward: 0,
    nominalStanceForeAft: 0,
  },
  leg: {
    railLength: 18,
    railVerticalOffset: 0,
    railLateralOffset: 0,
    centerPivotVerticalOffset: 0,
    linkLength: 11,
    couplerWidth: 2,
    tireOffset: 2.5,
    tireRadius: 2.25,
    tireWidth: 1.75,
    turntableRadius: 2.25,
    rearSliderRange: [-8.5, -1.25],
    frontSliderRange: [1.25, 8.5],
    minSliderSeparation: 2.5,
    hipRollRangeDeg: [-35, 35],
  },
  drive: {
    // Standard LEGO worm gear on a Technic rack moves ~0.393 studs (pi mm) per rev
    wormStudsPerMotorRev: 0.393,
    // 12-tooth bevel driving a 56-tooth turntable (adjust to match your gearing)
    hipTurntableGearRatio: 56 / 12,
  },
  mounts: {
    FL: {
      id: "FL",
      position: { x: 11, y: 8.5, z: 0 },
      orientation: { roll: 0, pitch: 0, yaw: 0 },
      side: 1,
      invertHip: false,
      invertRearSlider: false,
      invertFrontSlider: false,
    },
    FR: {
      id: "FR",
      position: { x: 11, y: -8.5, z: 0 },
      orientation: { roll: 0, pitch: 0, yaw: 0 },
      side: -1,
      invertHip: true,
      invertRearSlider: false,
      invertFrontSlider: false,
    },
    RL: {
      id: "RL",
      position: { x: -11, y: 8.5, z: 0 },
      orientation: { roll: 0, pitch: 0, yaw: 0 },
      side: 1,
      invertHip: false,
      invertRearSlider: false,
      invertFrontSlider: false,
    },
    RR: {
      id: "RR",
      position: { x: -11, y: -8.5, z: 0 },
      orientation: { roll: 0, pitch: 0, yaw: 0 },
      side: -1,
      invertHip: true,
      invertRearSlider: false,
      invertFrontSlider: false,
    },
  },
};
