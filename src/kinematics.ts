import { Vector3 } from "three";
import { LimbAngles } from "./store";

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

export function bodyForwardKinematics(_index: number, _limbAngles: LimbAngles) {}
export function limbForwardKinematics(_index: number, _limbAngles: LimbAngles) {}
