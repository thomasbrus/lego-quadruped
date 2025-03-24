import { expect, test, describe } from "vitest";
import { forwardKinematics } from "./forward";
import { inverseKinematics } from "./inverse";
import { Pose } from "@/lib/poses/pose";
import { degToRad } from "three/src/math/MathUtils.js";
import { LimbPose } from "../poses/limb-pose";

describe("inverseKinematics", () => {
  test("handles zero pose", () => {
    const positions = forwardKinematics(Pose.zero());
    const [limbPose] = inverseKinematics(positions).unwrap().limbPoses;
    expect(limbPose.shoulderAngle).toBeCloseTo(0);
    expect(limbPose.leftHipAngle).toBeCloseTo(0);
    expect(limbPose.rightHipAngle).toBeCloseTo(0);
  });

  test("handles up pose", () => {
    const positions = forwardKinematics(Pose.up());
    const [limbPose] = inverseKinematics(positions).unwrap().limbPoses;
    expect(limbPose.shoulderAngle).toBeCloseTo(0);
    expect(limbPose.leftHipAngle).toBeCloseTo(100);
    expect(limbPose.rightHipAngle).toBeCloseTo(100);
  });

  test("handles down pose", () => {
    const positions = forwardKinematics(Pose.down());
    const [limbPose] = inverseKinematics(positions).unwrap().limbPoses;
    expect(limbPose.shoulderAngle).toBeCloseTo(0);
    expect(limbPose.leftHipAngle).toBeCloseTo(-100);
    expect(limbPose.rightHipAngle).toBeCloseTo(-100);
  });

  test("handles left pose", () => {
    const positions = forwardKinematics(Pose.left());
    const [limbPose] = inverseKinematics(positions).unwrap().limbPoses;
    expect(limbPose.shoulderAngle).toBeCloseTo(0);
    expect(limbPose.leftHipAngle).toBeCloseTo(100);
    expect(limbPose.rightHipAngle).toBeCloseTo(-100);
  });

  test("handles right pose", () => {
    const positions = forwardKinematics(Pose.right());
    const [limbPose] = inverseKinematics(positions).unwrap().limbPoses;
    expect(limbPose.shoulderAngle).toBeCloseTo(0);
    expect(limbPose.leftHipAngle).toBeCloseTo(-100);
    expect(limbPose.rightHipAngle).toBeCloseTo(100);
  });

  test("handles forward pose", () => {
    const positions = forwardKinematics(Pose.forward());
    const [limbPose] = inverseKinematics(positions).unwrap().limbPoses;
    expect(limbPose.shoulderAngle).toBeCloseTo(100);
    expect(limbPose.leftHipAngle).toBeCloseTo(100);
    expect(limbPose.rightHipAngle).toBeCloseTo(100);
  });

  test("handles backward pose", () => {
    const positions = forwardKinematics(Pose.backward());
    const [limbPose] = inverseKinematics(positions).unwrap().limbPoses;
    expect(limbPose.shoulderAngle).toBeCloseTo(-100);
    expect(limbPose.leftHipAngle).toBeCloseTo(100);
    expect(limbPose.rightHipAngle).toBeCloseTo(100);
  });

  test("handles fall left pose", () => {
    const positions = forwardKinematics(Pose.fallLeft());
    const [limbPose] = inverseKinematics(positions).unwrap().limbPoses;
    expect(limbPose.shoulderAngle).toBeCloseTo(0);
    expect(limbPose.leftHipAngle).toBeCloseTo(-100);
    expect(limbPose.rightHipAngle).toBeCloseTo(-100);
  });

  test("handles fall right pose", () => {
    const positions = forwardKinematics(Pose.fallRight());
    const [limbPose] = inverseKinematics(positions).unwrap().limbPoses;
    expect(limbPose.shoulderAngle).toBeCloseTo(0);
    expect(limbPose.leftHipAngle).toBeCloseTo(100);
    expect(limbPose.rightHipAngle).toBeCloseTo(100);
  });

  test("handles fall forward pose", () => {
    const positions = forwardKinematics(Pose.fallForward());
    const [limbPose] = inverseKinematics(positions).unwrap().limbPoses;
    expect(limbPose.shoulderAngle).toBeCloseTo(0);
    expect(limbPose.leftHipAngle).toBeCloseTo(-100);
    expect(limbPose.rightHipAngle).toBeCloseTo(-100);
  });

  test("handles fall backward pose", () => {
    const positions = forwardKinematics(Pose.fallBackward());
    const [limbPose] = inverseKinematics(positions).unwrap().limbPoses;
    expect(limbPose.shoulderAngle).toBeCloseTo(0);
    expect(limbPose.leftHipAngle).toBeCloseTo(100);
    expect(limbPose.rightHipAngle).toBeCloseTo(100);
  });

  test("acts as the inverse of forwardKinematics", () => {
    const limbPoses = [
      new LimbPose(degToRad(5), degToRad(10), degToRad(15)),
      new LimbPose(degToRad(5), degToRad(10), degToRad(15)),
      new LimbPose(degToRad(-5), degToRad(25), degToRad(30)),
      new LimbPose(degToRad(-5), degToRad(25), degToRad(30)),
    ];

    const positions = forwardKinematics(new Pose(limbPoses));
    const solvedPose = inverseKinematics(positions).unwrap();

    expect(solvedPose.limbPoses[0].shoulderAngle).toBeCloseTo(limbPoses[0].shoulderAngle);
    expect(solvedPose.limbPoses[0].leftHipAngle).toBeCloseTo(limbPoses[0].leftHipAngle);
    expect(solvedPose.limbPoses[0].rightHipAngle).toBeCloseTo(limbPoses[0].rightHipAngle);

    expect(solvedPose.limbPoses[1].shoulderAngle).toBeCloseTo(limbPoses[1].shoulderAngle);
    expect(solvedPose.limbPoses[1].leftHipAngle).toBeCloseTo(limbPoses[1].leftHipAngle);
    expect(solvedPose.limbPoses[1].rightHipAngle).toBeCloseTo(limbPoses[1].rightHipAngle);

    expect(solvedPose.limbPoses[2].shoulderAngle).toBeCloseTo(limbPoses[2].shoulderAngle);
    expect(solvedPose.limbPoses[2].leftHipAngle).toBeCloseTo(limbPoses[2].leftHipAngle);
    expect(solvedPose.limbPoses[2].rightHipAngle).toBeCloseTo(limbPoses[2].rightHipAngle);

    expect(solvedPose.limbPoses[3].shoulderAngle).toBeCloseTo(limbPoses[3].shoulderAngle);
    expect(solvedPose.limbPoses[3].leftHipAngle).toBeCloseTo(limbPoses[3].leftHipAngle);
    expect(solvedPose.limbPoses[3].rightHipAngle).toBeCloseTo(limbPoses[3].rightHipAngle);
  });
});
