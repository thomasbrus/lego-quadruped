import { Matrix4, Quaternion, Vector3 } from "three";
import { LimbAngles } from "../store";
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

export const ankleAnchors = [new Vector3(0, -9, -3), new Vector3(0, -9, 3)];
export const ankleAxes = [positiveXAxis, negativeXAxis];

function hipAnchorsForShoulder(shoulderIndex: number) {
  if (shoulderIndex === 0 || shoulderIndex === 2) {
    return [hipAnchors[0], hipAnchors[1]];
  } else {
    return [hipAnchors[2], hipAnchors[3]];
  }
}

export function bodyShoulderMatrix(shoulderIndex: number) {
  const shoulderAnchor = shoulderAnchors[shoulderIndex];
  return new Matrix4().makeTranslation(shoulderAnchor.x, shoulderAnchor.y, shoulderAnchor.z);
}

function makeTransformationMatrix(axis: Vector3, angle: number, translation: Vector3) {
  const quaternion = new Quaternion().setFromAxisAngle(axis, angle);
  return new Matrix4()
    .makeRotationFromQuaternion(quaternion)
    .multiply(new Matrix4().makeTranslation(translation.x, translation.y, translation.z));
}

export function shoulderKneeMatrixes(shoulderIndex: number, limbAngles: LimbAngles) {
  const shoulderAxis = shoulderAxes[shoulderIndex];

  const [leftHipAnchor, rightHipAnchor] = hipAnchorsForShoulder(shoulderIndex);

  const shoulderLeftHipMatrix = makeTransformationMatrix(shoulderAxis, limbAngles.shoulderAngle, leftHipAnchor);
  const shoulderRightHipMatrix = makeTransformationMatrix(shoulderAxis, limbAngles.shoulderAngle, rightHipAnchor);

  const hipLeftKneeMatrix = makeTransformationMatrix(hipAxes[0], limbAngles.leftHipAngle, kneeAnchors[0]);
  const hipRightKneeMatrix = makeTransformationMatrix(hipAxes[1], limbAngles.rightHipAngle, kneeAnchors[1]);

  return [shoulderLeftHipMatrix.multiply(hipLeftKneeMatrix), shoulderRightHipMatrix.multiply(hipRightKneeMatrix)];
}

export function getPosition(matrix: Matrix4) {
  const position = new Vector3();
  matrix.decompose(position, new Quaternion(), new Vector3());
  return position;
}

function getPositions(matrices: Matrix4[]) {
  return matrices.map(getPosition);
}

console.log(getPosition(bodyShoulderMatrix(0)));
console.log(getPositions(shoulderKneeMatrixes(0, { shoulderAngle: degToRad(0), leftHipAngle: degToRad(0), rightHipAngle: degToRad(0) })));

export function bodyForwardKinematics(_limbIndex: number, _limbAngles: LimbAngles) {}
export function limbForwardKinematics(_limbIndex: number, _limbAngles: LimbAngles) {}
