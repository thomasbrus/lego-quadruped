import { Vector2 } from "three";
import { hipAbductionFrames, hipAbductionRange, hipFlexionFrames, kneeFlexionFrames, legFrames } from "../kinematics/config";
import { forwardKinematics } from "../kinematics/forward";
import { centerPose, downPose, upPose } from "./presets";
import { circleIntersection } from "../geometry";
import { degToRad } from "three/src/math/MathUtils.js";

export function maxRotationX() {
  const [upPosition] = forwardKinematics(upPose());
  const [downPosition] = forwardKinematics(downPose());
  const legFrameZ = legFrames[0].offset.z;

  return Math.atan2(downPosition.y - upPosition.y, -legFrameZ) / 2;
}

export function maxRotationY() {
  const frontFootPosition = forwardKinematics(centerPose())[0];

  const legFrameOffset = legFrames[0].offset;
  const hipAbductionFrameOffset = hipAbductionFrames[0].offset;

  const footPosition = new Vector2(frontFootPosition.x, frontFootPosition.z);
  const targetRadius = (-frontFootPosition.y / Math.cos(degToRad(hipAbductionRange / 2))) * Math.sin(degToRad(hipAbductionRange / 2));

  // Hip joint positions in body frame (before rotation)
  const hipAbductionPosition = new Vector2(legFrameOffset.x, legFrameOffset.z);
  const hipFlexionPosition = new Vector2(legFrameOffset.x + hipAbductionFrameOffset.x, legFrameOffset.z + hipAbductionFrameOffset.z);

  // Hip line vector from abduction to flexion joint
  const v_x = hipFlexionPosition.x - hipAbductionPosition.x;
  const v_z = hipFlexionPosition.y - hipAbductionPosition.y; // Note: Vector2.y represents z coordinate
  const hipLineLength = Math.sqrt(v_x * v_x + v_z * v_z);

  // Constants for exact algebraic solution: distance = |C + A*cos(θ) + B*sin(θ)| / L = targetRadius
  const C = hipAbductionPosition.x * v_z - hipAbductionPosition.y * v_x;
  const AA = -footPosition.x * v_z + footPosition.y * v_x;
  const B = -footPosition.x * v_x - footPosition.y * v_z;
  const D = targetRadius * hipLineLength;

  // Transform A*cos(θ) + B*sin(θ) = M*cos(θ-φ) for easier solving
  const M = Math.sqrt(AA * AA + B * B);
  const phi = Math.atan2(B, AA);

  // Solve: C + M*cos(θ-φ) = D (using positive D case)
  // Therefore: cos(θ-φ) = (D - C) / M
  const cosValue = (D - C) / M;
  const arccos = Math.acos(Math.abs(cosValue));
  return phi + (cosValue >= 0 ? arccos : Math.PI - arccos);
}

export function maxRotationZ() {
  const backFootPosition = new Vector2(...forwardKinematics(centerPose())[2]);

  const legFrameOfset = legFrames[0].offset;
  const hipAbductionFrameOfset = hipAbductionFrames[0].offset;
  const hipFlexionFrameOfset = hipFlexionFrames[0].offset;
  const kneeFlexionFrameOfset = kneeFlexionFrames[0].offset;

  const baseWidth = legFrameOfset.x + hipAbductionFrameOfset.x;
  const hipFlexionLength = hipFlexionFrameOfset.length();
  const kneeFlexionLength = kneeFlexionFrameOfset.length();

  const hipDistance = Math.hypot(baseWidth, hipFlexionLength);
  const kneeFlexionPosition = circleIntersection(backFootPosition, kneeFlexionLength, new Vector2(), hipDistance);
  const hipFlexionPosition = circleIntersection(kneeFlexionPosition, hipFlexionLength, new Vector2(0, 0), baseWidth);

  return -Math.atan2(hipFlexionPosition.y, -hipFlexionPosition.x);
}

export function maxTranslationX() {
  const [centerPosition] = forwardKinematics(centerPose());
  const hipFlexionLength = hipFlexionFrames[0].offset.length();
  const kneeFlexionLength = kneeFlexionFrames[0].offset.length();
  const height = centerPosition.y + hipFlexionLength;

  return Math.sqrt(kneeFlexionLength * kneeFlexionLength - height * height);
}

export function maxTranslationY() {
  const maxHeight = hipFlexionFrames[0].offset.length() + kneeFlexionFrames[0].offset.length();
  const minHeight = Math.hypot(hipFlexionFrames[0].offset.length(), kneeFlexionFrames[0].offset.length());

  return (maxHeight - minHeight) / 2;
}

export function maxTranslationZ() {
  const frontFootPosition = forwardKinematics(centerPose())[0];
  return (-frontFootPosition.y / Math.cos(degToRad(hipAbductionRange / 2))) * Math.sin(degToRad(hipAbductionRange / 2));
}
