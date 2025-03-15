import { expect, test, describe } from "vitest";
import { degToRad } from "three/src/math/MathUtils.js";
import { counteractKinematics } from "./counteract";
import { Euler, Vector3 } from "three";

describe("counteractKinematics", () => {
  test("returns the correct initial position", () => {
    const [limbPose] = counteractKinematics(new Euler(), new Vector3()).unwrap().limbPoses;
    expect(limbPose.shoulderAngle).toBeCloseTo(0);
    expect(limbPose.leftHipAngle).toBeCloseTo(0);
    expect(limbPose.rightHipAngle).toBeCloseTo(0);
  });

  test("it handles rotation along the x-axis", () => {
    const [frontLeftLimbPose, frontRightLimbPose] = counteractKinematics(new Euler(degToRad(2), 0, 0), new Vector3()).unwrap().limbPoses;

    expect(frontLeftLimbPose.shoulderAngle).toBeCloseTo(0);
    expect(frontLeftLimbPose.leftHipAngle).toBeCloseTo(-41.59);
    expect(frontLeftLimbPose.rightHipAngle).toBeCloseTo(0.19);

    expect(frontRightLimbPose.shoulderAngle).toBeCloseTo(0);
    expect(frontRightLimbPose.leftHipAngle).toBeCloseTo(4.39);
    expect(frontRightLimbPose.rightHipAngle).toBeCloseTo(42.39);
  });

  test("it handles rotation along the y-axis", () => {
    const [frontLeftLimbPose, frontRightLimbPose] = counteractKinematics(new Euler(0, degToRad(7), 0), new Vector3()).unwrap().limbPoses;

    expect(frontLeftLimbPose.shoulderAngle).toBeCloseTo(41.37);
    expect(frontLeftLimbPose.leftHipAngle).toBeCloseTo(-33.94);
    expect(frontLeftLimbPose.rightHipAngle).toBeCloseTo(77.2);

    expect(frontRightLimbPose.shoulderAngle).toBeCloseTo(-32.61);
    expect(frontRightLimbPose.leftHipAngle).toBeCloseTo(-47.59);
    expect(frontRightLimbPose.rightHipAngle).toBeCloseTo(95.5);
  });

  test("it handles rotation along the z-axis", () => {
    const [frontLeftLimbPose, _, backLeftLimbPose] = counteractKinematics(new Euler(0, 0, degToRad(6)), new Vector3()).unwrap().limbPoses;

    expect(frontLeftLimbPose.shoulderAngle).toBeCloseTo(-37.61);
    expect(frontLeftLimbPose.leftHipAngle).toBeCloseTo(-61.23);
    expect(frontLeftLimbPose.rightHipAngle).toBeCloseTo(-61.23);

    expect(backLeftLimbPose.shoulderAngle).toBeCloseTo(-30.5);
    expect(backLeftLimbPose.leftHipAngle).toBeCloseTo(98.11);
    expect(backLeftLimbPose.rightHipAngle).toBeCloseTo(98.11);
  });
});
