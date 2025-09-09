import { Maybe } from "@sweet-monads/maybe";
import { Euler, Quaternion, Vector3 } from "three";
import { Pose } from "./pose";
import { supportKinematics } from "../kinematics/support";

export function bodyRotationPose(rotateX: number, rotateY: number, rotateZ: number): Maybe<Pose> {
  const bodyQuaternion = new Quaternion().setFromEuler(new Euler(rotateX, rotateY, rotateZ));
  return supportKinematics(bodyQuaternion, new Vector3());
}

export function bodyTranslationPose(translateX: number, translateY: number, translateZ: number): Maybe<Pose> {
  const bodyTranslation = new Vector3(translateX, translateY, translateZ);
  return supportKinematics(new Quaternion(), bodyTranslation);
}
