import { Euler, Matrix4, Quaternion, Vector2, Vector3 } from "three";
import { degToRad, radToDeg } from "three/src/math/MathUtils.js";
import { circleIntersection, CircleIntersectionError } from "./geometry";
import { Configuration, LimbConfiguration } from "./configurations";
import { just, Maybe, none } from "@sweet-monads/maybe";

const negativeXAxis = new Vector3(-1, 0, 0);
const positiveXAxis = new Vector3(1, 0, 0);
const negativeZAxis = new Vector3(0, 0, -1);

export const zeroAnchor = new Vector3(0, 0, 0);

export const shoulderAnchors = [new Vector3(13, 0, -13), new Vector3(13, 0, 13), new Vector3(-13, 0, -13), new Vector3(-13, 0, 13)];
export const shoulderAxis = negativeZAxis;

export const hipAnchors = [new Vector3(0, -5, -2), new Vector3(0, -5, 2)];
export const hipAxes = [negativeXAxis, positiveXAxis];

export const kneeAnchors = [new Vector3(-2, 0, -4), new Vector3(2, 0, 4)];
export const kneeAxes = [positiveXAxis, negativeXAxis];

const leftThighLength = new Vector2(kneeAnchors[0].y, kneeAnchors[0].z).length();
const rightThighLength = new Vector2(kneeAnchors[1].y, kneeAnchors[1].z).length();

export const shoulderAnkleAnchors = [new Vector3(0, -9, -3), new Vector3(0, -9, 3)];

export const ankleAnchors = [new Vector3(1, -7, 2), new Vector3(-1, -7, -2)];
export const ankleAxes = [positiveXAxis, negativeXAxis];

const leftShinLength = new Vector2(ankleAnchors[0].y, ankleAnchors[0].z).length();
const rightShinLength = new Vector2(ankleAnchors[1].y, ankleAnchors[1].z).length();

export const shoulderRange = 360 * (12 / 60);
export const hipRange = 90;

export class ForwardKinematicsError extends Error {}
export class InverseKinematicsError extends Error {}
export class OutOfRangeError extends Error {}

function getPosition(matrix: Matrix4) {
  return new Vector3().setFromMatrixPosition(matrix);
}

function getEulerRotation(matrix: Matrix4) {
  return new Euler().setFromRotationMatrix(matrix);
}

function createTransformationMatrix(axis: Vector3, angle: number, translation: Vector3) {
  const quaternion = new Quaternion().setFromAxisAngle(axis, angle);
  const translationMatrix = new Matrix4().makeTranslation(translation.x, translation.y, translation.z);
  return new Matrix4().makeRotationFromQuaternion(quaternion).multiply(translationMatrix);
}

function bodyShoulderPose(shoulderIndex: number) {
  const shoulderAnchor = shoulderAnchors[shoulderIndex];
  return new Matrix4().makeTranslation(shoulderAnchor.x, shoulderAnchor.y, shoulderAnchor.z);
}

function assertBetween(value: number, min: number, max: number) {
  if (value < min || value > max) {
    throw new OutOfRangeError(`Value is out of range: ${value} (${min}, ${max})`);
  }
}

export function shoulderAngleFromPercentage(percentage: number) {
  assertBetween(Math.round(percentage), -100, 100);
  return (degToRad(shoulderRange / 2) * percentage) / 100;
}

export function shoulderAngleFromRad(radians: number) {
  assertBetween(Math.round(radToDeg(radians)), -shoulderRange / 2, shoulderRange / 2);
  const degrees = radToDeg(radians);
  return (degrees / (shoulderRange / 2)) * 100;
}

export function hipAngleFromPercentage(percentage: number) {
  assertBetween(Math.round(percentage), -100, 100);
  return (degToRad(hipRange / 2) * percentage) / 100;
}

export function hipAngleFromRad(radians: number) {
  assertBetween(Math.round(radToDeg(radians)), -hipRange / 2, hipRange / 2);
  const degrees = radToDeg(radians);
  return (degrees / (hipRange / 2)) * 100;
}

function shoulderKneePositions(leftHipAngle: number, rightHipAngle: number) {
  const [leftHipAnchor, rightHipAnchor] = hipAnchors;

  const leftShoulderHipPose = createTransformationMatrix(shoulderAxis, 0, leftHipAnchor);
  const rightShoulderHipPose = createTransformationMatrix(shoulderAxis, 0, rightHipAnchor);

  const leftHipKneePose = createTransformationMatrix(hipAxes[0], degToRad(45) + hipAngleFromPercentage(leftHipAngle), kneeAnchors[0]);
  const rightHipKneePose = createTransformationMatrix(hipAxes[1], degToRad(45) + hipAngleFromPercentage(rightHipAngle), kneeAnchors[1]);

  const leftShoulderKneePose = leftShoulderHipPose.multiply(leftHipKneePose);
  const rightShoulderKneePose = rightShoulderHipPose.multiply(rightHipKneePose);

  return [getPosition(leftShoulderKneePose), getPosition(rightShoulderKneePose)];
}

