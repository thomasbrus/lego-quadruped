import { Pose } from "@/lib/pose";
import { LimbPose } from "@/lib/limb-pose";
import { Euler, Matrix4, Vector3 } from "three";
import { limbForwardKinematics } from "./forward";
import { getPosition, OutOfRangeError } from "./utils";
import { just, Maybe, none } from "@sweet-monads/maybe";
import { InverseKinematicsError, limbInverseKinematics } from "./inverse";

function limbCounteractKinematics(index: number, bodyRotation: Euler, bodyTranslation: Vector3): LimbPose {
  const zeroEndEffector = limbForwardKinematics(index, LimbPose.zero());

  const bodyRotationMatrix = new Matrix4().makeRotationFromEuler(bodyRotation);
  const endEffectorTranslationMatrix = new Matrix4().makeTranslation(zeroEndEffector.x, zeroEndEffector.y, zeroEndEffector.z);
  const transformedEndEffectorMatrix = bodyRotationMatrix.multiply(endEffectorTranslationMatrix);

  const displacement = getPosition(transformedEndEffectorMatrix).sub(zeroEndEffector);
  const displacementMatrix = new Matrix4().makeTranslation(displacement.x, displacement.y, displacement.z);
  const bodyTranslationMatrix = new Matrix4().makeTranslation(-bodyTranslation.x, -bodyTranslation.y, -bodyTranslation.z);

  const endEffector = getPosition(transformedEndEffectorMatrix.multiply(displacementMatrix).multiply(bodyTranslationMatrix));

  return limbInverseKinematics(index, endEffector);
}

export function counteractKinematics(bodyRotation: Euler, bodyTranslation: Vector3): Maybe<Pose> {
  try {
    const limbPoses = [0, 1, 2, 3].map((index) => limbCounteractKinematics(index, bodyRotation, bodyTranslation));
    return just(new Pose(limbPoses));
  } catch (e) {
    if (e instanceof InverseKinematicsError) return none();
    if (e instanceof OutOfRangeError) return none();
    throw e;
  }
}
