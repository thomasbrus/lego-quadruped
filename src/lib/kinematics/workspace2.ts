import { degToRad } from "three/src/math/MathUtils.js";
import { backwardPose, downPose, forwardPose, leftPose, rightPose, tiltUpPose, upPose } from "../poses/presets";
import { solveBodyRotation, solveBodyTranslation } from "./ground2";

export const minRotationX = degToRad(-10);
export const maxRotationX = -minRotationX;
export const minRotationY = degToRad(-16);
export const maxRotationY = -minRotationY;
export const minRotationZ = solveBodyRotation(tiltUpPose()).z;
export const maxRotationZ = -minRotationZ;

export const minTranslationX = solveBodyTranslation(backwardPose()).x;
export const maxTranslationX = solveBodyTranslation(forwardPose()).x;
export const minTranslationY = solveBodyTranslation(downPose()).y;
export const maxTranslationY = solveBodyTranslation(upPose()).y;
export const minTranslationZ = solveBodyTranslation(leftPose()).z;
export const maxTranslationZ = solveBodyTranslation(rightPose()).z;