function kneesAnklePosition(leftKneePosition: Vector3, rightKneePosition: Vector3) {
  const v1 = new Vector2(leftKneePosition.z, leftKneePosition.y);
  const v2 = new Vector2(rightKneePosition.z, rightKneePosition.y);

  try {
    return circleIntersection(v1, leftShinLength, v2, rightShinLength);
  } catch (e) {
    if (e instanceof CircleIntersectionError) throw new ForwardKinematicsError(`Cannot solve ankle position: ${e.message}`);
    throw e;
  }
}

function shoulderAnkleMatrix(limbConfiguration: LimbConfiguration) {
  const [leftKneePosition, rightKneePosition] = shoulderKneePositions(limbConfiguration.leftHipAngle, limbConfiguration.rightHipAngle);
  const position = kneesAnklePosition(leftKneePosition, rightKneePosition);
  const shoulderAnkleTranslation = new Vector3(0, position.y, position.x);

  return createTransformationMatrix(shoulderAxis, shoulderAngleFromPercentage(limbConfiguration.shoulderAngle), shoulderAnkleTranslation);
}

export function limbForwardKinematics(limbIndex: number, limbConfiguration: LimbConfiguration) {
  return getPosition(bodyShoulderPose(limbIndex).multiply(shoulderAnkleMatrix(limbConfiguration)));
}

export function limbInverseKinematics(limbIndex: number, endEffector: Vector3) {
  const shoulderAnchor = shoulderAnchors[limbIndex];
  const shoulderAnklePosition = new Vector3().copy(endEffector).sub(shoulderAnchor);
  const shoulderAngle = solveShoulderAngle(shoulderAnklePosition);
  const [leftHipAngle, rightHipAngle] = solveHipAngles(shoulderAnklePosition);

  return new LimbConfiguration(shoulderAngleFromRad(shoulderAngle), hipAngleFromRad(leftHipAngle), hipAngleFromRad(rightHipAngle));
}

export function forwardKinematics(configuration: Configuration) {
  return [0, 1, 2, 3].map((limbIndex) => limbForwardKinematics(limbIndex, configuration.getLimbConfiguration(limbIndex)));
}

export function inverseKinematics(endEffectors: Vector3[]): Maybe<Configuration> {
  try {
    const limbConfigurations = endEffectors.map((endEffector, i) => limbInverseKinematics(i, endEffector));
    return just(Configuration.fromLimbConfigurations(limbConfigurations));
  } catch (e) {
    if (e instanceof InverseKinematicsError) return none();
    if (e instanceof OutOfRangeError) return none();
    throw e;
  }
}

function solveShoulderAngle(shoulderAnklePosition: Vector3) {
  return -Math.atan2(shoulderAnklePosition.x, -shoulderAnklePosition.y);
}

function solveHipAngles(shoulderAnklePosition: Vector3) {
  const ankleX = shoulderAnklePosition.z;
  const ankleY = -Math.sqrt(shoulderAnklePosition.x ** 2 + shoulderAnklePosition.y ** 2);
  const anklePosition = new Vector2(ankleX, ankleY);

  const [leftHipAnchor, rightHipAnchor] = hipAnchors;

  const leftHipPosition = new Vector2(leftHipAnchor.z, leftHipAnchor.y);
  const rightHipPosition = new Vector2(rightHipAnchor.z, rightHipAnchor.y);

  try {
    const leftKneePosition = circleIntersection(leftHipPosition, leftThighLength, anklePosition, leftShinLength);
    const rightKneePosition = circleIntersection(anklePosition, rightShinLength, rightHipPosition, rightThighLength);
    const leftHipAngle = Math.atan2(leftHipPosition.x - leftKneePosition.x, leftHipPosition.y - leftKneePosition.y);
    const rightHipAngle = -Math.atan2(rightHipPosition.x - rightKneePosition.x, rightHipPosition.y - rightKneePosition.y);

    return [degToRad(45) - leftHipAngle, degToRad(45) - rightHipAngle];
  } catch (e) {
    if (e instanceof CircleIntersectionError) throw new InverseKinematicsError(`Cannot solve hip angles: ${e.message}`);
    throw e;
  }
}

function planeLimbForwardKinematics(limbIndex: number, rotation: Quaternion, translation: Vector3, scale: Vector3) {
  const plane = solvePlanePose(forwardKinematics(Configuration.zero()));
  const shoulderAnchor = shoulderAnchors[limbIndex].clone();
  const rotationMatrix = new Matrix4().makeRotationFromQuaternion(rotation);
  const translationMatrix = new Matrix4().makeTranslation(
    translation.x + shoulderAnchor.x * scale.x,
    translation.y + shoulderAnchor.y * scale.y,
    translation.z + shoulderAnchor.z * scale.z
  );
  const transformationMatrix = new Matrix4().multiplyMatrices(rotationMatrix, translationMatrix);

  return getPosition(plane.multiply(transformationMatrix));
}

