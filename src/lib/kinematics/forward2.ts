import { Vector3, Matrix4 } from "three";
import { LegPose } from "../poses/leg-pose";
import { getPosition } from "./utils";
import { Pose } from "../poses/pose2";
import { hipAbductionFrames, hipFlexionFrames, kneeFlexionFrames, legFrames } from "./config2";
import { hipAbductionAngleFromPercentage, hipFlexionAngleFromPercentage, kneeFlexionAngleFromPercentage } from "./utils2";

export class ForwardKinematicsError extends Error {}

function bodyLegMatrix(index: number): Matrix4 {
  return legFrames[index].toMatrix();
}

function legFootMatrix(index: number, legPose: LegPose): Matrix4 {
  const hipAbductionMatrix = hipAbductionFrames[index]
    .withRelativeAngle(hipAbductionAngleFromPercentage(legPose.hipAbductionAngle))
    .toMatrix();
  const hipFlexionMatrix = hipFlexionFrames[index].withRelativeAngle(hipFlexionAngleFromPercentage(legPose.hipFlexionAngle)).toMatrix();
  const kneeFlexionMatrix = kneeFlexionFrames[index].withRelativeAngle(kneeFlexionAngleFromPercentage(legPose.kneeFlexionAngle)).toMatrix();

  return hipAbductionMatrix.multiply(hipFlexionMatrix).multiply(kneeFlexionMatrix);
}

export function legForwardKinematics(index: number, legPose: LegPose): Vector3 {
  return getPosition(bodyLegMatrix(index).multiply(legFootMatrix(index, legPose)));
}

export function forwardKinematics(pose: Pose): Vector3[] {
  return [0, 1, 2, 3].map((index) => legForwardKinematics(index, pose.legPoses[index]));
}

export function endEffectorsCenter(endEffectorPositions: Vector3[]): Vector3 {
  const center = new Vector3(0, 0, 0);

  for (const position of endEffectorPositions) {
    center.add(position);
  }

  center.divideScalar(endEffectorPositions.length);

  return center;
}
