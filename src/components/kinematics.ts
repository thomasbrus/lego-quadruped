import { Matrix4, Quaternion, Vector2, Vector3 } from "three";
import { degToRad } from "three/src/math/MathUtils.js";
import { bottomCircleIntersection } from "./geometry";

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

const leftShinLength = ankleAnchors[0].distanceTo(zeroAnchor);
const rightShinLength = ankleAnchors[1].distanceTo(zeroAnchor);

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

function shoulderKneePositions(shoulderIndex: number, leftHipAngle: number, rightHipAngle: number) {
  const shoulderAxis = shoulderAxes[shoulderIndex];
  const [leftHipAnchor, rightHipAnchor] = hipAnchorsForShoulder(shoulderIndex);

  const shoulderLeftHipMatrix = makeTransformationMatrix(shoulderAxis, 0, leftHipAnchor);
  const shoulderRightHipMatrix = makeTransformationMatrix(shoulderAxis, 0, rightHipAnchor);

  const leftHipMatrix = makeTransformationMatrix(hipAxes[0], makeHipAngle(leftHipAngle), kneeAnchors[0]);
  const rightHipMatrix = makeTransformationMatrix(hipAxes[1], makeHipAngle(rightHipAngle), kneeAnchors[1]);

  const leftKneeMatrix = shoulderLeftHipMatrix.multiply(leftHipMatrix);
  const rightKneeMatrix = shoulderRightHipMatrix.multiply(rightHipMatrix);

  return [getPosition(leftKneeMatrix), getPosition(rightKneeMatrix)];
}

function kneesAnklePosition(leftKneePosition: Vector3, rightKneePosition: Vector3) {
  const v1 = new Vector2(leftKneePosition.z, leftKneePosition.y);
  const v2 = new Vector2(rightKneePosition.z, rightKneePosition.y);

  return bottomCircleIntersection(v1, leftShinLength, v2, rightShinLength);
}

function shoulderAnkleMatrix(limbIndex: number, limbAngles: LimbAngles) {
  const [leftKneePosition, rightKneePosition] = shoulderKneePositions(limbIndex, limbAngles.leftHipAngle, limbAngles.rightHipAngle);
  const anklePosition = kneesAnklePosition(leftKneePosition, rightKneePosition);
  const shoulderAnkleTranslation = new Vector3(0, anklePosition.y, anklePosition.x);

  return makeTransformationMatrix(
    shoulderAxes[limbIndex],
    makeShoulderAngle(limbIndex, limbAngles.shoulderAngle),
    shoulderAnkleTranslation
  );
}

export function forwardKinematics(limbIndex: number, limbAngles: LimbAngles) {
  return getPosition(bodyShoulderMatrix(limbIndex).multiply(shoulderAnkleMatrix(limbIndex, limbAngles)));
}
