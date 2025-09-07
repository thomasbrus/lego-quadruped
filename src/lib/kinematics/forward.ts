import { Matrix4, Quaternion, Vector2, Vector3 } from "three";
import { degToRad } from "three/src/math/MathUtils.js";
import { circleIntersection, CircleIntersectionError } from "@/lib/geometry";
import { Pose } from "@/lib/poses/pose";
import { LimbPose } from "@/lib/poses/limb-pose";
import { getPosition, hipAngleFromPercentage, shoulderAngleFromPercentage } from "./utils";
import { hipAnchors, hipAxes, kneeAnchors, leftShinLength, rightShinLength, shoulderAnchors, shoulderAxis } from "./config";

export class ForwardKinematicsError extends Error {}

function makeJointMatrix(axis: Vector3, angle: number, translation: Vector3): Matrix4 {
  const quaternion = new Quaternion().setFromAxisAngle(axis, angle);
  const translationMatrix = new Matrix4().makeTranslation(translation.x, translation.y, translation.z);
  return new Matrix4().makeRotationFromQuaternion(quaternion).multiply(translationMatrix);
}

function bodyShoulderMatrix(shoulderIndex: number): Matrix4 {
  const shoulderAnchor = shoulderAnchors[shoulderIndex];
  return new Matrix4().makeTranslation(shoulderAnchor.x, shoulderAnchor.y, shoulderAnchor.z);
}

export function shoulderKneePosition(index: number, angle: number): Vector3 {
  const hipAnchor = hipAnchors[index];
  const shoulderHipPose = makeJointMatrix(shoulderAxis, 0, hipAnchor);
  const hipKneePose = makeJointMatrix(hipAxes[index], degToRad(45) + hipAngleFromPercentage(angle), kneeAnchors[index]);
  const shoulderKneePose = shoulderHipPose.multiply(hipKneePose);
  return getPosition(shoulderKneePose);
}

export function kneesAnklePosition(leftKneePosition: Vector3, rightKneePosition: Vector3): Vector2 {
  const v1 = new Vector2(leftKneePosition.z, leftKneePosition.y);
  const v2 = new Vector2(rightKneePosition.z, rightKneePosition.y);

  try {
    return circleIntersection(v1, leftShinLength, v2, rightShinLength);
  } catch (e) {
    if (e instanceof CircleIntersectionError) throw new ForwardKinematicsError(`Cannot solve ankle position: ${e.message}`);
    throw e;
  }
}

export function shoulderAnklePosition(limbPose: LimbPose): Vector3 {
  const leftKneePosition = shoulderKneePosition(0, limbPose.leftHipAngle);
  const rightKneePosition = shoulderKneePosition(1, limbPose.rightHipAngle);
  const position = kneesAnklePosition(leftKneePosition, rightKneePosition);
  return new Vector3(0, position.y, position.x);
}

function shoulderAnkleMatrix(limbPose: LimbPose): Matrix4 {
  return makeJointMatrix(shoulderAxis, shoulderAngleFromPercentage(limbPose.shoulderAngle), shoulderAnklePosition(limbPose));
}

export function limbForwardKinematics(index: number, limbPose: LimbPose): Vector3 {
  return getPosition(bodyShoulderMatrix(index).multiply(shoulderAnkleMatrix(limbPose)));
}

export function forwardKinematics(pose: Pose): Vector3[] {
  return [0, 1, 2, 3].map((index) => limbForwardKinematics(index, pose.limbPoses[index]));
}

export function endEffectorsCenter(endEffectorPositions: Vector3[]): Vector3 {
  if (endEffectorPositions.length !== 4) {
    throw new ForwardKinematicsError("Expected exactly 4 end effector positions");
  }

  const center = new Vector3(0, 0, 0);

  for (const position of endEffectorPositions) {
    center.add(position);
  }

  center.divideScalar(4);

  return center;
}
