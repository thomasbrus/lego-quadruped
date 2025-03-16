import { Pose } from "@/lib/pose";
import { LimbPose } from "@/lib/limb-pose";
import { Matrix4, Quaternion, Vector3 } from "three";
import { limbForwardKinematics } from "./forward";
import { getPosition, OutOfRangeError } from "./utils";
import { just, Maybe, none } from "@sweet-monads/maybe";
import { InverseKinematicsError, limbInverseKinematics } from "./inverse";

function limbCounteractKinematics(index: number, bodyRotation: Quaternion, _bodyTranslation: Vector3): LimbPose {
  const bodyRotationMatrix = new Matrix4().makeRotationFromQuaternion(bodyRotation);
  const upPosition = limbForwardKinematics(index, LimbPose.up());
  const downPosition = limbForwardKinematics(index, LimbPose.down());
  const centerPosition = upPosition.add(downPosition).multiplyScalar(0.5);
  const endEffectorTranslation = new Matrix4().makeTranslation(centerPosition.x, centerPosition.y, centerPosition.z);
  const transformationMatrix = bodyRotationMatrix.multiply(endEffectorTranslation);

  return limbInverseKinematics(index, getPosition(transformationMatrix));
}

export function counteractKinematics(bodyRotation: Quaternion, bodyTranslation: Vector3): Maybe<Pose> {
  try {
    const limbPoses = [0, 1, 2, 3].map((index) => limbCounteractKinematics(index, bodyRotation, bodyTranslation));
    return just(new Pose(limbPoses));
  } catch (e) {
    if (e instanceof InverseKinematicsError) return none();
    if (e instanceof OutOfRangeError) return none();
    throw e;
  }
}