export function planeForwardKinematics(rotation: Quaternion, translation: Vector3, scale: Vector3): Vector3[] {
  return [0, 1, 2, 3].map((limbIndex) => planeLimbForwardKinematics(limbIndex, rotation, translation, scale));
}

export function planeInverseKinematics(rotation: Quaternion, translation: Vector3, scale: Vector3): Maybe<Configuration> {
  const endEffectors = planeForwardKinematics(rotation, translation, scale);
  return inverseKinematics(endEffectors);
}

export function bodyInverseKinematics(rotation: Quaternion, translation: Vector3): Maybe<Configuration> {
  const inverseRotation = rotation.clone().invert();
  const inverseTranslation = translation.clone().negate();
  const scale = new Vector3(1, 1, 1);
  return planeInverseKinematics(inverseRotation, inverseTranslation, scale);
}

export const minBodyRotationX = degToRad(-5);
export const maxBodyRotationX = degToRad(5);
export const minBodyRotationY = degToRad(-5);
export const maxBodyRotationY = degToRad(5);
export const minBodyRotationZ = degToRad(-5);
export const maxBodyRotationZ = degToRad(5);

export function bodyRotationX(configuration: Configuration) {
  const plane = solvePlanePose(forwardKinematics(configuration));
  return -getEulerRotation(plane).x;
}

export function bodyRotationY(configuration: Configuration) {
  const plane = solvePlanePose(forwardKinematics(configuration));
  return -getEulerRotation(plane).y;
}

export function bodyRotationZ(configuration: Configuration) {
  const plane = solvePlanePose(forwardKinematics(configuration));
  return -getEulerRotation(plane).z;
}

export const zeroPositionX = bodyPositionX(Configuration.zero());
export const zeroPositionY = bodyPositionY(Configuration.zero());
export const zeroPositionZ = bodyPositionZ(Configuration.zero());
export const minBodyPositionX = bodyPositionX(Configuration.backward());
export const maxBodyPositionX = bodyPositionX(Configuration.forward());
export const minBodyPositionY = bodyPositionY(Configuration.down());
export const maxBodyPositionY = bodyPositionY(Configuration.up());
export const minBodyPositionZ = bodyPositionZ(Configuration.left());
export const maxBodyPositionZ = bodyPositionZ(Configuration.right());

export function bodyPositionX(configuration: Configuration) {
  const plane = solvePlanePose(forwardKinematics(configuration));
  return -getPosition(plane).x;
}

export function bodyPositionY(configuration: Configuration) {
  const plane = solvePlanePose(forwardKinematics(configuration));
  return -getPosition(plane).y;
}

export function bodyPositionZ(configuration: Configuration) {
  const plane = solvePlanePose(forwardKinematics(configuration));
  return -getPosition(plane).z;
}

export function bodyTranslationX(configuration: Configuration) {
  return bodyPositionX(configuration) - zeroPositionX;
}

export function bodyTranslationY(configuration: Configuration) {
  return bodyPositionY(configuration) - zeroPositionY;
}

export function bodyTranslationZ(configuration: Configuration) {
  return bodyPositionZ(configuration) - zeroPositionZ;
}

export function solvePlanePose(planePoints: Vector3[]) {
  const shoulderPlanePoints = planePoints.map((_e, i) => getPosition(bodyShoulderPose(i)));
  const shoulderNormal = calculatePlaneNormal(shoulderPlanePoints);
  const supportNormal = calculatePlaneNormal(planePoints);

  const quaternion = new Quaternion().setFromUnitVectors(shoulderNormal, supportNormal);
  const rotationMatrix = new Matrix4().makeRotationFromQuaternion(quaternion);

  const shoulderCentroid = calculateCentroid(shoulderPlanePoints);
  const supportCentroid = calculateCentroid(planePoints);
  const translationVector = supportCentroid.clone().sub(shoulderCentroid);
  const translationMatrix = new Matrix4().makeTranslation(translationVector.x, translationVector.y, translationVector.z);

  return new Matrix4().multiplyMatrices(translationMatrix, rotationMatrix);
}

function calculatePlaneNormal(points: Vector3[]) {
  const v1 = points[1].clone().sub(points[0]);
  const v2 = points[2].clone().sub(points[0]);
  return v1.cross(v2).normalize();
}

function calculateCentroid(points: Vector3[]) {
  const centroid = new Vector3();
  points.forEach((point) => centroid.add(point));
  return centroid.divideScalar(points.length);
}
