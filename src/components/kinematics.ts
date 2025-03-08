import { Matrix4, Quaternion, Vector3 } from "three";
import { degToRad } from "three/src/math/MathUtils.js";

export const negativeXAxis = new Vector3(-1, 0, 0);
export const positiveXAxis = new Vector3(1, 0, 0);

export const negativeZAxis = new Vector3(0, 0, -1);
export const positiveZAxis = new Vector3(0, 0, 1);

export const zeroAnchor = new Vector3(0, 0, 0);

export const shoulderAnchors = [new Vector3(13, 0, -10), new Vector3(13, 0, 10), new Vector3(-13, 0, -10), new Vector3(-13, 0, 10)];
export const shoulderAxes = [negativeZAxis, positiveZAxis, negativeZAxis, positiveZAxis];

export const hipAnchors = [new Vector3(0, -5, -5), new Vector3(0, -5, -1), new Vector3(0, -5, 1), new Vector3(0, -5, 5)];
export const hipAxes = [negativeXAxis, positiveXAxis];

export const kneeAnchors = [new Vector3(-2, 0, -4), new Vector3(2, 0, 4)];
export const kneeAxes = [positiveXAxis, negativeXAxis];

export const shoulderAnkleAnchors = [new Vector3(0, -9, -3), new Vector3(0, -9, 3)];

export const ankleAnchors = [new Vector3(0, -7, 2), new Vector3(0, -7, -2)];
export const ankleAxes = [positiveXAxis, negativeXAxis];

export const shoulderRange = 360 * (12 / 60);
export const hipRange = 90;

interface LimbAngles {
  shoulderAngle: number;
  leftHipAngle: number;
  rightHipAngle: number;
}

function hipAnchorsForShoulder(shoulderIndex: number) {
  if (shoulderIndex === 0 || shoulderIndex === 2) {
    return [hipAnchors[0], hipAnchors[1]];
  } else {
    return [hipAnchors[2], hipAnchors[3]];
  }
}

function getPosition(matrix: Matrix4) {
  return new Vector3().setFromMatrixPosition(matrix);
}

function makeTransformationMatrix(axis: Vector3, angle: number, translation: Vector3) {
  const quaternion = new Quaternion().setFromAxisAngle(axis, angle);
  const translationMatrix = new Matrix4().makeTranslation(translation.x, translation.y, translation.z);
  return new Matrix4().makeRotationFromQuaternion(quaternion).multiply(translationMatrix);
}

function bodyShoulderMatrix(shoulderIndex: number) {
  const shoulderAnchor = shoulderAnchors[shoulderIndex];
  return new Matrix4().makeTranslation(shoulderAnchor.x, shoulderAnchor.y, shoulderAnchor.z);
}

export function makeShoulderAngle(shoulderIndex: number, percentage: number) {
  const sign = shoulderIndex % 2 === 0 ? 1 : -1;
  return (sign * (degToRad(shoulderRange / 2) * percentage)) / 200;
}

export function makeHipAngle(percentage: number) {
  return degToRad(45) + (degToRad(hipRange) * percentage) / 200;
}

function shoulderKneeMatrixes(shoulderIndex: number, limbAngles: LimbAngles) {
  const shoulderAxis = shoulderAxes[shoulderIndex];
  const [leftHipAnchor, rightHipAnchor] = hipAnchorsForShoulder(shoulderIndex);

  const shoulderLeftHipMatrix = makeTransformationMatrix(
    shoulderAxis,
    makeShoulderAngle(shoulderIndex, limbAngles.shoulderAngle),
    leftHipAnchor
  );
  const shoulderRightHipMatrix = makeTransformationMatrix(
    shoulderAxis,
    makeShoulderAngle(shoulderIndex, limbAngles.shoulderAngle),
    rightHipAnchor
  );

  const hipLeftKneeMatrix = makeTransformationMatrix(hipAxes[0], makeHipAngle(limbAngles.leftHipAngle), kneeAnchors[0]);
  const hipRightKneeMatrix = makeTransformationMatrix(hipAxes[1], makeHipAngle(limbAngles.rightHipAngle), kneeAnchors[1]);

  return [shoulderLeftHipMatrix.multiply(hipLeftKneeMatrix), shoulderRightHipMatrix.multiply(hipRightKneeMatrix)];
}

function shoulderAnklePosition(leftKneePosition: Vector3, rightKneePosition: Vector3) {
  const leftShinLength = ankleAnchors[0].distanceTo(zeroAnchor);
  const rightShinLength = ankleAnchors[1].distanceTo(zeroAnchor);

  const midpoint = new Vector3().addVectors(leftKneePosition, rightKneePosition).multiplyScalar(0.5);
  const kneeVector = new Vector3().subVectors(rightKneePosition, leftKneePosition);
  const kneeDistance = kneeVector.length();

  const perpendicularVector = new Vector3().crossVectors(kneeVector, new Vector3(0, 0, 1)).normalize();

  const ankleOffset = Math.sqrt(leftShinLength * rightShinLength - (kneeDistance / 2) * (kneeDistance / 2));

  perpendicularVector.normalize().multiplyScalar(ankleOffset);

  const anklePosition = new Vector3().addVectors(midpoint, perpendicularVector);

  return anklePosition;
}

export function forwardKinematics(limbIndex: number, limbAngles: LimbAngles) {
  const shoulderPosition = getPosition(bodyShoulderMatrix(limbIndex));
  const [leftKneeMatrix, rightKneeMatrix] = shoulderKneeMatrixes(limbIndex, limbAngles);

  const leftKneePosition = getPosition(leftKneeMatrix);
  const rightKneePosition = getPosition(rightKneeMatrix);

  return shoulderPosition.add(shoulderAnklePosition(leftKneePosition, rightKneePosition));
}
