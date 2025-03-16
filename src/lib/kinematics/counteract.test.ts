import { expect, test, describe } from "vitest";
import { degToRad } from "three/src/math/MathUtils.js";
import { counteractKinematics } from "./counteract";
import { Quaternion, Vector3 } from "three";

describe("counteractKinematics", () => {
  test("returns the correct initial position", () => {
    const [limbPose] = counteractKinematics(new Quaternion(), new Vector3()).unwrap().limbPoses;
    expect(limbPose.shoulderAngle).toBeCloseTo(0);
    expect(limbPose.leftHipAngle).toBeCloseTo(-16.57);
    expect(limbPose.rightHipAngle).toBeCloseTo(-16.57);
  });

  test("it handles rotation along the x-axis", () => {
    const quaternion = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), degToRad(2));
    const [frontLeftLimbPose, frontRightLimbPose] = counteractKinematics(quaternion, new Vector3()).unwrap().limbPoses;

    expect(frontLeftLimbPose.shoulderAngle).toBeCloseTo(0);
    expect(frontLeftLimbPose.leftHipAngle).toBeCloseTo(-37.1);
    expect(frontLeftLimbPose.rightHipAngle).toBeCloseTo(-16.29);

    expect(frontRightLimbPose.shoulderAngle).toBeCloseTo(0);
    expect(frontRightLimbPose.leftHipAngle).toBeCloseTo(-15.8);
    expect(frontRightLimbPose.rightHipAngle).toBeCloseTo(3.57);
  });

  test("it handles rotation along the y-axis", () => {
    const quaternion = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), degToRad(7));
    const [frontLeftLimbPose, frontRightLimbPose] = counteractKinematics(quaternion, new Vector3()).unwrap().limbPoses;

    expect(frontLeftLimbPose.shoulderAngle).toBeCloseTo(21.17);
    expect(frontLeftLimbPose.leftHipAngle).toBeCloseTo(-44.62);
    expect(frontLeftLimbPose.rightHipAngle).toBeCloseTo(21.7);

    expect(frontRightLimbPose.shoulderAngle).toBeCloseTo(-18.76);
    expect(frontRightLimbPose.leftHipAngle).toBeCloseTo(-48.78);
    expect(frontRightLimbPose.rightHipAngle).toBeCloseTo(26.19);
  });

  test("it handles rotation along the z-axis", () => {
    const quaternion = new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), degToRad(6));
    const [frontLeftLimbPose, _, backLeftLimbPose] = counteractKinematics(quaternion, new Vector3()).unwrap().limbPoses;

    expect(frontLeftLimbPose.shoulderAngle).toBeCloseTo(-17.68);
    expect(frontLeftLimbPose.leftHipAngle).toBeCloseTo(-46.89);
    expect(frontLeftLimbPose.rightHipAngle).toBeCloseTo(-46.89);

    expect(backLeftLimbPose.shoulderAngle).toBeCloseTo(-15.85);
    expect(backLeftLimbPose.leftHipAngle).toBeCloseTo(15.99);
    expect(backLeftLimbPose.rightHipAngle).toBeCloseTo(15.99);
  });
});
