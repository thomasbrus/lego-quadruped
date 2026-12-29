import {
  LEGO_DEVICE_TYPE_ID,
  type SimulatedMotorMechanicalLimits,
} from "pybricks-direct";

import {
  LEG_IDS,
  clamp,
  clampSliders,
  computeHipSliderCouplingDeg,
  jointsToMotorAngles,
  linearOutputToMotorDeg,
  motorAnglesToJoints,
  rotaryOutputToMotorDeg,
  type LegId,
  type LegMotorAngles,
  type RobotConfig,
} from "@/robot";

import {
  getActuatorMotorSize,
  type ActuatorRole,
  type MotorSize,
} from "./mapping";

export type SliderHomingStatus = "unhomed" | "homing" | "homed" | "error";

export type MotorDeviceMatch = "match" | "mismatch" | "missing" | "unknown";

export interface ImuTareOffset {
  readonly pitchDeg: number;
  readonly rollDeg: number;
}

export type ImuZeroResult =
  | { readonly ok: true }
  | { readonly ok: false; readonly reason: "no-imu" | "tilt-too-large" };

/**
 * Maximum raw pitch/roll (degrees) allowed when zeroing the IMU so an upside-down
 * or heavily tilted robot cannot be tared as level.
 */
export const MAX_IMU_TARE_RAW_TILT_DEG = 15;

export interface ActuatorCalibrationSpec {
  readonly minAngleDeg: number;
  readonly maxAngleDeg: number;
  /** Motor shaft angle (deg) at the collapsed (outer) rail stop for sliders. */
  readonly collapseStopAngleDeg: number | null;
  /** Signed direction (+1 or -1) to drive a slider motor toward its collapsed stop. */
  readonly collapseDirection: 1 | -1 | null;
  /**
   * Signed motor direction (+1 or -1) that moves the actuator outward:
   * - sliders: toward the outer (collapsed) rail stop
   * - hips: tilting the leg away from the body centerline
   */
  readonly outwardDirection: 1 | -1;
}

const MEDIUM_MOTOR_DEVICE_IDS = new Set<number>([
  LEGO_DEVICE_TYPE_ID.SPIKE_M_MOTOR,
  LEGO_DEVICE_TYPE_ID.TECHNIC_M_ANGULAR_MOTOR,
  LEGO_DEVICE_TYPE_ID.LPF2_MMOTOR,
]);

const LARGE_MOTOR_DEVICE_IDS = new Set<number>([
  LEGO_DEVICE_TYPE_ID.TECHNIC_L_MOTOR,
  LEGO_DEVICE_TYPE_ID.SPIKE_L_MOTOR,
  LEGO_DEVICE_TYPE_ID.TECHNIC_L_ANGULAR_MOTOR,
  LEGO_DEVICE_TYPE_ID.TECHNIC_XL_MOTOR,
]);

export function getSimulatedDeviceIdForRole(role: ActuatorRole): number {
  return getActuatorMotorSize(role) === "medium"
    ? LEGO_DEVICE_TYPE_ID.SPIKE_M_MOTOR
    : LEGO_DEVICE_TYPE_ID.TECHNIC_L_MOTOR;
}

export function checkMotorDeviceMatch(
  expectedSize: MotorSize,
  hubConnected: boolean,
  hasMotorOnPort: boolean,
  deviceId: number | undefined
): MotorDeviceMatch {
  if (!hubConnected) {
    return "unknown";
  }
  if (!hasMotorOnPort) {
    return "missing";
  }
  if (deviceId === undefined) {
    return "unknown";
  }
  const allowed =
    expectedSize === "medium"
      ? MEDIUM_MOTOR_DEVICE_IDS
      : LARGE_MOTOR_DEVICE_IDS;
  return allowed.has(deviceId) ? "match" : "mismatch";
}

export function getActuatorCalibrationSpec(
  config: RobotConfig,
  legId: LegId,
  role: ActuatorRole,
  hipRollDeg = 0
): ActuatorCalibrationSpec {
  const mount = config.mounts[legId];

  if (role === "hip") {
    const sign = mount.invertHip ? -1 : 1;
    const a = rotaryOutputToMotorDeg(
      config.leg.hipRollRangeDeg[0],
      config.drive.hip
    );
    const b = rotaryOutputToMotorDeg(
      config.leg.hipRollRangeDeg[1],
      config.drive.hip
    );
    const angleA = a * sign;
    const angleB = b * sign;
    // Positive hipRollDeg moves the foot toward +Y (left = outward for side +1, inward for side -1).
    const outwardDirection: 1 | -1 = mount.side * sign > 0 ? 1 : -1;
    return {
      minAngleDeg: Math.round(Math.min(angleA, angleB)),
      maxAngleDeg: Math.round(Math.max(angleA, angleB)),
      collapseStopAngleDeg: null,
      collapseDirection: null,
      outwardDirection,
    };
  }

  const isRear = role === "rearSlider";
  const sign = (isRear ? mount.invertRearSlider : mount.invertFrontSlider)
    ? -1
    : 1;
  const [rangeMin, rangeMax] = isRear
    ? config.leg.rearSliderRange
    : config.leg.frontSliderRange;
  const hipCouplingDeg = computeHipSliderCouplingDeg(hipRollDeg, config.drive);

  const angleMin =
    (linearOutputToMotorDeg(rangeMin, config.drive.wormSlider) -
      hipCouplingDeg) *
    sign;
  const angleMax =
    (linearOutputToMotorDeg(rangeMax, config.drive.wormSlider) -
      hipCouplingDeg) *
    sign;

  // Collapsing a leg moves both sliders outward: rearSlider toward rangeMin,
  // frontSlider toward rangeMax.
  const collapseJoint = isRear ? rangeMin : rangeMax;
  const collapseStopAngleDeg = Math.round(
    (linearOutputToMotorDeg(collapseJoint, config.drive.wormSlider) -
      hipCouplingDeg) *
      sign
  );
  const collapseDirection: 1 | -1 = isRear
    ? sign > 0
      ? -1
      : 1
    : sign > 0
      ? 1
      : -1;

  return {
    minAngleDeg: Math.round(Math.min(angleMin, angleMax)),
    maxAngleDeg: Math.round(Math.max(angleMin, angleMax)),
    collapseStopAngleDeg,
    collapseDirection,
    outwardDirection: collapseDirection,
  };
}

