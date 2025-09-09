import { Maybe } from "@sweet-monads/maybe";
import { Euler, Quaternion, Vector3 } from "three";
import { Pose } from "./pose";
import { groundKinematics } from "../kinematics/ground";

export function bodyRotationPose(rotateX: number, rotateY: number, rotateZ: number): Maybe<Pose> {
  const bodyQuaternion = new Quaternion().setFromEuler(new Euler(rotateX, rotateY, rotateZ));
  return groundKinematics(bodyQuaternion, new Vector3());
}

export function bodyTranslationPose(translateX: number, translateY: number, translateZ: number): Maybe<Pose> {
  const bodyTranslation = new Vector3(translateX, translateY, translateZ);
  return groundKinematics(new Quaternion(), bodyTranslation);
}
