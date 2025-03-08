import { Matrix4, Quaternion, Vector2, Vector3 } from "three";
import { degToRad, radToDeg } from "three/src/math/MathUtils.js";
import { circleIntersection } from "./geometry";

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

const leftThighLength = new Vector2(kneeAnchors[0].y, kneeAnchors[0].z).length();
const rightThighLength = new Vector2(kneeAnchors[1].y, kneeAnchors[1].z).length();

export const shoulderAnkleAnchors = [new Vector3(0, -9, -3), new Vector3(0, -9, 3)];

export const ankleAnchors = [new Vector3(0, -7, 2), new Vector3(0, -7, -2)];
export const ankleAxes = [positiveXAxis, negativeXAxis];

const leftShinLength = new Vector2(ankleAnchors[0].y, ankleAnchors[0].z).length();
const rightShinLength = new Vector2(ankleAnchors[1].y, ankleAnchors[1].z).length();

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

export function shoulderAngleRad(shoulderIndex: number, percentage: number) {
  const sign = shoulderIndex % 2 === 0 ? 1 : -1;
  return (sign * (degToRad(shoulderRange / 2) * percentage)) / 200;
}

export function hipAngleRad(percentage: number) {
  return degToRad(45) + (degToRad(hipRange) * percentage) / 200;
}

function shoulderAnglePercentage(radians: number) {
  const degrees = radToDeg(radians);
  return (degrees * 200) / (shoulderRange / 2);
}

function shoulderKneePositions(shoulderIndex: number, leftHipAngle: number, rightHipAngle: number) {
  const shoulderAxis = shoulderAxes[shoulderIndex];
  const [leftHipAnchor, rightHipAnchor] = hipAnchorsForShoulder(shoulderIndex);

  const shoulderLeftHipMatrix = makeTransformationMatrix(shoulderAxis, 0, leftHipAnchor);
  const shoulderRightHipMatrix = makeTransformationMatrix(shoulderAxis, 0, rightHipAnchor);

  const leftHipMatrix = makeTransformationMatrix(hipAxes[0], hipAngleRad(leftHipAngle), kneeAnchors[0]);
  const rightHipMatrix = makeTransformationMatrix(hipAxes[1], hipAngleRad(rightHipAngle), kneeAnchors[1]);

  const leftKneeMatrix = shoulderLeftHipMatrix.multiply(leftHipMatrix);
  const rightKneeMatrix = shoulderRightHipMatrix.multiply(rightHipMatrix);

  return [getPosition(leftKneeMatrix), getPosition(rightKneeMatrix)];
}

function kneesAnklePosition(leftKneePosition: Vector3, rightKneePosition: Vector3) {
  const v1 = new Vector2(leftKneePosition.z, leftKneePosition.y);
  const v2 = new Vector2(rightKneePosition.z, rightKneePosition.y);

  return circleIntersection(v1, leftShinLength, v2, rightShinLength);
}

function shoulderAnkleMatrix(limbIndex: number, limbAngles: LimbAngles) {
  const [leftKneePosition, rightKneePosition] = shoulderKneePositions(limbIndex, limbAngles.leftHipAngle, limbAngles.rightHipAngle);
  const position = kneesAnklePosition(leftKneePosition, rightKneePosition);
  const shoulderAnkleTranslation = new Vector3(0, position.y, position.x);

  return makeTransformationMatrix(shoulderAxes[limbIndex], shoulderAngleRad(limbIndex, limbAngles.shoulderAngle), shoulderAnkleTranslation);
}

export function forwardKinematics(limbIndex: number, limbAngles: LimbAngles) {
  return getPosition(bodyShoulderMatrix(limbIndex).multiply(shoulderAnkleMatrix(limbIndex, limbAngles)));
}

// Returns the limb angles for a given ankle position
export function inverseKinematics(limbIndex: number, bodyAnklePosition: Vector3) {
  console.log("bodyAnklePosition", bodyAnklePosition);

  // Let's first substract the shoulder anchor position from the ankle position
  const shoulderAnchor = shoulderAnchors[limbIndex];
  const shoulderAnklePosition = new Vector3().copy(bodyAnklePosition).sub(shoulderAnchor);

  // Now we can calculate the shoulder angle
  const shoulderAngle = solveShoulderAngle(shoulderAnklePosition);

  // And then the hip angles
  const [leftHipAngle, rightHipAngle] = solveHipAngles(shoulderAnklePosition);

  return {
    shoulderAngle: shoulderAnglePercentage(shoulderAngle),
    leftHipAngle: shoulderAnglePercentage(leftHipAngle),
    rightHipAngle: shoulderAnglePercentage(rightHipAngle),
  };
}

function solveShoulderAngle(shoulderAnklePosition: Vector3) {
  return Math.atan2(shoulderAnklePosition.x, -shoulderAnklePosition.y);
}

function solveHipAngles(shoulderAnklePosition: Vector3) {
  const ankleX = shoulderAnklePosition.z;
  const ankleY = -Math.sqrt(shoulderAnklePosition.x ** 2 + shoulderAnklePosition.y ** 2);
  const anklePosition = new Vector2(ankleX, ankleY);

  const [leftHipAnchor, rightHipAnchor] = hipAnchorsForShoulder(0);

  const leftHipPosition = new Vector2(leftHipAnchor.z, leftHipAnchor.y);
  const rightHipPosition = new Vector2(rightHipAnchor.z, rightHipAnchor.y);

  const leftKneePosition = circleIntersection(leftHipPosition, leftThighLength, anklePosition, leftShinLength);
  const rightKneePosition = circleIntersection(rightHipPosition, rightThighLength, anklePosition, rightShinLength);

  console.log("leftKneePosition", leftKneePosition);
  console.log("rightKneePosition", rightKneePosition);

  return [0, 0];
}
