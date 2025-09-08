import { Maybe } from "@sweet-monads/maybe";
import { Euler, Quaternion, Vector3 } from "three";
import { Pose } from "./pose2";
import { groundKinematics } from "../kinematics/ground2";

export function bodyRotationPose(rotateX: number, rotateY: number, rotateZ: number): Maybe<Pose> {
  const bodyQuaternion = new Quaternion().setFromEuler(new Euler(rotateX, rotateY, rotateZ));
  return groundKinematics(bodyQuaternion, new Vector3());
}
