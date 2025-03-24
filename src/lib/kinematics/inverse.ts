import { Pose } from "@/lib/poses/pose";
import { LimbPose } from "@/lib/poses/limb-pose";
import { just, Maybe, none } from "@sweet-monads/maybe";
import { Vector2, Vector3 } from "three";
import { hipAngleFromRad, OutOfRangeError, shoulderAngleFromRad } from "./utils";
import { circleIntersection, CircleIntersectionError } from "../geometry";
import { hipAnchors, leftShinLength, leftThighLength, rightShinLength, rightThighLength, shoulderAnchors } from "./config";
import { degToRad } from "three/src/math/MathUtils.js";

export class InverseKinematicsError extends Error {}

function solveShoulderAngle(shoulderAnklePosition: Vector3): number {
  return -Math.atan2(shoulderAnklePosition.x, -shoulderAnklePosition.y);
}

function solveHipAngles(shoulderAnklePosition: Vector3): [number, number] {
  const ankleX = shoulderAnklePosition.z;
  const ankleY = -Math.sqrt(shoulderAnklePosition.x ** 2 + shoulderAnklePosition.y ** 2);
  const anklePosition = new Vector2(ankleX, ankleY);

  const [leftHipAnchor, rightHipAnchor] = hipAnchors;

  const leftHipPosition = new Vector2(leftHipAnchor.z, leftHipAnchor.y);
  const rightHipPosition = new Vector2(rightHipAnchor.z, rightHipAnchor.y);

  try {
    const leftKneePosition = circleIntersection(leftHipPosition, leftThighLength, anklePosition, leftShinLength);
    const rightKneePosition = circleIntersection(anklePosition, rightShinLength, rightHipPosition, rightThighLength);
    const leftHipAngle = Math.atan2(leftHipPosition.x - leftKneePosition.x, leftHipPosition.y - leftKneePosition.y);
    const rightHipAngle = -Math.atan2(rightHipPosition.x - rightKneePosition.x, rightHipPosition.y - rightKneePosition.y);

    return [degToRad(45) - leftHipAngle, degToRad(45) - rightHipAngle];
  } catch (e) {
    if (e instanceof CircleIntersectionError) throw new InverseKinematicsError(`Cannot solve hip angles: ${e.message}`);
    throw e;
  }
}

export function limbInverseKinematics(index: number, endEffector: Vector3): LimbPose {
  const shoulderAnchor = shoulderAnchors[index];
  const shoulderAnklePosition = new Vector3().copy(endEffector).sub(shoulderAnchor);
  const shoulderAngle = solveShoulderAngle(shoulderAnklePosition);
  const [leftHipAngle, rightHipAngle] = solveHipAngles(shoulderAnklePosition);

  return new LimbPose(shoulderAngleFromRad(shoulderAngle), hipAngleFromRad(leftHipAngle), hipAngleFromRad(rightHipAngle));
}

export function inverseKinematics(endEffectors: Vector3[]): Maybe<Pose> {
  try {
    const limbPoses = endEffectors.map((endEffector, i) => limbInverseKinematics(i, endEffector));
    return just(new Pose(limbPoses));
  } catch (e) {
    if (e instanceof InverseKinematicsError) return none();
    if (e instanceof OutOfRangeError) return none();
    throw e;
  }
}
