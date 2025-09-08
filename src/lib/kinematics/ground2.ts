import { Pose } from "@/lib/poses/pose2";
import { LegPose } from "@/lib/poses/leg-pose";
import { Euler, Matrix4, Quaternion, Vector3 } from "three";
import { endEffectorsCenter, forwardKinematics } from "./forward2";
import { getPosition, OutOfRangeError } from "./utils";
import { just, Maybe, none } from "@sweet-monads/maybe";
import { InverseKinematicsError, legInverseKinematics } from "./inverse2";
import { centerPose } from "../poses/presets";

export function solveBodyRotation(pose: Pose): Euler {
  const points = forwardKinematics(pose);
  const rotationX = solveRotationX(points);

  const rotationMatrixX = new Matrix4().makeRotationX(-rotationX);
  points.forEach((point) => point.applyMatrix4(rotationMatrixX));

  const rotationY = solveRotationY(points);

  const rotationMatrixY = new Matrix4().makeRotationY(-rotationY);
  points.forEach((point) => point.applyMatrix4(rotationMatrixY));

  const rotationZ = solveRotationZ(points);

  return new Euler(rotationX, rotationY, rotationZ);
}

function solveRotationX(points: Vector3[]): number {
  const leftCenter = new Vector3().add(points[0]).add(points[2]).multiplyScalar(0.5);
  const rightCenter = new Vector3().add(points[1]).add(points[3]).multiplyScalar(0.5);
  return Math.atan2(leftCenter.y - rightCenter.y, rightCenter.z - leftCenter.z);
}

function solveRotationY(points: Vector3[]): number {
  const frontCenter = new Vector3().add(points[0]).add(points[1]).multiplyScalar(0.5);
  const backCenter = new Vector3().add(points[2]).add(points[3]).multiplyScalar(0.5);
  return Math.atan2(backCenter.z - frontCenter.z, frontCenter.x - backCenter.x);
}

function solveRotationZ(points: Vector3[]): number {
  const frontCenter = new Vector3().add(points[0]).add(points[1]).multiplyScalar(0.5);
  const backCenter = new Vector3().add(points[2]).add(points[3]).multiplyScalar(0.5);
  return Math.atan2(frontCenter.y - backCenter.y, frontCenter.x - backCenter.x);
}

export function solveBodyTranslation(pose: Pose): Vector3 {
  const points = forwardKinematics(pose);
  const rotation = solveBodyRotation(pose);
  const quaternion = new Quaternion().setFromEuler(rotation);
  const rotatedPose = groundKinematics(quaternion, new Vector3());

  if (rotatedPose.isJust()) {
    const rotatedPoints = forwardKinematics(rotatedPose.unwrap());
    return endEffectorsCenter(rotatedPoints).sub(endEffectorsCenter(points));
  } else {
    // TODO: Return Maybe and solve more elegantly
    return endEffectorsCenter(forwardKinematics(centerPose())).sub(endEffectorsCenter(points));
  }
}

function legGroundKinematics(index: number, bodyQuaternion: Quaternion, bodyTranslation: Vector3): LegPose {
  const bodyTranslationMatrix = new Matrix4().makeTranslation(-bodyTranslation.x, -bodyTranslation.y, -bodyTranslation.z);
  const bodyQuaternionMatrix = new Matrix4().makeRotationFromQuaternion(bodyQuaternion);
  const endEffector = forwardKinematics(centerPose())[index];
  const endEffectorMatrix = new Matrix4().makeTranslation(endEffector.x, endEffector.y, endEffector.z);
  const transformationMatrix = bodyTranslationMatrix.multiply(bodyQuaternionMatrix).multiply(endEffectorMatrix);

  return legInverseKinematics(index, getPosition(transformationMatrix));
}

export function groundKinematics(bodyQuaternion: Quaternion, bodyTranslation: Vector3): Maybe<Pose> {
  try {
    const legPoses = [0, 1, 2, 3].map((index) => legGroundKinematics(index, bodyQuaternion, bodyTranslation));
    return just(new Pose(legPoses));
  } catch (e) {
    console.error("Ground kinematics failed:", e);
    if (e instanceof InverseKinematicsError) return none();
    if (e instanceof OutOfRangeError) return none();
    throw e;
  }
}
