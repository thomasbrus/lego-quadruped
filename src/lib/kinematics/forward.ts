import { Matrix4, Quaternion, Vector2, Vector3 } from "three";
import { degToRad } from "three/src/math/MathUtils.js";
import { circleIntersection, CircleIntersectionError } from "@/lib/geometry";
import { Pose } from "@/lib/pose";
import { LimbPose } from "@/lib/limb-pose";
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

function shoulderKneePositions(leftHipAngle: number, rightHipAngle: number): [Vector3, Vector3] {
  const [leftHipAnchor, rightHipAnchor] = hipAnchors;

  const leftShoulderHipPose = makeJointMatrix(shoulderAxis, 0, leftHipAnchor);
  const rightShoulderHipPose = makeJointMatrix(shoulderAxis, 0, rightHipAnchor);

  const leftHipKneePose = makeJointMatrix(hipAxes[0], degToRad(45) + hipAngleFromPercentage(leftHipAngle), kneeAnchors[0]);
  const rightHipKneePose = makeJointMatrix(hipAxes[1], degToRad(45) + hipAngleFromPercentage(rightHipAngle), kneeAnchors[1]);

  const leftShoulderKneePose = leftShoulderHipPose.multiply(leftHipKneePose);
  const rightShoulderKneePose = rightShoulderHipPose.multiply(rightHipKneePose);

  return [getPosition(leftShoulderKneePose), getPosition(rightShoulderKneePose)];
}

function kneesAnklePosition(leftKneePosition: Vector3, rightKneePosition: Vector3): Vector2 {
  const v1 = new Vector2(leftKneePosition.z, leftKneePosition.y);
  const v2 = new Vector2(rightKneePosition.z, rightKneePosition.y);

  try {
    return circleIntersection(v1, leftShinLength, v2, rightShinLength);
  } catch (e) {
    if (e instanceof CircleIntersectionError) throw new ForwardKinematicsError(`Cannot solve ankle position: ${e.message}`);
    throw e;
  }
}

function shoulderAnkleMatrix(jointAngles: LimbPose): Matrix4 {
  const [leftKneePosition, rightKneePosition] = shoulderKneePositions(jointAngles.leftHipAngle, jointAngles.rightHipAngle);
  const position = kneesAnklePosition(leftKneePosition, rightKneePosition);
  const shoulderAnkleTranslation = new Vector3(0, position.y, position.x);

  return makeJointMatrix(shoulderAxis, shoulderAngleFromPercentage(jointAngles.shoulderAngle), shoulderAnkleTranslation);
}

export function limbForwardKinematics(index: number, jointAngles: LimbPose): Vector3 {
  return getPosition(bodyShoulderMatrix(index).multiply(shoulderAnkleMatrix(jointAngles)));
}

export function forwardKinematics(pose: Pose): Vector3[] {
  return [0, 1, 2, 3].map((index) => limbForwardKinematics(index, pose.limbPoses[index]));
}
