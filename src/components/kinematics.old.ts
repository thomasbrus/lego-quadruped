import { Euler, Matrix4, Quaternion, Vector2, Vector3 } from "three";
import { degToRad, radToDeg } from "three/src/math/MathUtils.js";
import { circleIntersection, CircleIntersectionError } from "../lib/geometry";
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

export const ankleAnchors = [new Vector3(1, -7, 2), new Vector3(-1, -7, -2)];
export const ankleAxes = [positiveXAxis, negativeXAxis];

const leftShinLength = new Vector2(ankleAnchors[0].y, ankleAnchors[0].z).length();
const rightShinLength = new Vector2(ankleAnchors[1].y, ankleAnchors[1].z).length();

export const shoulderRange = 360 * (12 / 60);
export const hipRange = 90;

function getPosition(matrix: Matrix4): Vector3 {
  return new Vector3().setFromMatrixPosition(matrix);
}

function makeJointMatrix(axis: Vector3, angle: number, translation: Vector3): Matrix4 {
  const quaternion = new Quaternion().setFromAxisAngle(axis, angle);
  const translationMatrix = new Matrix4().makeTranslation(translation.x, translation.y, translation.z);
  return new Matrix4().makeRotationFromQuaternion(quaternion).multiply(translationMatrix);
}

function bodyShoulderMatrix(shoulderIndex: number): Matrix4 {
  const shoulderAnchor = shoulderAnchors[shoulderIndex];
  return new Matrix4().makeTranslation(shoulderAnchor.x, shoulderAnchor.y, shoulderAnchor.z);
}

function assertBetween(value: number, min: number, max: number): void {
  if (value < min || value > max) {
    throw new OutOfRangeError(`Value is out of range: ${value} (${min}, ${max})`);
  }
}

export function shoulderAngleFromPercentage(percentage: number): number {
  assertBetween(Math.round(percentage), -100, 100);
  return (degToRad(shoulderRange / 2) * percentage) / 100;
}

export function shoulderAngleFromRad(radians: number): number {
  assertBetween(Math.round(radToDeg(radians)), -shoulderRange / 2, shoulderRange / 2);
  const degrees = radToDeg(radians);
  return (degrees / (shoulderRange / 2)) * 100;
}

export function hipAngleFromPercentage(percentage: number): number {
  assertBetween(Math.round(percentage), -100, 100);
  return (degToRad(hipRange / 2) * percentage) / 100;
}

export function hipAngleFromRad(radians: number): number {
  assertBetween(Math.round(radToDeg(radians)), -hipRange / 2, hipRange / 2);
  const degrees = radToDeg(radians);
  return (degrees / (hipRange / 2)) * 100;
}

function shoulderKneePositions(leftHipAngle: number, rightHipAngle: number): [Vector3, Vector3] {
  const [leftHipAnchor, rightHipAnchor] = hipAnchors;

  const leftShoulderHipPose = makeJointMatrix(shoulderAxis, 0, leftHipAnchor);
  const rightShoulderHipPose = makeJointMatrix(shoulderAxis, 0, rightHipAnchor);

  const leftHipKneePose = makeJointMatrix(hipAxes[0], degToRad(45) + hipAngleFromPercentage(leftHipAngle), kneeAnchors[0]);
  const rightHipKneePose = makeJointMatrix(hipAxes[1], degToRad(45) + hipAngleFromPercentage(rightHipAngle), kneeAnchors[1]);

  const leftShoulderKneePose = leftShoulderHipPose.multiply(leftHipKneePose);
  const rightShoulderKneePose = rightShoulderHipPose.multiply(rightHipKneePose);

  return [getPosition(leftShoulderKneePose), getPosition(rightShoulderKneePose)];
}

function kneesAnklePosition(leftKneePosition: Vector3, rightKneePosition: Vector3): Vector2 {
  const v1 = new Vector2(leftKneePosition.z, leftKneePosition.y);
  const v2 = new Vector2(rightKneePosition.z, rightKneePosition.y);

  try {
    return circleIntersection(v1, leftShinLength, v2, rightShinLength);
  } catch (e) {
    if (e instanceof CircleIntersectionError) throw new ForwardKinematicsError(`Cannot solve ankle position: ${e.message}`);
    throw e;
  }
}

function shoulderAnkleMatrix(jointAngles: LimbPose): Matrix4 {
  const [leftKneePosition, rightKneePosition] = shoulderKneePositions(jointAngles.leftHipAngle, jointAngles.rightHipAngle);
  const position = kneesAnklePosition(leftKneePosition, rightKneePosition);
  const shoulderAnkleTranslation = new Vector3(0, position.y, position.x);

  return makeJointMatrix(shoulderAxis, shoulderAngleFromPercentage(jointAngles.shoulderAngle), shoulderAnkleTranslation);
}

