import { LegPose } from "../poses/leg-pose";
import { Pose } from "../poses/pose2";
import {
  hipAbductionRange,
  hipFlexionRange,
  kneeFlexionRange,
  hipAbductionMotorMaxSpeed,
  hipFlexionMotorMaxSpeed,
  kneeMotorMaxSpeed,
} from "./config2";

export function solveTransitionDuration(startPose: Pose, endPose: Pose): number {
  const maxHipAbductionDelta = maxDelta(startPose, endPose, hipAbductionDelta);
  const maxHipFlexionDelta = maxDelta(startPose, endPose, hipFlexionDelta);
  const maxKneeFlexionDelta = maxDelta(startPose, endPose, kneeFlexionDelta);

  const hipAbductionDuration = (hipAbductionRange * (maxHipAbductionDelta / 200)) / hipAbductionMotorMaxSpeed;
  const hipFlexionDuration = (hipFlexionRange * (maxHipFlexionDelta / 200)) / hipFlexionMotorMaxSpeed;
  const kneeFlexionDuration = (kneeFlexionRange * (maxKneeFlexionDelta / 200)) / kneeMotorMaxSpeed;

  return 1000 * Math.max(hipAbductionDuration, hipFlexionDuration, kneeFlexionDuration);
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
