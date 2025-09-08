import { Vector2, Vector3 } from "three";
import { LegPose } from "../poses/leg-pose";
import { just, Maybe, none } from "@sweet-monads/maybe";
import { Pose } from "../poses/pose2";
import { OutOfRangeError } from "./utils";
import { hipAbductionFrames, hipFlexionFrames, kneeFlexionFrames, legFrames } from "./config2";
import { hipAbductionPercentageFromAngle, hipFlexionPercentageFromAngle, kneeFlexionPercentageFromAngle } from "./utils2";
import { degToRad } from "three/src/math/MathUtils.js";
import { circleIntersection } from "../geometry";

export class InverseKinematicsError extends Error {}

export function legInverseKinematics(index: number, endEffector: Vector3): LegPose {
  // TODO: Remove
  if (index > 0) return LegPose.zero();

  const legFrame = legFrames[index];
  const hipAbductionAngle = -degToRad(90) - Math.atan2(endEffector.y, endEffector.z - legFrame.offset.z);

  const hipAbductionFrame = hipAbductionFrames[index];

  const hipFlexionOrigin = new Vector2(legFrame.offset.x + hipAbductionFrame.offset.x, legFrame.offset.y + hipAbductionFrame.offset.y);

  const hipFlexionFrame = hipFlexionFrames[index];
  const kneeFlexionFrame = kneeFlexionFrames[index];
  const hipFlexionLength = hipFlexionFrame.offset.length();
  const kneeFlexionLength = kneeFlexionFrame.offset.length();

  // Adjusted for rounding error
  const projectedEndEffector = new Vector2(endEffector.x, endEffector.y / Math.cos(hipAbductionAngle) + 0.000000000000001);
  const kneeFlexionOrigin = circleIntersection(hipFlexionOrigin, hipFlexionLength, projectedEndEffector, kneeFlexionLength);

  const hipFlexionAngle = Math.atan2(hipFlexionOrigin.x - kneeFlexionOrigin.x, hipFlexionOrigin.y - kneeFlexionOrigin.y);
  const kneeFlexionAngle = -(-Math.atan2(kneeFlexionOrigin.x - endEffector.x, kneeFlexionOrigin.y - endEffector.y) + hipFlexionAngle);

  return new LegPose(
    hipAbductionPercentageFromAngle(hipAbductionAngle),
    hipFlexionPercentageFromAngle(hipFlexionAngle),
    kneeFlexionPercentageFromAngle(kneeFlexionAngle)
  );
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
