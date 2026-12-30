export type LegId = "FL" | "FR" | "RL" | "RR";

export const LEG_IDS: readonly LegId[] = ["FL", "FR", "RL", "RR"] as const;

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface Vec2 {
  u: number;
  v: number;
}

/** Euler angles in degrees (intrinsic ZYX: yaw -> pitch -> roll). */
export interface EulerDeg {
  roll: number;
  pitch: number;
  yaw: number;
}

/**
 * Physical dimensions of a single dual-worm-gear sliding-beam leg, in LEGO studs
 * (1 stud = 8 mm).
 */
export interface LegGeometryConfig {
  /** Total length of the worm-gear rail housing (studs), centered at u = 0. */
  railLength: number;
  /** Vertical offset of the slider rail from the turntable roll axis (studs). */
  railVerticalOffset: number;
  /** Lateral offset of the planar mechanism from the turntable roll axis (studs). */
  railLateralOffset: number;
  /** Vertical offset of the central rotating stability pivot (studs). */
  centerPivotVerticalOffset: number;
  /** Length of each of the two upper links connecting a slider to the bottom coupler (studs). */
  linkLength: number;
  /** Pin-to-pin width of the small bottom coupler link (studs). */
  couplerWidth: number;
  /** Distance along the sliding beam from the coupler center to the tire center (studs). */
  tireOffset: number;
  /** Radius of the balloon tire foot (studs). */
  tireRadius: number;
  /** Width of the balloon tire along its axle (studs, used for schematic rendering). */
  tireWidth: number;
  /** Radius of the hip roll turntables on both sides of the rail (studs, schematic). */
  turntableRadius: number;
  /** Minimum / maximum rear slider position along the rail (studs, negative side). */
  rearSliderRange: readonly [min: number, max: number];
  /** Minimum / maximum front slider position along the rail (studs, positive side). */
  frontSliderRange: readonly [min: number, max: number];
  /** Minimum allowed distance between the two sliders so they clear the center pivot (studs). */
  minSliderSeparation: number;
  /** Minimum / maximum hip roll angle (degrees). */
  hipRollRangeDeg: readonly [min: number, max: number];
}

/**
 * A single meshed gear stage ordered from driver to driven tooth counts
 * (e.g. `[12, 60]` for 12T -> 60T, or `[12, 20, 60]` with a 20T idler).
 */
export type GearStage = readonly [number, number, ...number[]];

export interface RotaryTransmission {
  /** Ordered compound gear stages from motor shaft to driven output. */
  gears: readonly GearStage[];
  /** Optional software cap on motor shaft speed (deg/s); omit to use full hardware limit. */
  maxMotorSpeedDegPerSec?: number;
}

export interface LinearTransmission extends RotaryTransmission {
  /** Linear output travel per full output-shaft revolution (studs / rev). */
  leadStudsPerRev: number;
}

export interface DriveConfig {
  /** Hip roll turntable transmission (e.g. 12T gear driving 60T turntable). */
  hip: RotaryTransmission;
  /** Worm-gear slider transmission (e.g. direct-drive 6L 4-start worm screw: 4 studs/rev). */
  wormSlider: LinearTransmission;
}

export interface LegMountConfig {
  id: LegId;
  /** Hip turntable center position relative to body center (studs). */
  position: Vec3;
  /** Leg frame orientation relative to body frame (degrees). */
  orientation: EulerDeg;
  /** Side sign (+1 for left legs, -1 for right legs) used for neutral stance & visuals. */
  side: 1 | -1;
  /** Motor direction sign overrides (+1 normal, -1 inverted). */
  invertHip: boolean;
  invertRearSlider: boolean;
  invertFrontSlider: boolean;
}

export interface BodyConfig {
  /** Default standing height of body center above ground z = 0 (studs). */
  nominalHeight: number;
  /** Default lateral foot stance offset relative to each hip mount (studs, outward from body). */
  nominalStanceOutward: number;
  /** Default fore-aft foot stance offset relative to each hip mount (studs). */
  nominalStanceForeAft: number;
}

