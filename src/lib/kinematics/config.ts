import { Vector2, Vector3 } from "three";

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

export const leftThighLength = new Vector2(kneeAnchors[0].y, kneeAnchors[0].z).length();
export const rightThighLength = new Vector2(kneeAnchors[1].y, kneeAnchors[1].z).length();

export const ankleAnchors = [new Vector3(1, -7, 2), new Vector3(-1, -7, -2)];
export const ankleAxes = [positiveXAxis, negativeXAxis];

export const leftShinLength = new Vector2(ankleAnchors[0].y, ankleAnchors[0].z).length();
export const rightShinLength = new Vector2(ankleAnchors[1].y, ankleAnchors[1].z).length();

export const shoulderRange = 360 * (12 / 60);
export const hipRange = 90;

export const motorMaxSpeed = 1000; // Degrees per second
export const shoulderMotorMaxSpeed = motorMaxSpeed * (12 / 60);
export const hipMotorMaxSpeed = motorMaxSpeed * (8 / 24);