export function toSimulatedMechanicalLimits(
  spec: ActuatorCalibrationSpec
): SimulatedMotorMechanicalLimits {
  return {
    minAngle: spec.minAngleDeg,
    maxAngle: spec.maxAngleDeg,
  };
}

/**
 * Returns static simulated mechanical limits spanning the full reachable motor
 * shaft range across the hip roll envelope (accounting for hip-slider coupling).
 */
export function getSimulatedMechanicalLimits(
  config: RobotConfig,
  legId: LegId,
  role: ActuatorRole
): SimulatedMotorMechanicalLimits {
  if (role === "hip") {
    return toSimulatedMechanicalLimits(
      getActuatorCalibrationSpec(config, legId, role)
    );
  }
  const [hipMin, hipMax] = config.leg.hipRollRangeDeg;
  const atMinHip = getActuatorCalibrationSpec(config, legId, role, hipMin);
  const atMaxHip = getActuatorCalibrationSpec(config, legId, role, hipMax);
  return {
    minAngle: Math.min(atMinHip.minAngleDeg, atMaxHip.minAngleDeg),
    maxAngle: Math.max(atMinHip.maxAngleDeg, atMaxHip.maxAngleDeg),
  };
}

/**
 * Clamps all 12 motor target angles to their soft limits (accounting for
 * hip-slider coupling at the clamped target hip roll and minimum slider
 * separation) so no commanded pose can overdrive a mechanical endstop.
 */
export function clampMotorsToSoftLimits(
  config: RobotConfig,
  targetMotorsByLeg: Record<LegId, LegMotorAngles>
): Record<LegId, LegMotorAngles> {
  const clamped = {} as Record<LegId, LegMotorAngles>;

  for (const legId of LEG_IDS) {
    const raw = targetMotorsByLeg[legId];
    const hipSpec = getActuatorCalibrationSpec(config, legId, "hip");
    const hipDeg = clamp(raw.hipDeg, hipSpec.minAngleDeg, hipSpec.maxAngleDeg);

    const mount = config.mounts[legId];
    const targetHipRollDeg = motorAnglesToJoints(
      { ...raw, hipDeg },
      config.drive,
      mount
    ).hipRollDeg;

    const rearSpec = getActuatorCalibrationSpec(
      config,
      legId,
      "rearSlider",
      targetHipRollDeg
    );
    const frontSpec = getActuatorCalibrationSpec(
      config,
      legId,
      "frontSlider",
      targetHipRollDeg
    );

    let rearSliderDeg = clamp(
      raw.rearSliderDeg,
      rearSpec.minAngleDeg,
      rearSpec.maxAngleDeg
    );
    let frontSliderDeg = clamp(
      raw.frontSliderDeg,
      frontSpec.minAngleDeg,
      frontSpec.maxAngleDeg
    );

    const joints = motorAnglesToJoints(
      { hipDeg, rearSliderDeg, frontSliderDeg },
      config.drive,
      mount
    );
    if (
      joints.frontSlider - joints.rearSlider <
      config.leg.minSliderSeparation
    ) {
      const [safeRear, safeFront] = clampSliders(
        joints.rearSlider,
        joints.frontSlider,
        config.leg
      );
      const safeMotors = jointsToMotorAngles(
        {
          hipRollDeg: targetHipRollDeg,
          rearSlider: safeRear,
          frontSlider: safeFront,
        },
        config.drive,
        mount
      );
      rearSliderDeg = clamp(
        safeMotors.rearSliderDeg,
        rearSpec.minAngleDeg,
        rearSpec.maxAngleDeg
      );
      frontSliderDeg = clamp(
        safeMotors.frontSliderDeg,
        frontSpec.minAngleDeg,
        frontSpec.maxAngleDeg
      );
    }

    clamped[legId] = { hipDeg, rearSliderDeg, frontSliderDeg };
  }

  return clamped;
}
