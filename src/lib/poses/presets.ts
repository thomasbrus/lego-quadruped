import { radToDeg } from "three/src/math/MathUtils.js";
import { hipAbductionFrames, hipFlexionFrames, kneeFlexionFrames, legFrames } from "../kinematics/config2";
import { forwardKinematics } from "../kinematics/forward2";
import { legInverseKinematics } from "../kinematics/inverse2";
import { hipAbductionAngleFromPercentage } from "../kinematics/utils2";
import { bodyRotationPose } from "./body";
import { LegPose } from "./leg-pose";
import { Pose } from "./pose2";
import { Vector2, Vector3 } from "three";
import { circleIntersection } from "../geometry";
import { maxRotationX, maxRotationY, maxRotationZ } from "./limits";

export function zeroPose() {
  return Pose.fromLegPose(new LegPose(0, 0, 0));
}

export function centerPose() {
  const [upPosition] = forwardKinematics(upPose());
  const [downPosition] = forwardKinematics(downPose());
  const centerPosition = upPosition.add(downPosition).multiplyScalar(0.5);
  return Pose.fromLegPose(legInverseKinematics(0, centerPosition));
}

export function upPose() {
  return Pose.fromLegPose(new LegPose(0, 100, 0));
}

export function downPose() {
  const height = Math.hypot(hipFlexionFrames[0].offset.length(), kneeFlexionFrames[0].offset.length());
  const [upPosition] = forwardKinematics(upPose());
  const downPosition = upPosition.clone().setY(-height);
  return Pose.fromLegPose(legInverseKinematics(0, downPosition));
}

export function leftPose() {
  const [centerPosition] = forwardKinematics(centerPose());
  const adjustedY = centerPosition.y / Math.cos(hipAbductionAngleFromPercentage(100));
  const adjustedPosition = centerPosition.clone().setY(adjustedY);
  return Pose.fromLegPose(legInverseKinematics(0, adjustedPosition).withHipAbductionAngle(100));
}

export function rightPose() {
  return leftPose().map((legPose) => legPose.withHipAbductionAngle(-100));
}

export function forwardPose() {
  const [centerPosition] = forwardKinematics(centerPose());

  const hipFlexionLength = hipFlexionFrames[0].offset.length();
  const kneeFlexionLength = kneeFlexionFrames[0].offset.length();
  const height = centerPosition.y + hipFlexionLength;

  const xOffset = Math.sqrt(kneeFlexionLength * kneeFlexionLength - height * height);

  const forwardPosition = centerPosition.clone().setX(centerPosition.x - xOffset);
  const backwardPosition = centerPosition.clone().setX(centerPosition.x + xOffset);

  return new Pose([
    legInverseKinematics(0, forwardPosition),
    legInverseKinematics(0, forwardPosition),
    legInverseKinematics(0, backwardPosition),
    legInverseKinematics(0, backwardPosition),
  ]);
}

export function backwardPose() {
  const { legPoses } = forwardPose();
  return new Pose([legPoses[2], legPoses[3], legPoses[0], legPoses[1]]);
}

export function fallLeftPose() {
  return Pose.fromLegPose(new LegPose(100, 100, 0));
}

export function fallRightPose() {
  return Pose.fromLegPose(new LegPose(-100, 100, 0));
}

export function fallForwardPose() {
  return new Pose([new LegPose(0, 100, 75), new LegPose(0, 100, 75), new LegPose(0, 0, 0), new LegPose(0, 0, 0)]);
}

export function fallBackwardPose() {
  return new Pose([new LegPose(0, 0, 0), new LegPose(0, 0, 0), new LegPose(0, 100, 75), new LegPose(0, 100, 75)]);
}

export function turnLeftPose() {
  return new Pose([fallLeftPose().legPoses[0], fallForwardPose().legPoses[1], fallBackwardPose().legPoses[2], fallRightPose().legPoses[3]]);
}

export function turnRightPose() {
  return new Pose([fallBackwardPose().legPoses[2], fallRightPose().legPoses[3], fallLeftPose().legPoses[0], fallForwardPose().legPoses[1]]);
}

export function tiltUpPose() {
  return bodyRotationPose(0, 0, maxRotationZ()).unwrap();
}

export function tiltDownPose() {
  return bodyRotationPose(0, 0, -maxRotationZ()).unwrap();
}

export function leanLeftPose() {
  return bodyRotationPose(maxRotationX(), 0, 0).unwrap();
}

export function leanRightPose() {
  return bodyRotationPose(-maxRotationX(), 0, 0).unwrap();
}

export function lookLeftPose(): Pose {
  return bodyRotationPose(0, maxRotationY(), 0).unwrap();
}

export function lookRightPose(): Pose {
  return bodyRotationPose(0, -maxRotationY(), 0).unwrap();
}
