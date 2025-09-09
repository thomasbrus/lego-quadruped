import { forwardKinematics } from "../kinematics/forward";
import { inverseKinematics } from "../kinematics/inverse";
import { bodyRotationPose, bodyTranslationPose } from "./body";
import { LegPose } from "./leg-pose";
import { Pose } from "./pose";

import { maxRotationX, maxRotationY, maxRotationZ, maxTranslationX, maxTranslationY, maxTranslationZ } from "./limits";

export function zeroPose() {
  return Pose.fromLegPose(new LegPose(0, 0, 0));
}

export function centerPose() {
  const upPose = Pose.fromLegPose(new LegPose(0, 100, 0));
  const upPositions = forwardKinematics(upPose);

  upPositions.map((position) => position.setY(position.y + maxTranslationY()));

  return inverseKinematics(upPositions).unwrap();
}

export function upPose() {
  return bodyTranslationPose(0, maxTranslationY(), 0).unwrap();
}

export function downPose() {
  return bodyTranslationPose(0, -maxTranslationY(), 0).unwrap();
}

export function leftPose() {
  return bodyTranslationPose(0, 0, -maxTranslationZ()).unwrap();
}

export function rightPose() {
  return bodyTranslationPose(0, 0, maxTranslationZ()).unwrap();
}

export function forwardPose() {
  return bodyTranslationPose(maxTranslationX(), 0, 0).unwrap();
}

export function backwardPose() {
  return bodyTranslationPose(-maxTranslationX(), 0, 0).unwrap();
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
