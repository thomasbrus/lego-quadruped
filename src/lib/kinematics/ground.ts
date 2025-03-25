import { Pose } from "@/lib/poses/pose";
import { LimbPose } from "@/lib/poses/limb-pose";
import { Euler, Matrix4, Quaternion, Vector3 } from "three";
import { forwardKinematics, limbForwardKinematics } from "./forward";
import { getPosition, OutOfRangeError } from "./utils";
import { just, Maybe, none } from "@sweet-monads/maybe";
import { InverseKinematicsError, limbInverseKinematics } from "./inverse";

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
    return findCenter(rotatedPoints).sub(findCenter(points));
  } else {
    // TODO: Return Maybe and solve more elegantly
    return findCenter(forwardKinematics(Pose.center())).sub(findCenter(points));
  }
}

function findCenter(points: Vector3[]): Vector3 {
  return points.reduce((acc, point) => acc.add(point), new Vector3()).divideScalar(points.length);
}

function limbGroundKinematics(index: number, bodyQuaternion: Quaternion, bodyTranslation: Vector3): LimbPose {
  const bodyTranslationMatrix = new Matrix4().makeTranslation(-bodyTranslation.x, -bodyTranslation.y, -bodyTranslation.z);
  const bodyQuaternionMatrix = new Matrix4().makeRotationFromQuaternion(bodyQuaternion);
  const endEffector = limbForwardKinematics(index, LimbPose.center());
  const endEffectorMatrix = new Matrix4().makeTranslation(endEffector.x, endEffector.y, endEffector.z);
  const transformationMatrix = bodyTranslationMatrix.multiply(bodyQuaternionMatrix).multiply(endEffectorMatrix);

  return limbInverseKinematics(index, getPosition(transformationMatrix));
}

export function groundKinematics(bodyQuaternion: Quaternion, bodyTranslation: Vector3): Maybe<Pose> {
  try {
    const limbPoses = [0, 1, 2, 3].map((index) => limbGroundKinematics(index, bodyQuaternion, bodyTranslation));
    return just(new Pose(limbPoses));
  } catch (e) {
    if (e instanceof InverseKinematicsError) return none();
    if (e instanceof OutOfRangeError) return none();
    throw e;
  }
}
