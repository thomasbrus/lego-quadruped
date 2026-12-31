import { solveRobotBodyPose } from "./body-pose";
import { clamp, degToRad } from "./math";
import { analyzeRobotStability } from "./stability";
import {
  LEG_IDS,
  type BodyPose,
  type LegId,
  type RobotConfig,
  type RobotPoseSolution,
  type Vec2XY,
  type Vec3,
} from "./types";

export interface ImuTiltDeg {
  readonly pitchDeg: number;
  readonly rollDeg: number;
}

export interface BalanceConfig {
  /** Counter-tilt body pitch/roll to keep the chassis level against gravity. */
  readonly levelChassis: boolean;
  /** Shift body X/Y uphill to keep the gravity-projected CoM centered over the feet. */
  readonly shiftCom: boolean;
  /** Proportional step gain applied to measured residual IMU tilt per loop tick (0..1). */
  readonly tiltGain: number;
  /** Residual tilt deadband below which no orientation step is applied (degrees). */
  readonly tiltDeadbandDeg: number;
  /** Maximum chassis counter-tilt on either axis (degrees). */
  readonly maxTiltCorrectionDeg: number;
  /** Proportional gain applied to projected CoM XY offset (0..1). */
  readonly comGain: number;
  /** Projected CoM offset deadband below which no XY shift is applied (studs). */
  readonly comDeadbandStuds: number;
  /** Maximum horizontal body shift from the stance centroid (studs). */
  readonly maxComShiftStuds: number;
}

export const DEFAULT_BALANCE_CONFIG: BalanceConfig = {
  levelChassis: true,
  shiftCom: true,
  tiltGain: 0.45,
  tiltDeadbandDeg: 1.0,
  maxTiltCorrectionDeg: 12,
  comGain: 0.75,
  comDeadbandStuds: 0.15,
  maxComShiftStuds: 3.5,
};

export interface BalancePoseStepResult {
  readonly targetPose: BodyPose;
  readonly solution: RobotPoseSolution;
  readonly estimatedSurfaceTilt: ImuTiltDeg;
  readonly stabilityMarginStuds: number;
  readonly reachableFraction: number;
}

function applyDeadband(value: number, deadband: number): number {
  if (Math.abs(value) <= deadband) return 0;
  return Math.sign(value) * (Math.abs(value) - deadband);
}

/**
 * Computes the planar centroid of the 4 world foot positions.
 */
export function computeFootCentroidXY(worldFeet: Record<LegId, Vec3>): Vec2XY {
  let sumX = 0;
  let sumY = 0;
  for (const id of LEG_IDS) {
    sumX += worldFeet[id].x;
    sumY += worldFeet[id].y;
  }
  return {
    x: sumX / LEG_IDS.length,
    y: sumY / LEG_IDS.length,
  };
}

/**
 * Estimates the supporting surface (plank) pitch and roll by removing the
 * robot's own commanded chassis orientation from the measured IMU tilt.
 */
export function estimateSurfaceTiltDeg(
  measuredImu: ImuTiltDeg,
  currentBodyPose: BodyPose
): ImuTiltDeg {
  return {
    pitchDeg: measuredImu.pitchDeg - currentBodyPose.orientation.pitch,
    rollDeg: measuredImu.rollDeg - currentBodyPose.orientation.roll,
  };
}

/**
 * Computes one closed-loop balance step for a standing robot on a slowly
 * tilting surface:
 * - When `levelChassis` is enabled, incrementally counter-tilts body pitch/roll
 *   to drive residual IMU tilt toward zero without oscillating.
 * - When `shiftCom` is enabled, shifts body X/Y uphill so the gravity-projected
 *   center of mass stays centered over the support polygon centroid.
 * - If the ideal pose exceeds IK reach, smoothly scales the correction back to
 *   the largest feasible pose.
 */
