import { Euler, Quaternion, Vector3 } from "three";
import { Pose } from "../poses/pose2";
import { groundKinematics } from "./ground2";
import { Maybe } from "@sweet-monads/maybe";
import { maxRotationX, maxRotationY, maxRotationZ, minRotationX, minRotationY, minRotationZ } from "./workspace";

function bodyRotationPose(rotateX: number, rotateY: number, rotateZ: number): Maybe<Pose> {
  const bodyQuaternion = new Quaternion().setFromEuler(new Euler(rotateX, rotateY, rotateZ));
  return groundKinematics(bodyQuaternion, new Vector3());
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
