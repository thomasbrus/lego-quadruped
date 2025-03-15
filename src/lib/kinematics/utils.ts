import { Matrix4, Vector3 } from "three";
import { degToRad, radToDeg } from "three/src/math/MathUtils.js";
import { hipRange, shoulderRange } from "./config";

export class OutOfRangeError extends Error {}

export function getPosition(matrix: Matrix4): Vector3 {
  return new Vector3().setFromMatrixPosition(matrix);
}

function assertBetween(value: number, min: number, max: number): void {
  if (value < min || value > max) {
    throw new OutOfRangeError(`Value is out of range: ${value} (${min}, ${max})`);
  }
}

export function shoulderAngleFromPercentage(percentage: number): number {
  assertBetween(Math.round(percentage), -100, 100);
  return (degToRad(shoulderRange / 2) * percentage) / 100;
}

export function shoulderAngleFromRad(radians: number): number {
  assertBetween(Math.round(radToDeg(radians)), -shoulderRange / 2, shoulderRange / 2);
  const degrees = radToDeg(radians);
  return (degrees / (shoulderRange / 2)) * 100;
}

export function hipAngleFromPercentage(percentage: number): number {
  assertBetween(Math.round(percentage), -100, 100);
  return (degToRad(hipRange / 2) * percentage) / 100;
}

export function hipAngleFromRad(radians: number): number {
  assertBetween(Math.round(radToDeg(radians)), -hipRange / 2, hipRange / 2);
  const degrees = radToDeg(radians);
  return (degrees / (hipRange / 2)) * 100;
}
