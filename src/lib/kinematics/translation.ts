import { Pose } from "@/lib/pose";
import { Vector3 } from "three";

export const minTranslationX = solveBodyTranslation(Pose.backward()).x;
export const maxTranslationX = solveBodyTranslation(Pose.forward()).x;
export const minTranslationY = solveBodyTranslation(Pose.down()).y;
export const maxTranslationY = solveBodyTranslation(Pose.up()).y;
export const minTranslationZ = solveBodyTranslation(Pose.left()).z;
export const maxTranslationZ = solveBodyTranslation(Pose.right()).z;

export function solveBodyTranslation(_pose: Pose): Vector3 {
  return new Vector3();
}
