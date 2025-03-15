import { Pose } from "@/lib/pose";
import { Euler, Quaternion, Vector2, Vector3 } from "three";
import { degToRad, radToDeg } from "three/src/math/MathUtils.js";
import { forwardKinematics } from "./forward";

export const minRotationX = solveBodyRotation(Pose.fallLeft()).x;
export const maxRotationX = solveBodyRotation(Pose.fallRight()).x;
export const minRotationY = degToRad(-1);
export const maxRotationY = degToRad(1);
export const minRotationZ = solveBodyRotation(Pose.fallForward()).z;
export const maxRotationZ = solveBodyRotation(Pose.fallBackward()).z;

export function solveBodyRotation(pose: Pose): Euler {
  const positions = forwardKinematics(pose);

  const frontCenter = new Vector3().add(positions[0]).add(positions[1]).multiplyScalar(0.5);
  const backCenter = new Vector3().add(positions[2]).add(positions[3]).multiplyScalar(0.5);
  const leftCenter = new Vector3().add(positions[0]).add(positions[2]).multiplyScalar(0.5);
  const rightCenter = new Vector3().add(positions[1]).add(positions[3]).multiplyScalar(0.5);

  const rotationX = Math.atan2(leftCenter.y - rightCenter.y, rightCenter.z - leftCenter.z) / 2;
  const rotationY = Math.atan2(backCenter.z - frontCenter.z, frontCenter.x - backCenter.x) / 2;
  const rotationZ = Math.atan2(frontCenter.y - backCenter.y, frontCenter.x - backCenter.x) / 2;

  return new Euler(rotationX, rotationY, rotationZ);
}