export interface Vec2XY {
  x: number;
  y: number;
}

export interface RobotMassModel {
  /** Total chassis mass (grams). */
  chassisMassGrams: number;
  /** Chassis center of mass in body-local robot Z-up coordinates (studs). */
  chassisComBody: Vec3;
  /** Per-leg hip + guide mass (grams), concentrated at the hip center pivot. */
  hipMassGrams: number;
  /** Mass of a single worm slider carriage (grams). */
  sliderMassGrams: number;
  /** Mass of a single upper leg link (grams), concentrated at link midpoint. */
  linkMassGrams: number;
  /** Mass of the foot + tire + sliding beam assembly (grams), concentrated at tire center. */
  footMassGrams: number;
}

export interface RobotConfig {
  body: BodyConfig;
  leg: LegGeometryConfig;
  drive: DriveConfig;
  mounts: Record<LegId, LegMountConfig>;
  mass?: RobotMassModel;
}

/** Mechanical joint state of one leg (in studs & degrees). */
export interface LegJointState {
  /** Hip roll angle (degrees). */
  hipRollDeg: number;
  /** Rear slider position along rail (studs, negative side). */
  rearSlider: number;
  /** Front slider position along rail (studs, positive side). */
  frontSlider: number;
}

/** Motor shaft angles (degrees) corresponding to a LegJointState. */
export interface LegMotorAngles {
  hipDeg: number;
  rearSliderDeg: number;
  frontSliderDeg: number;
}

/**
 * Full 3D key points of a leg (in either leg-local frame or world frame),
 * used directly by the Three.js schematic renderer.
 */
export interface LegPoints {
  /** Hip mount origin (turntable center). */
  hipOrigin: Vec3;
  /** Rear and front ends of the linear rail (turntable centers on both sides). */
  railRearEnd: Vec3;
  railFrontEnd: Vec3;
  /** Center rotating stability pivot between the worm gears. */
  centerPivot: Vec3;
  /** Rear and front worm-gear slider carriage centers. */
  rearSlider: Vec3;
  frontSlider: Vec3;
  /** Bottom coupler outer pin holes connected to the upper links. */
  couplerRearPin: Vec3;
  couplerFrontPin: Vec3;
  /** Center of the small bottom coupler link (sliding beam passes through here). */
  couplerCenter: Vec3;
  /** Top tail of the sliding center beam extending through the center pivot. */
  beamTop: Vec3;
  /** Center of the balloon tire foot. */
  tireCenter: Vec3;
  /** Approximate ground contact point (tireCenter - R along world Z, or local down). */
  contactPoint: Vec3;
  /** Sliding beam tilt angle in the rolled leg plane (degrees). */
  beamTiltDeg: number;
}

export type LegLimitReason =
  | "hip_roll_limit"
  | "lateral_offset_unreachable"
  | "link_out_of_reach"
  | "rear_slider_limit"
  | "front_slider_limit"
  | "slider_collision";

export interface LegIkResult {
  reachable: boolean;
  reasons: LegLimitReason[];
  joints: LegJointState;
  motors: LegMotorAngles;
  /** Actual achieved tire center in leg-local frame (matches target when reachable). */
  achievedFootLocal: Vec3;
  /** Local key points from FK of the solved (possibly clamped) joints. */
  pointsLocal: LegPoints;
}

/** 6-DOF body pose in world frame (position in studs, orientation in degrees). */
export interface BodyPose {
  position: Vec3;
  orientation: EulerDeg;
}

export interface SolvedLegState {
  id: LegId;
  reachable: boolean;
  reasons: LegLimitReason[];
  joints: LegJointState;
  motors: LegMotorAngles;
  targetFootWorld: Vec3;
  achievedFootWorld: Vec3;
  pointsWorld: LegPoints;
}

export interface RobotPoseSolution {
  bodyPose: BodyPose;
  feasible: boolean;
  legs: Record<LegId, SolvedLegState>;
}
