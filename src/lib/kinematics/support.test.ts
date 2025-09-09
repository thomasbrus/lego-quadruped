import { expect, test, describe } from "vitest";
import { degToRad, radToDeg } from "three/src/math/MathUtils.js";
import { Euler, Quaternion, Vector3 } from "three";
import { supportKinematics, solveBodyRotation, solveBodyTranslation } from "./support";
import { centerPose, downPose, fallBackwardPose, fallForwardPose, fallLeftPose, fallRightPose, upPose, zeroPose } from "../poses/presets";

describe("supportKinematics", () => {
  test("returns the correct initial position", () => {
    const [legPose] = supportKinematics(new Quaternion(), new Vector3()).unwrap().legPoses;
    expect(legPose.hipAbductionAngle).toBeCloseTo(0);
    expect(legPose.hipFlexionAngle).toBeCloseTo(25.07);
    expect(legPose.kneeFlexionAngle).toBeCloseTo(69.76);
  });

  // test("it handles rotation along the x-axis", () => {
  //   const quaternion = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), degToRad(2));
  //   const [frontLeftLimbPose, frontRightLimbPose] = supportKinematics(quaternion, new Vector3()).unwrap().legPoses;

  //   expect(frontLeftLimbPose.hipAbductionAngle).toBeCloseTo(0);
  //   expect(frontLeftLimbPose.hipFlexionAngle).toBeCloseTo(-37.1);
  //   expect(frontLeftLimbPose.kneeFlexionAngle).toBeCloseTo(-16.29);

  //   expect(frontRightLimbPose.hipAbductionAngle).toBeCloseTo(0);
  //   expect(frontRightLimbPose.hipFlexionAngle).toBeCloseTo(-15.8);
  //   expect(frontRightLimbPose.kneeFlexionAngle).toBeCloseTo(3.57);
  // });

  // test("it handles rotation along the y-axis", () => {
  //   const quaternion = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), degToRad(7));
  //   const [frontLeftLimbPose, frontRightLimbPose] = supportKinematics(quaternion, new Vector3()).unwrap().legPoses;

  //   expect(frontLeftLimbPose.hipAbductionAngle).toBeCloseTo(21.17);
  //   expect(frontLeftLimbPose.hipFlexionAngle).toBeCloseTo(-44.62);
  //   expect(frontLeftLimbPose.kneeFlexionAngle).toBeCloseTo(21.7);

  //   expect(frontRightLimbPose.hipAbductionAngle).toBeCloseTo(-18.76);
  //   expect(frontRightLimbPose.hipFlexionAngle).toBeCloseTo(-48.78);
  //   expect(frontRightLimbPose.kneeFlexionAngle).toBeCloseTo(26.19);
  // });

  // test("it handles rotation along the z-axis", () => {
  //   const quaternion = new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), degToRad(6));
  //   const [frontLeftLimbPose, _, backLeftLimbPose] = supportKinematics(quaternion, new Vector3()).unwrap().legPoses;

  //   expect(frontLeftLimbPose.hipAbductionAngle).toBeCloseTo(-17.68);
  //   expect(frontLeftLimbPose.hipFlexionAngle).toBeCloseTo(-46.89);
  //   expect(frontLeftLimbPose.kneeFlexionAngle).toBeCloseTo(-46.89);

  //   expect(backLeftLimbPose.hipAbductionAngle).toBeCloseTo(-15.85);
  //   expect(backLeftLimbPose.hipFlexionAngle).toBeCloseTo(15.99);
  //   expect(backLeftLimbPose.kneeFlexionAngle).toBeCloseTo(15.99);
  // });
});

