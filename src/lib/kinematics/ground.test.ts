import { expect, test, describe } from "vitest";
import { degToRad, radToDeg } from "three/src/math/MathUtils.js";
import { groundKinematics, solveBodyRotation, solveBodyTranslation } from "./ground";
import { Euler, Quaternion, Vector3 } from "three";
import { Pose } from "../poses/pose";

describe("groundKinematics", () => {
  test("returns the correct initial position", () => {
    const [limbPose] = groundKinematics(new Quaternion(), new Vector3()).unwrap().limbPoses;
    expect(limbPose.shoulderAngle).toBeCloseTo(0);
    expect(limbPose.leftHipAngle).toBeCloseTo(-16.57);
    expect(limbPose.rightHipAngle).toBeCloseTo(-16.57);
  });

  test("it handles rotation along the x-axis", () => {
    const quaternion = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), degToRad(2));
    const [frontLeftLimbPose, frontRightLimbPose] = groundKinematics(quaternion, new Vector3()).unwrap().limbPoses;

    expect(frontLeftLimbPose.shoulderAngle).toBeCloseTo(0);
    expect(frontLeftLimbPose.leftHipAngle).toBeCloseTo(-37.1);
    expect(frontLeftLimbPose.rightHipAngle).toBeCloseTo(-16.29);

    expect(frontRightLimbPose.shoulderAngle).toBeCloseTo(0);
    expect(frontRightLimbPose.leftHipAngle).toBeCloseTo(-15.8);
    expect(frontRightLimbPose.rightHipAngle).toBeCloseTo(3.57);
  });

  test("it handles rotation along the y-axis", () => {
    const quaternion = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), degToRad(7));
    const [frontLeftLimbPose, frontRightLimbPose] = groundKinematics(quaternion, new Vector3()).unwrap().limbPoses;

    expect(frontLeftLimbPose.shoulderAngle).toBeCloseTo(21.17);
    expect(frontLeftLimbPose.leftHipAngle).toBeCloseTo(-44.62);
    expect(frontLeftLimbPose.rightHipAngle).toBeCloseTo(21.7);

    expect(frontRightLimbPose.shoulderAngle).toBeCloseTo(-18.76);
    expect(frontRightLimbPose.leftHipAngle).toBeCloseTo(-48.78);
    expect(frontRightLimbPose.rightHipAngle).toBeCloseTo(26.19);
  });

  test("it handles rotation along the z-axis", () => {
    const quaternion = new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), degToRad(6));
    const [frontLeftLimbPose, _, backLeftLimbPose] = groundKinematics(quaternion, new Vector3()).unwrap().limbPoses;

    expect(frontLeftLimbPose.shoulderAngle).toBeCloseTo(-17.68);
    expect(frontLeftLimbPose.leftHipAngle).toBeCloseTo(-46.89);
    expect(frontLeftLimbPose.rightHipAngle).toBeCloseTo(-46.89);

    expect(backLeftLimbPose.shoulderAngle).toBeCloseTo(-15.85);
    expect(backLeftLimbPose.leftHipAngle).toBeCloseTo(15.99);
    expect(backLeftLimbPose.rightHipAngle).toBeCloseTo(15.99);
  });
});