function getEndEffectorPosition(index: number, jointAngles: LimbPose): Vector3 {
  return getPosition(bodyShoulderMatrix(index).multiply(shoulderAnkleMatrix(jointAngles)));
}

export function getEndEffectorPositions(pose: Pose): Vector3[] {
  return [0, 1, 2, 3].map((index) => getEndEffectorPosition(index, pose.limbPoses[index]));
}

function solveShoulderAngle(shoulderAnklePosition: Vector3): number {
  return -Math.atan2(shoulderAnklePosition.x, -shoulderAnklePosition.y);
}

function solveHipAngles(shoulderAnklePosition: Vector3): [number, number] {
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

export class Pose {
  constructor(public limbPoses: LimbPose[]) {
    this.limbPoses = limbPoses;
  }

  getLimbPose(index: number): LimbPose {
    return this.limbPoses[index];
  }

  getFrontHipAngles(): number[] {
    return [
      this.limbPoses[0].leftHipAngle,
      this.limbPoses[0].rightHipAngle,
      this.limbPoses[1].leftHipAngle,
      this.limbPoses[1].rightHipAngle,
    ];
  }

  getBackHipAngles(): number[] {
    return [
      this.limbPoses[2].leftHipAngle,
      this.limbPoses[2].rightHipAngle,
      this.limbPoses[3].leftHipAngle,
      this.limbPoses[3].rightHipAngle,
    ];
  }

  getShoulderAngles(): number[] {
    return this.limbPoses.map((config) => config.shoulderAngle);
  }

  static fromLimbPose(limbPose: LimbPose): Pose {
    return new Pose([limbPose, limbPose, limbPose, limbPose]);
  }

  static zero() {
    return Pose.fromLimbPose(LimbPose.zero());
  }

  static up() {
    return Pose.fromLimbPose(LimbPose.up());
  }

  static down() {
    return Pose.fromLimbPose(LimbPose.down());
  }

  static left() {
    return Pose.fromLimbPose(LimbPose.left());
  }

  static right() {
    return Pose.fromLimbPose(LimbPose.right());
  }

  static forward() {
    return Pose.fromLimbPose(LimbPose.forward());
  }

  static backward() {
    return Pose.fromLimbPose(LimbPose.backward());
  }
}

export class LimbPose {
  constructor(
    public shoulderAngle: number,
    public leftHipAngle: number,
    public rightHipAngle: number
  ) {
    this.shoulderAngle = shoulderAngle;
    this.leftHipAngle = leftHipAngle;
    this.rightHipAngle = rightHipAngle;
  }

  static zero() {
    return new LimbPose(0, 0, 0);
  }

  static up() {
    return new LimbPose(0, 100, 100);
  }

  static down() {
    return new LimbPose(0, -100, -100);
  }

  static left() {
    return new LimbPose(0, 100, -100);
  }

  static right() {
    return new LimbPose(0, -100, 100);
  }

  static forward() {
    return new LimbPose(100, 100, 100);
  }

  static backward() {
    return new LimbPose(-100, 100, 100);
  }
}

function solveLimbPose(index: number, endEffector: Vector3): LimbPose {
  const shoulderAnchor = shoulderAnchors[index];
  const shoulderAnklePosition = new Vector3().copy(endEffector).sub(shoulderAnchor);
  const shoulderAngle = solveShoulderAngle(shoulderAnklePosition);
  const [leftHipAngle, rightHipAngle] = solveHipAngles(shoulderAnklePosition);

  return new LimbPose(shoulderAngleFromRad(shoulderAngle), hipAngleFromRad(leftHipAngle), hipAngleFromRad(rightHipAngle));
}

export function solvePose(endEffectors: Vector3[]): Maybe<Pose> {
  try {
    const limbPoses = endEffectors.map((endEffector, i) => solveLimbPose(i, endEffector));
    return just(new Pose(limbPoses));
  } catch (e) {
    if (e instanceof InverseKinematicsError) return none();
    if (e instanceof OutOfRangeError) return none();
    throw e;
  }
}

function solveCounteractLimbPose(index: number, bodyRotation: Euler, bodyTranslation: Vector3): LimbPose {
  const zeroEndEffector = getEndEffectorPosition(index, LimbPose.zero());

  const bodyRotationMatrix = new Matrix4().makeRotationFromEuler(bodyRotation);
  const endEffectorTranslationMatrix = new Matrix4().makeTranslation(zeroEndEffector.x, zeroEndEffector.y, zeroEndEffector.z);
  const transformedEndEffectorMatrix = bodyRotationMatrix.multiply(endEffectorTranslationMatrix);

  const counteract = getPosition(transformedEndEffectorMatrix).sub(zeroEndEffector);
  const counteractMatrix = new Matrix4().makeTranslation(counteract.x, counteract.y, counteract.z);
  const bodyTranslationMatrix = new Matrix4().makeTranslation(bodyTranslation.x, bodyTranslation.y, bodyTranslation.z);

  const endEffector = getPosition(transformedEndEffectorMatrix.multiply(counteractMatrix).multiply(bodyTranslationMatrix));

  return solveLimbPose(index, endEffector);
}

export function solveCounteractPose(bodyRotation: Euler, bodyTranslation: Vector3): Maybe<Pose> {
  try {
    const limbPoses = [0, 1, 2, 3].map((index) => solveCounteractLimbPose(index, bodyRotation, bodyTranslation));
    return just(new Pose(limbPoses));
  } catch (e) {
    if (e instanceof InverseKinematicsError) return none();
    if (e instanceof OutOfRangeError) return none();
    throw e;
  }
}

export function solveBodyRotation(_pose: Pose): Euler {
  return new Euler();
}

export function solveBodyTranslation(_pose: Pose): Vector3 {
  return new Vector3();
}

export class BodyRotation {
  constructor(
    public x: number,
    public y: number,
    public z: number
  ) {
    this.x = x;
    this.y = y;
    this.z = z;
  }

  public static minX = degToRad(-5);
  public static maxX = degToRad(5);
  public static minY = degToRad(-5);
  public static maxY = degToRad(5);
  public static minZ = degToRad(-5);
  public static maxZ = degToRad(5);
}

export class BodyTranslation {
  constructor(
    public x: number,
    public y: number,
    public z: number
  ) {
    this.x = x;
    this.y = y;
    this.z = z;
  }

  public static minX = solveBodyTranslation(Pose.backward()).x;
  public static maxX = solveBodyTranslation(Pose.forward()).x;
  public static minY = solveBodyTranslation(Pose.down()).y;
  public static maxY = solveBodyTranslation(Pose.up()).y;
  public static minZ = solveBodyTranslation(Pose.left()).z;
  public static maxZ = solveBodyTranslation(Pose.right()).z;
}

export const minBodyRotationX = degToRad(-5);
export const maxBodyRotationX = degToRad(5);
export const minBodyRotationY = degToRad(-5);
export const maxBodyRotationY = degToRad(5);
export const minBodyRotationZ = degToRad(-5);
export const maxBodyRotationZ = degToRad(5);

export const zeroPositionX = solveBodyTranslation(Pose.zero()).x;
export const zeroPositionY = solveBodyTranslation(Pose.zero()).y;
export const zeroPositionZ = solveBodyTranslation(Pose.zero()).z;
export const minBodyPositionX = solveBodyTranslation(Pose.backward()).x;
export const maxBodyPositionX = solveBodyTranslation(Pose.forward()).x;
export const minBodyPositionY = solveBodyTranslation(Pose.down()).y;
export const maxBodyPositionY = solveBodyTranslation(Pose.up()).y;
export const minBodyPositionZ = solveBodyTranslation(Pose.left()).z;
export const maxBodyPositionZ = solveBodyTranslation(Pose.right()).z;

// function planeLimbForwardKinematics(index: number, rotation: Quaternion, translation: Vector3, scale: Vector3) {
//   const plane = solvePlanePose(forwardKinematics(Configuration.zero()));
//   const shoulderAnchor = shoulderAnchors[index].clone();
//   const rotationMatrix = new Matrix4().makeRotationFromQuaternion(rotation);
//   const translationMatrix = new Matrix4().makeTranslation(
//     translation.x + shoulderAnchor.x * scale.x,
//     translation.y + shoulderAnchor.y * scale.y,
//     translation.z + shoulderAnchor.z * scale.z
//   );
//   const transformationMatrix = new Matrix4().multiplyMatrices(rotationMatrix, translationMatrix);

//   return getPosition(plane.multiply(transformationMatrix));
// }

// export function planeForwardKinematics(rotation: Quaternion, translation: Vector3, scale: Vector3): Vector3[] {
//   return [0, 1, 2, 3].map((index) => planeLimbForwardKinematics(index, rotation, translation, scale));
// }

// export function planeInverseKinematics(rotation: Quaternion, translation: Vector3, scale: Vector3): Maybe<Configuration> {
//   const endEffectors = planeForwardKinematics(rotation, translation, scale);
//   return inverseKinematics(endEffectors);
// }

// export function counteractPoses(rotation: Quaternion, translation: Vector3): Matrix4[] {
//   const zeroEndEffectors = forwardKinematics(Configuration.zero());

//   const transformationMatrices = zeroEndEffectors.map((zeroEndEffector) => {
//     const translationMatrix = new Matrix4().makeTranslation(zeroEndEffector.x, zeroEndEffector.y, zeroEndEffector.z);
//     return new Matrix4().makeRotationFromQuaternion(rotation).multiply(translationMatrix);
//   });

//   const displacementMatrices = transformationMatrices.map((matrix, index) => {
//     const zeroEndEffector = zeroEndEffectors[index];
//     const transformedEndEffector = getPosition(matrix);
//     const displacement = transformedEndEffector.clone().sub(zeroEndEffector);

//     return new Matrix4().makeTranslation(displacement.x, displacement.y, displacement.z);
//   });

//   // TODO: Apply translation
//   // ...

//   return displacementMatrices.map((displacementMatrix, index) => {
//     return transformationMatrices[index].multiply(displacementMatrix);
//   });
// }

// export function bodyRotationX(limbPose: LimbPose) {
//   const { quaternion } = solvePlaneTransformation(forwardKinematics(limbPose));
//   return -new Euler().setFromQuaternion(quaternion).x;
// }
// export function bodyRotationY(limbPose: LimbPose) {
//   const { quaternion } = solvePlaneTransformation(forwardKinematics(limbPose));
//   return -new Euler().setFromQuaternion(quaternion).y;
// }
// export function bodyRotationZ(limbPose: LimbPose) {
//   const { quaternion } = solvePlaneTransformation(forwardKinematics(limbPose));
//   return -new Euler().setFromQuaternion(quaternion).z;
// }

// export function bodyPositionX(limbPose: LimbPose) {
//   const plane = solvePlanePose(forwardKinematics(limbPose));
//   return -getPosition(plane).x;
// }

// export function bodyPositionY(limbPose: LimbPose) {
//   const plane = solvePlanePose(forwardKinematics(limbPose));
//   return -getPosition(plane).y;
// }

// export function bodyPositionZ(limbPose: LimbPose) {
//   const plane = solvePlanePose(forwardKinematics(limbPose));
//   return -getPosition(plane).z;
// }

// export function bodyTranslationX(limbPose: LimbPose) {
//   return bodyPositionX(limbPose) - zeroPositionX;
// }

// export function bodyTranslationY(limbPose: LimbPose) {
//   return bodyPositionY(limbPose) - zeroPositionY;
// }

// export function bodyTranslationZ(limbPose: LimbPose) {
//   return bodyPositionZ(limbPose) - zeroPositionZ;
// }

// export function solvePlanePose(planePoints: Vector3[]) {
//   const { quaternion, translation } = solvePlaneTransformation(planePoints);

//   const rotationMatrix = new Matrix4().makeRotationFromQuaternion(quaternion);
//   const translationMatrix = new Matrix4().makeTranslation(translation.x, translation.y, translation.z);

//   return new Matrix4().multiplyMatrices(translationMatrix, rotationMatrix);
// }

// function solvePlaneTransformation(planePoints: Vector3[]) {
//   const shoulderPlanePoints = planePoints.map((_e, i) => getPosition(bodyShoulderMatrix(i)));
//   const shoulderNormal = calculatePlaneNormal(shoulderPlanePoints);
//   const supportNormal = calculatePlaneNormal(planePoints);

//   const quaternion = new Quaternion().setFromUnitVectors(shoulderNormal, supportNormal);

//   const shoulderCentroid = calculateCentroid(shoulderPlanePoints);
//   const supportCentroid = calculateCentroid(planePoints);
//   const translation = supportCentroid.clone().sub(shoulderCentroid);

//   return { quaternion, translation };
// }

// function calculatePlaneNormal(points: Vector3[]) {
//   const v1 = points[1].clone().sub(points[0]);
//   const v2 = points[2].clone().sub(points[0]);
//   return v1.cross(v2).normalize();
// }

// function calculateCentroid(points: Vector3[]) {
//   const centroid = new Vector3();
//   points.forEach((point) => centroid.add(point));
//   return centroid.divideScalar(points.length);
// }
