import { Pose } from "../poses/pose2";
import { solveBodyRotation, solveBodyTranslation } from "./ground2";

export const minRotationX = solveBodyRotation(Pose.fallLeft()).x * 0.51;
export const maxRotationX = solveBodyRotation(Pose.fallRight()).x * 0.51;
export const minRotationY = solveBodyRotation(Pose.turnLeft()).y * 0.83;
export const maxRotationY = solveBodyRotation(Pose.turnRight()).y * 0.83;
export const minRotationZ = solveBodyRotation(Pose.fallForward()).z;
export const maxRotationZ = solveBodyRotation(Pose.fallBackward()).z;

export const minTranslationX = solveBodyTranslation(Pose.backward()).x;
export const maxTranslationX = solveBodyTranslation(Pose.forward()).x;
export const minTranslationY = solveBodyTranslation(Pose.down()).y;
export const maxTranslationY = solveBodyTranslation(Pose.up()).y;
export const minTranslationZ = solveBodyTranslation(Pose.left()).z;
export const maxTranslationZ = solveBodyTranslation(Pose.right()).z;