describe("solveBodyRotation", () => {
  test("handles zero pose", () => {
    const solvedRotation = solveBodyRotation(Pose.zero());
    expect(solvedRotation.x).toBeCloseTo(0);
    expect(solvedRotation.y).toBeCloseTo(0);
    expect(solvedRotation.z).toBeCloseTo(0);
  });

  test("handles fall left pose", () => {
    const solvedRotation = solveBodyRotation(Pose.fallLeft());
    expect(radToDeg(solvedRotation.x)).toBeCloseTo(14.82);
    expect(radToDeg(solvedRotation.y)).toBeCloseTo(0);
    expect(radToDeg(solvedRotation.z)).toBeCloseTo(0);
  });

  test("handles fall right pose", () => {
    const solvedRotation = solveBodyRotation(Pose.fallRight());
    expect(radToDeg(solvedRotation.x)).toBeCloseTo(-14.82);
    expect(radToDeg(solvedRotation.y)).toBeCloseTo(0);
    expect(radToDeg(solvedRotation.z)).toBeCloseTo(0);
  });

  test("handles fall forward pose", () => {
    const solvedRotation = solveBodyRotation(Pose.fallForward());

    expect(radToDeg(solvedRotation.x)).toBeCloseTo(0);
    expect(radToDeg(solvedRotation.y)).toBeCloseTo(0);
    expect(radToDeg(solvedRotation.z)).toBeCloseTo(14.82);
  });

  test("handles fall backward pose", () => {
    const solvedRotation = solveBodyRotation(Pose.fallBackward());
    expect(radToDeg(solvedRotation.x)).toBeCloseTo(0);
    expect(radToDeg(solvedRotation.y)).toBeCloseTo(0);
    expect(radToDeg(solvedRotation.z)).toBeCloseTo(-14.82);
  });

  test("it acts as the inverse of groundKinematics", () => {
    const rotationX = degToRad(1);
    const rotationY = degToRad(2);
    const rotationZ = degToRad(3);
    const quaternion = new Quaternion().setFromEuler(new Euler(rotationX, rotationY, rotationZ));
    const groundPose = groundKinematics(quaternion, new Vector3(0, 0, 0)).unwrap();
    const solvedRotation = solveBodyRotation(groundPose);

    expect(radToDeg(solvedRotation.x)).toBeCloseTo(radToDeg(rotationX));
    expect(radToDeg(solvedRotation.y)).toBeCloseTo(radToDeg(rotationY));
    expect(radToDeg(solvedRotation.z)).toBeCloseTo(radToDeg(rotationZ));
  });

  test("it handles a pose with a rotation and translation", () => {
    const rotationX = degToRad(1);
    const rotationY = degToRad(2);
    const rotationZ = degToRad(3);
    const translationX = 0.1;
    const translationY = 0.2;
    const translationZ = 0.3;

    const quaternion = new Quaternion().setFromEuler(new Euler(rotationX, rotationY, rotationZ));
    const translation = new Vector3(translationX, translationY, translationZ);
    const groundPose = groundKinematics(quaternion, translation).unwrap();
    const solvedRotation = solveBodyRotation(groundPose);
    const solvedTranslation = solveBodyTranslation(groundPose);

    expect(radToDeg(solvedRotation.x)).toBeCloseTo(radToDeg(rotationX));
    expect(radToDeg(solvedRotation.y)).toBeCloseTo(radToDeg(rotationY));
    expect(radToDeg(solvedRotation.z)).toBeCloseTo(radToDeg(rotationZ));

    expect(solvedTranslation.x).toBeCloseTo(translationX);
    expect(solvedTranslation.y).toBeCloseTo(translationY);
    expect(solvedTranslation.z).toBeCloseTo(translationZ);
  });
});

describe("solveBodyTranslation", () => {
  test("handles center pose", () => {
    const solvedTranslation = solveBodyTranslation(Pose.center());
    expect(solvedTranslation.x).toBeCloseTo(0);
    expect(solvedTranslation.y).toBeCloseTo(0);
    expect(solvedTranslation.z).toBeCloseTo(0);
  });

  test("handles up pose", () => {
    const solvedTranslation = solveBodyTranslation(Pose.up());
    expect(solvedTranslation.x).toBeCloseTo(0);
    expect(solvedTranslation.y).toBeCloseTo(3.44);
    expect(solvedTranslation.z).toBeCloseTo(0);
  });

  test("handles down pose", () => {
    const solvedTranslation = solveBodyTranslation(Pose.down());
    expect(solvedTranslation.x).toBeCloseTo(0);
    expect(solvedTranslation.y).toBeCloseTo(-3.44);
    expect(solvedTranslation.z).toBeCloseTo(0);
  });
});
