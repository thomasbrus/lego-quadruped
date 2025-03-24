import { degToRad } from "three/src/math/MathUtils.js";
import { LimbPose } from "../poses/limb-pose";
import { Pose } from "../poses/pose";
import { hipMotorMaxSpeed, shoulderMotorMaxSpeed } from "./config";
import { hipAngleFromPercentage, shoulderAngleFromPercentage } from "./utils";

export function solveTransitionDuration(startPose: Pose, endPose: Pose): number {
  const maxShoulderDelta = Math.max(...shoulderDeltas(startPose, endPose));
  const maxHipDelta = Math.max(...hipDeltas(startPose, endPose));

  const minShoulderDuration = shoulderAngleFromPercentage(maxShoulderDelta) / degToRad(shoulderMotorMaxSpeed);
  const minHipDuration = hipAngleFromPercentage(maxHipDelta) / degToRad(hipMotorMaxSpeed);

  return 1000 * Math.max(minShoulderDuration, minHipDuration);
}

function shoulderDeltas(startPose: Pose, endPose: Pose): number[] {
  return startPose.limbPoses.map((limbPose, index) => {
    const endLimbPose = endPose.limbPoses[index];
    return shoulderDelta(limbPose, endLimbPose);
  });
}
function hipDeltas(startPose: Pose, endPose: Pose): number[] {
  return startPose.limbPoses.map((limbPose, index) => {
    const endLimbPose = endPose.limbPoses[index];
    return Math.max(leftHipDelta(limbPose, endLimbPose), rightHipDelta(limbPose, endLimbPose));
  });
}

function shoulderDelta(limbPose1: LimbPose, limbPose2: LimbPose): number {
  return Math.abs(limbPose1.shoulderAngle - limbPose2.shoulderAngle);
}

function leftHipDelta(limbPose1: LimbPose, limbPose2: LimbPose): number {
  return Math.abs(limbPose1.leftHipAngle - limbPose2.leftHipAngle);
}

function rightHipDelta(limbPose1: LimbPose, limbPose2: LimbPose): number {
  return Math.abs(limbPose1.rightHipAngle - limbPose2.rightHipAngle);
}
