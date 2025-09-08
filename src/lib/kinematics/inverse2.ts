import { Vector3 } from "three";
import { LegPose } from "../poses/leg-pose";
import { just, Maybe, none } from "@sweet-monads/maybe";
import { Pose } from "../poses/pose2";
import { OutOfRangeError } from "./utils";

export class InverseKinematicsError extends Error {}

export function legInverseKinematics(index: number, endEffector: Vector3): LegPose {
  // https://youtu.be/O_2swSMecB4?si=exaKz8yd3smq_D44&t=493
  // const hipAbductionAngle = -Math.atan2(endEffector.z - hipAbductionAnchors[index].z, endEffector.y - hipAbductionAnchors[index].y);

  // const shoulderAnchor = shoulderAnchors[index];
  // const shoulderAnklePosition = new Vector3().copy(endEffector).sub(shoulderAnchor);
  // const shoulderAngle = solveShoulderAngle(shoulderAnklePosition);
  // const [leftHipAngle, rightHipAngle] = solveHipAngles(shoulderAnklePosition);

  // return new LegPose(shoulderAngleFromRad(shoulderAngle), hipAngleFromRad(leftHipAngle), hipAngleFromRad(rightHipAngle));
  return new LegPose(0, 0, 0);
}

export function inverseKinematics(endEffectors: Vector3[]): Maybe<Pose> {
  try {
    const limbPoses = endEffectors.map((endEffector, i) => legInverseKinematics(i, endEffector));
    return just(new Pose(limbPoses));
  } catch (e) {
    if (e instanceof InverseKinematicsError) return none();
    if (e instanceof OutOfRangeError) return none();
    throw e;
  }
}
