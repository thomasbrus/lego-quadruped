import { Pose } from "@/lib/poses/pose";
import { Euler, Matrix4, Vector3 } from "three";
import { forwardKinematics } from "./forward";

export const minRotationX = solveBodyRotation(Pose.fallLeft()).x * 0.51;
export const maxRotationX = solveBodyRotation(Pose.fallRight()).x * 0.51;
export const minRotationY = solveBodyRotation(Pose.turnLeft()).y * 0.83;
export const maxRotationY = solveBodyRotation(Pose.turnRight()).y * 0.83;
export const minRotationZ = solveBodyRotation(Pose.fallForward()).z;
export const maxRotationZ = solveBodyRotation(Pose.fallBackward()).z;

export function solveBodyRotation(pose: Pose): Euler {
  const points = forwardKinematics(pose);

  // Let's first undo any translation by finding the center of the points and
  // translating them to the origin
  const center = new Vector3().add(points[0]).add(points[1]).add(points[2]).add(points[3]).multiplyScalar(0.25);
  points.forEach((point) => point.sub(center));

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
