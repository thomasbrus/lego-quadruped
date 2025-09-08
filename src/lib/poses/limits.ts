import { Vector2 } from "three";
import { hipAbductionFrames, hipFlexionFrames, kneeFlexionFrames, legFrames } from "../kinematics/config2";
import { forwardKinematics } from "../kinematics/forward2";
import { centerPose, downPose, upPose } from "./presets";
import { circleIntersection } from "../geometry";

export function maxRotationX() {
  const [upPosition] = forwardKinematics(upPose());
  const [downPosition] = forwardKinematics(downPose());
  const legFrameZ = legFrames[0].offset.z;

  return Math.atan2(downPosition.y - upPosition.y, -legFrameZ) / 2;
}

export function maxRotationY() {
  return 0.275;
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

  return Math.atan2(hipFlexionPosition.y, -hipFlexionPosition.x);
}
