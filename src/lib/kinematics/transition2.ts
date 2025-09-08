import { degToRad } from "three/src/math/MathUtils.js";
import { LegPose } from "../poses/leg-pose";
import { Pose } from "../poses/pose2";
import { hipAbductionMotorMaxSpeed, hipFlexionMotorMaxSpeed, kneeMotorMaxSpeed } from "./config2";
import { hipAbductionAngleFromPercentage, hipFlexionAngleFromPercentage, kneeFlexionAngleFromPercentage } from "./utils2";

export function solveTransitionDuration(startPose: Pose, endPose: Pose): number {
  const maxHipAbductionDelta = maxDelta(startPose, endPose, hipAbductionDelta);
  const maxHipFlexionDelta = maxDelta(startPose, endPose, hipFlexionDelta);
  const maxKneeFlexionDelta = maxDelta(startPose, endPose, kneeFlexionDelta);

  const minHipAbductionDuration = hipAbductionAngleFromPercentage(maxHipAbductionDelta) / degToRad(hipAbductionMotorMaxSpeed);
  const minHipFlexionDuration = hipFlexionAngleFromPercentage(maxHipFlexionDelta) / degToRad(hipFlexionMotorMaxSpeed);
  const minKneeFlexionDuration = kneeFlexionAngleFromPercentage(maxKneeFlexionDelta) / degToRad(kneeMotorMaxSpeed);

  return 1000 * Math.max(minHipAbductionDuration, minHipFlexionDuration, minKneeFlexionDuration);
}

function maxDelta(startPose: Pose, endPose: Pose, deltaFn: (legPose1: LegPose, legPose2: LegPose) => number): number {
  return Math.max(
    ...startPose.legPoses.map((legPose, index) => {
      const endLegPose = endPose.legPoses[index];
      return deltaFn(legPose, endLegPose);
    })
  );
}

function hipAbductionDelta(legPose1: LegPose, legPose2: LegPose): number {
  return Math.abs(legPose1.hipAbductionAngle - legPose2.hipAbductionAngle);
}

function hipFlexionDelta(legPose1: LegPose, legPose2: LegPose): number {
  return Math.abs(legPose1.hipFlexionAngle - legPose2.hipFlexionAngle);
}

function kneeFlexionDelta(legPose1: LegPose, legPose2: LegPose): number {
  return Math.abs(legPose1.kneeFlexionAngle - legPose2.kneeFlexionAngle);
}
