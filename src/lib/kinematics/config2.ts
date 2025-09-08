import { Vector3 } from "three";
import { Frame } from "./frame";
import { degToRad } from "three/src/math/MathUtils.js";

const positiveXAxis = new Vector3(1, 0, 0);
const negativeXAxis = new Vector3(1, 0, 0);
const positiveYAxis = new Vector3(0, 1, 0);
const positiveZAxis = new Vector3(0, 0, 1);
const negativeZAxis = new Vector3(0, 0, -1);

export const hipAbductionRange = 45;
export const hipFlexionRange = 90;
export const kneeFlexionRange = 180;

export const legFrames = [
  new Frame({ axis: positiveYAxis, offset: new Vector3(9, 0, -13) }),
  new Frame({ axis: positiveYAxis, offset: new Vector3(9, 0, 13) }),
  new Frame({ axis: positiveYAxis, offset: new Vector3(-9, 0, -13) }),
  new Frame({ axis: positiveYAxis, offset: new Vector3(-9, 0, 13) }),
];

export const hipAbductionFrames = [
  new Frame({ axis: positiveXAxis, offset: new Vector3(8, 0, 0) }),
  new Frame({ axis: positiveXAxis, offset: new Vector3(8, 0, 0) }),
  new Frame({ axis: negativeXAxis, offset: new Vector3(-8, 0, 0) }),
  new Frame({ axis: negativeXAxis, offset: new Vector3(-8, 0, 0) }),
];

export const hipFlexionFrames = [
  new Frame({ axis: negativeZAxis, offset: new Vector3(0, -7, 0) }),
  new Frame({ axis: negativeZAxis, offset: new Vector3(0, -7, 0) }),
  new Frame({ axis: positiveZAxis, offset: new Vector3(0, -7, 0) }),
  new Frame({ axis: positiveZAxis, offset: new Vector3(0, -7, 0) }),
];

export const kneeFlexionFrames = [
  new Frame({ axis: negativeZAxis, offset: new Vector3(0, -8, 0) }),
  new Frame({ axis: negativeZAxis, offset: new Vector3(0, -8, 0) }),
  new Frame({ axis: positiveZAxis, offset: new Vector3(0, -8, 0) }),
  new Frame({ axis: positiveZAxis, offset: new Vector3(0, -8, 0) }),
];

export const motorMaxSpeed = 1000; // Degrees per second
export const hipAbductionMotorMaxSpeed = motorMaxSpeed * (8 / 60);
export const hipFlexionMotorMaxSpeed = motorMaxSpeed * (12 / 60);
export const kneeMotorMaxSpeed = motorMaxSpeed * (12 / 60);
