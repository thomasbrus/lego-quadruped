import { Vector2, Vector3 } from "three";
import { LegPose } from "../poses/leg-pose";
import { just, Maybe, none } from "@sweet-monads/maybe";
import { Pose } from "../poses/pose";
import { OutOfRangeError } from "./utils";
import { hipAbductionFrames, hipFlexionFrames, kneeFlexionFrames, legFrames } from "./config";
import { hipAbductionPercentageFromAngle, hipFlexionPercentageFromAngle, kneeFlexionPercentageFromAngle } from "./utils";
import { degToRad } from "three/src/math/MathUtils.js";
import { circleIntersection, CircleIntersectionError } from "../geometry";

export class InverseKinematicsError extends Error {}

export function legInverseKinematics(index: number, endEffector: Vector3): LegPose {
  if (index == 2) {
    return legInverseKinematics(0, new Vector3(-endEffector.x, endEffector.y, endEffector.z));
  } else if (index == 3) {
    return legInverseKinematics(1, new Vector3(-endEffector.x, endEffector.y, endEffector.z));
  }

  const legFrame = legFrames[index];
  const hipAbductionFrame = hipAbductionFrames[index];
  const hipFlexionFrame = hipFlexionFrames[index];
  const kneeFlexionFrame = kneeFlexionFrames[index];

  const legToBodyMatrix = legFrame.toMatrix();
  const bodyToLegMatrix = legToBodyMatrix.clone().invert();
  const localEndEffector = endEffector.clone().applyMatrix4(bodyToLegMatrix);
  const hipAbductionAngle = -degToRad(90.0) - Math.atan2(localEndEffector.y, localEndEffector.z);

  const hipFlexionOrigin = new Vector2(hipAbductionFrame.offset.x, hipAbductionFrame.offset.y);

  const hipFlexionLength = hipFlexionFrame.offset.length();
  const kneeFlexionLength = kneeFlexionFrame.offset.length();

  const projectedEndEffector = projectEndEffector(localEndEffector, hipAbductionAngle);

  try {
    const kneeFlexionOrigin = circleIntersection(hipFlexionOrigin, hipFlexionLength, projectedEndEffector, kneeFlexionLength);

    const hipFlexionAngle = Math.atan2(hipFlexionOrigin.x - kneeFlexionOrigin.x, hipFlexionOrigin.y - kneeFlexionOrigin.y);
    const kneeFlexionAngle = -(
      -Math.atan2(kneeFlexionOrigin.x - projectedEndEffector.x, kneeFlexionOrigin.y - projectedEndEffector.y) + hipFlexionAngle
    );

    return new LegPose(
      hipAbductionPercentageFromAngle(hipAbductionAngle),
      hipFlexionPercentageFromAngle(hipFlexionAngle),
      kneeFlexionPercentageFromAngle(kneeFlexionAngle)
    );
  } catch (e) {
    if (e instanceof CircleIntersectionError) throw new InverseKinematicsError(`Cannot solve hip angles: ${e.message}`);
    throw e;
  }
}

function projectEndEffector(endEffector: Vector3, hipAbductionAngle: number): Vector2 {
  const projectedY = endEffector.y / Math.cos(hipAbductionAngle);
  return new Vector2(endEffector.x, projectedY);
}

export function inverseKinematics(endEffectors: Vector3[]): Maybe<Pose> {
  try {
    const limbPoses = endEffectors.map((endEffector, i) => legInverseKinematics(i, endEffector));
    return just(new Pose(limbPoses));
  } catch (e) {
    console.error("Inverse kinematics failed:", e);
    if (e instanceof InverseKinematicsError) return none();
    if (e instanceof OutOfRangeError) return none();
    throw e;
  }
}
