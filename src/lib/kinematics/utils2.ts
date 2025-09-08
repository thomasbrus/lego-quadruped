import { Euler, Matrix4, Quaternion, Vector3 } from "three";
import { degToRad, radToDeg } from "three/src/math/MathUtils.js";
import { hipAbductionRange, hipFlexionRange, kneeFlexionRange } from "./config2";
import { Pose } from "../poses/pose2";
import { groundKinematics, solveBodyRotation, solveBodyTranslation } from "./ground2";
import { Maybe } from "@sweet-monads/maybe";

export class OutOfRangeError extends Error {}

export function getPosition(matrix: Matrix4): Vector3 {
  return new Vector3().setFromMatrixPosition(matrix);
}

export function assertBetween(value: number, min: number, max: number): void {
  if (value < min || value > max) {
    throw new OutOfRangeError(`Value is out of range: ${value} (${min}, ${max})`);
  }
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

export function hipAbductionAngleFromPercentage(percentage: number): number {
  return angleFromPercentage(-percentage, hipAbductionRange);
}

export function hipFlexionAngleFromPercentage(percentage: number): number {
  return angleFromPercentage(percentage - 100, hipFlexionRange);
}

export function kneeFlexionAngleFromPercentage(percentage: number): number {
  return angleFromPercentage(percentage, kneeFlexionRange);
}

function angleFromPercentage(percentage: number, range: number): number {
  return (degToRad(range / 2) * percentage) / 100;
}

export function hipAbductionPercentageFromAngle(angle: number): number {
  return percentageFromAngle(-angle, hipAbductionRange);
}

export function hipFlexionPercentageFromAngle(angle: number): number {
  return percentageFromAngle(angle, hipFlexionRange) + 100;
}

export function kneeFlexionPercentageFromAngle(angle: number): number {
  return percentageFromAngle(angle, kneeFlexionRange);
}

function percentageFromAngle(angle: number, range: number): number {
  return (radToDeg(angle) * 100) / (range / 2);
}

function eulerLerp(startRotation: Euler, targetRotation: Euler, progress: number): Euler {
  const x = startRotation.x + (targetRotation.x - startRotation.x) * progress;
  const y = startRotation.y + (targetRotation.y - startRotation.y) * progress;
  const z = startRotation.z + (targetRotation.z - startRotation.z) * progress;
  return new Euler(x, y, z);
}

export function cartesianLerp(startPose: Pose, targetPose: Pose, progress: number): Maybe<Pose> {
  const startRotation = solveBodyRotation(startPose);
  const targetRotation = solveBodyRotation(targetPose);
  const startTranslation = solveBodyTranslation(startPose);
  const targetTranslation = solveBodyTranslation(targetPose);
  const rotation = new Quaternion().setFromEuler(eulerLerp(startRotation, targetRotation, progress));
  const translation = startTranslation.clone().lerp(targetTranslation, progress);
  return groundKinematics(rotation, translation);
}
