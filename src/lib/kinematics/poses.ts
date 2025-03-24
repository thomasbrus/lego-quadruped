import { Euler, Quaternion, Vector3 } from "three";
import { Pose } from "../poses/pose";
import { counteractKinematics } from "./counteract";
import { minRotationX, maxRotationX, minRotationY, maxRotationY, minRotationZ, maxRotationZ } from "./rotation";
import { Maybe } from "@sweet-monads/maybe";

export function bodyRotationPose(rotateX: number, rotateY: number, rotateZ: number): Maybe<Pose> {
  const bodyQuaternion = new Quaternion().setFromEuler(new Euler(rotateX, rotateY, rotateZ));
  return counteractKinematics(bodyQuaternion, new Vector3());
}

export function tiltUpPose(): Pose {
  return bodyRotationPose(0, 0, maxRotationZ).unwrap();
}

export function tiltDownPose(): Pose {
  return bodyRotationPose(0, 0, minRotationZ).unwrap();
}

export function leanLeftPose(): Pose {
  return bodyRotationPose(minRotationX, 0, 0).unwrap();
}

export function leanRightPose(): Pose {
  return bodyRotationPose(maxRotationX, 0, 0).unwrap();
}

export function lookLeftPose(): Pose {
  return bodyRotationPose(0, minRotationY, 0).unwrap();
}

export function lookRightPose(): Pose {
  return bodyRotationPose(0, maxRotationY, 0).unwrap();
}