describe("solveBodyRotation", () => {
  test("handles zero pose", () => {
    const solvedRotation = solveBodyRotation(zeroPose());
    expect(solvedRotation.x).toBeCloseTo(0);
    expect(solvedRotation.y).toBeCloseTo(0);
    expect(solvedRotation.z).toBeCloseTo(0);
  });

  // test("handles fall left pose", () => {
  //   const solvedRotation = solveBodyRotation(fallLeftPose());
  //   expect(radToDeg(solvedRotation.x)).toBeCloseTo(14.82);
  //   expect(radToDeg(solvedRotation.y)).toBeCloseTo(0);
  //   expect(radToDeg(solvedRotation.z)).toBeCloseTo(0);
  // });
  // test("handles fall right pose", () => {
  //   const solvedRotation = solveBodyRotation(fallRightPose());
  //   expect(radToDeg(solvedRotation.x)).toBeCloseTo(-14.82);
  //   expect(radToDeg(solvedRotation.y)).toBeCloseTo(0);
  //   expect(radToDeg(solvedRotation.z)).toBeCloseTo(0);
  // });
  // test("handles fall forward pose", () => {
  //   const solvedRotation = solveBodyRotation(fallForwardPose());
  //   expect(radToDeg(solvedRotation.x)).toBeCloseTo(0);
  //   expect(radToDeg(solvedRotation.y)).toBeCloseTo(0);
  //   expect(radToDeg(solvedRotation.z)).toBeCloseTo(14.82);
  // });
  // test("handles fall backward pose", () => {
  //   const solvedRotation = solveBodyRotation(fallBackwardPose());
  //   expect(radToDeg(solvedRotation.x)).toBeCloseTo(0);
  //   expect(radToDeg(solvedRotation.y)).toBeCloseTo(0);
  //   expect(radToDeg(solvedRotation.z)).toBeCloseTo(-14.82);
  // });
  // test("it acts as the inverse of supportKinematics", () => {
  //   const rotationX = degToRad(1);
  //   const rotationY = degToRad(2);
  //   const rotationZ = degToRad(3);
  //   const quaternion = new Quaternion().setFromEuler(new Euler(rotationX, rotationY, rotationZ));
  //   const supportPose = supportKinematics(quaternion, new Vector3(0, 0, 0)).unwrap();
  //   const solvedRotation = solveBodyRotation(supportPose);
  //   expect(radToDeg(solvedRotation.x)).toBeCloseTo(radToDeg(rotationX));
  //   expect(radToDeg(solvedRotation.y)).toBeCloseTo(radToDeg(rotationY));
  //   expect(radToDeg(solvedRotation.z)).toBeCloseTo(radToDeg(rotationZ));
  // });
  // test("it handles a pose with a rotation and translation", () => {
  //   const rotationX = degToRad(1);
  //   const rotationY = degToRad(2);
  //   const rotationZ = degToRad(3);
  //   const translationX = 0.1;
  //   const translationY = 0.2;
  //   const translationZ = 0.3;
  //   const quaternion = new Quaternion().setFromEuler(new Euler(rotationX, rotationY, rotationZ));
  //   const translation = new Vector3(translationX, translationY, translationZ);
  //   const supportPose = supportKinematics(quaternion, translation).unwrap();
  //   const solvedRotation = solveBodyRotation(supportPose);
  //   const solvedTranslation = solveBodyTranslation(supportPose);
  //   expect(radToDeg(solvedRotation.x)).toBeCloseTo(radToDeg(rotationX));
  //   expect(radToDeg(solvedRotation.y)).toBeCloseTo(radToDeg(rotationY));
  //   expect(radToDeg(solvedRotation.z)).toBeCloseTo(radToDeg(rotationZ));
  //   expect(solvedTranslation.x).toBeCloseTo(translationX);
  //   expect(solvedTranslation.y).toBeCloseTo(translationY);
  //   expect(solvedTranslation.z).toBeCloseTo(translationZ);
  // });
});

describe("solveBodyTranslation", () => {
  test("handles center pose", () => {
    const solvedTranslation = solveBodyTranslation(centerPose());
    expect(solvedTranslation.x).toBeCloseTo(0);
    expect(solvedTranslation.y).toBeCloseTo(0);
    expect(solvedTranslation.z).toBeCloseTo(0);
  });

  // test("handles up pose", () => {
  //   const solvedTranslation = solveBodyTranslation(upPose());
  //   expect(solvedTranslation.x).toBeCloseTo(0);
  //   expect(solvedTranslation.y).toBeCloseTo(3.44);
  //   expect(solvedTranslation.z).toBeCloseTo(0);
  // });
  // test("handles down pose", () => {
  //   const solvedTranslation = solveBodyTranslation(downPose());
  //   expect(solvedTranslation.x).toBeCloseTo(0);
  //   expect(solvedTranslation.y).toBeCloseTo(-3.44);
  //   expect(solvedTranslation.z).toBeCloseTo(0);
  // });
});