export function computeBalancePoseStep(
  config: RobotConfig,
  currentPose: BodyPose,
  worldFeet: Record<LegId, Vec3>,
  measuredImu: ImuTiltDeg,
  targetHeight: number,
  balanceConfig: BalanceConfig = DEFAULT_BALANCE_CONFIG
): BalancePoseStepResult | null {
  const centroid = computeFootCentroidXY(worldFeet);
  const surfaceTilt = estimateSurfaceTiltDeg(measuredImu, currentPose);

  let desiredPitch = 0;
  let desiredRoll = 0;
  if (balanceConfig.levelChassis) {
    const pitchErr = applyDeadband(
      measuredImu.pitchDeg,
      balanceConfig.tiltDeadbandDeg
    );
    const rollErr = applyDeadband(
      measuredImu.rollDeg,
      balanceConfig.tiltDeadbandDeg
    );
    desiredPitch = clamp(
      currentPose.orientation.pitch - pitchErr * balanceConfig.tiltGain,
      -balanceConfig.maxTiltCorrectionDeg,
      balanceConfig.maxTiltCorrectionDeg
    );
    desiredRoll = clamp(
      currentPose.orientation.roll - rollErr * balanceConfig.tiltGain,
      -balanceConfig.maxTiltCorrectionDeg,
      balanceConfig.maxTiltCorrectionDeg
    );
  }

  let desiredX = centroid.x;
  let desiredY = centroid.y;
  if (balanceConfig.shiftCom) {
    // Project CoM at the desired orientation along the estimated plank gravity
    // vector so CoM centering works both when chassis leveling is on and off.
    const probePose: BodyPose = {
      position: { x: centroid.x, y: centroid.y, z: targetHeight },
      orientation: {
        roll: desiredRoll,
        pitch: desiredPitch,
        yaw: currentPose.orientation.yaw,
      },
    };
    const probeSol = solveRobotBodyPose(config, probePose, worldFeet);
    const probeStability = analyzeRobotStability(config, probeSol, {
      imu: surfaceTilt,
    });
    const comHeight = Math.max(0, probeStability.comWorld.z);
    // Gravity shifts the projected CoM by (+h*tan(pitch), -h*tan(roll));
    // counterbalance by shifting the body in the opposite direction.
    const rawShiftX =
      centroid.x -
      (probeStability.comWorld.x +
        comHeight * Math.tan(degToRad(surfaceTilt.pitchDeg)));
    const rawShiftY =
      centroid.y -
      (probeStability.comWorld.y -
        comHeight * Math.tan(degToRad(surfaceTilt.rollDeg)));

    const shiftX =
      applyDeadband(rawShiftX, balanceConfig.comDeadbandStuds) *
      balanceConfig.comGain;
    const shiftY =
      applyDeadband(rawShiftY, balanceConfig.comDeadbandStuds) *
      balanceConfig.comGain;

    const shiftMag = Math.hypot(shiftX, shiftY);
    const scale =
      shiftMag > balanceConfig.maxComShiftStuds
        ? balanceConfig.maxComShiftStuds / shiftMag
        : 1;

    desiredX = centroid.x + shiftX * scale;
    desiredY = centroid.y + shiftY * scale;
  }

  const basePose: BodyPose = {
    position: { x: centroid.x, y: centroid.y, z: targetHeight },
    orientation: { roll: 0, pitch: 0, yaw: currentPose.orientation.yaw },
  };

  for (const frac of [1, 0.85, 0.7, 0.55, 0.4, 0.25, 0.1, 0]) {
    const candidatePose: BodyPose = {
      position: {
        x: basePose.position.x + (desiredX - basePose.position.x) * frac,
        y: basePose.position.y + (desiredY - basePose.position.y) * frac,
        z: targetHeight,
      },
      orientation: {
        roll: desiredRoll * frac,
        pitch: desiredPitch * frac,
        yaw: currentPose.orientation.yaw,
      },
    };
    const solution = solveRobotBodyPose(config, candidatePose, worldFeet);
    if (solution.feasible) {
      const stability = analyzeRobotStability(config, solution, {
        imu: surfaceTilt,
      });
      return {
        targetPose: candidatePose,
        solution,
        estimatedSurfaceTilt: surfaceTilt,
        stabilityMarginStuds: stability.marginStuds,
        reachableFraction: frac,
      };
    }
  }

  return null;
}
