import { Pose } from "@/lib/poses/pose";
import { Vector3 } from "three";
import { forwardKinematics } from "./forward";

export const minTranslationX = solveBodyTranslation(Pose.backward()).x;
export const maxTranslationX = solveBodyTranslation(Pose.forward()).x;
export const minTranslationY = solveBodyTranslation(Pose.down()).y;
export const maxTranslationY = solveBodyTranslation(Pose.up()).y;
export const minTranslationZ = solveBodyTranslation(Pose.left()).z;
export const maxTranslationZ = solveBodyTranslation(Pose.right()).z;

export function solveBodyTranslation(pose: Pose): Vector3 {
  return findCenter(forwardKinematics(Pose.center())).sub(findCenter(forwardKinematics(pose)));
}

function findCenter(points: Vector3[]): Vector3 {
  return points.reduce((acc, point) => acc.add(point), new Vector3()).divideScalar(points.length);
}
