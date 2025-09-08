import { expect, test, describe } from "vitest";
import { forwardKinematics } from "./forward2";
import { inverseKinematics } from "./inverse2";
import { Pose } from "@/lib/poses/pose2";

describe("inverseKinematics", () => {
  test("handles zero pose", () => {
    const positions = forwardKinematics(Pose.zero());
    const [legPose] = inverseKinematics(positions).unwrap().legPoses;
    expect(legPose.hipAbductionAngle).toBeCloseTo(0);
    expect(legPose.hipFlexionAngle).toBeCloseTo(0);
    expect(legPose.kneeFlexionAngle).toBeCloseTo(0);
  });

  test("handles center pose", () => {
    const positions = forwardKinematics(Pose.center());
    const [legPose] = inverseKinematics(positions).unwrap().legPoses;
    expect(legPose.hipAbductionAngle).toBeCloseTo(0);
    expect(legPose.hipFlexionAngle).toBeCloseTo(28.46);
    expect(legPose.kneeFlexionAngle).toBeCloseTo(69.87);
  });

  test("handles up pose", () => {
    const positions = forwardKinematics(Pose.up());
    const [legPose] = inverseKinematics(positions).unwrap().legPoses;
    expect(legPose.hipAbductionAngle).toBeCloseTo(0);
    expect(legPose.hipFlexionAngle).toBeCloseTo(100);
    expect(legPose.kneeFlexionAngle).toBeCloseTo(0);
  });

  test("handles down pose", () => {
    const positions = forwardKinematics(Pose.down());
    const [legPose] = inverseKinematics(positions).unwrap().legPoses;
    expect(legPose.hipAbductionAngle).toBeCloseTo(0);
    expect(legPose.hipFlexionAngle).toBeCloseTo(0);
    expect(legPose.kneeFlexionAngle).toBeCloseTo(100);
  });

  test("handles left pose", () => {
    const positions = forwardKinematics(Pose.left());
    const [legPose] = inverseKinematics(positions).unwrap().legPoses;
    expect(legPose.hipAbductionAngle).toBeCloseTo(100);
    expect(legPose.hipFlexionAngle).toBeCloseTo(100);
    expect(legPose.kneeFlexionAngle).toBeCloseTo(0);
  });

  test("handles right pose", () => {
    const positions = forwardKinematics(Pose.right());
    const [legPose] = inverseKinematics(positions).unwrap().legPoses;
    expect(legPose.hipAbductionAngle).toBeCloseTo(-100);
    expect(legPose.hipFlexionAngle).toBeCloseTo(100);
    expect(legPose.kneeFlexionAngle).toBeCloseTo(0);
  });

  test("handles forward pose", () => {
    const positions = forwardKinematics(Pose.forward());
    const [legPose] = inverseKinematics(positions).unwrap().legPoses;
    expect(legPose.hipAbductionAngle).toBeCloseTo(0);
    expect(legPose.hipFlexionAngle).toBeCloseTo(100);
    expect(legPose.kneeFlexionAngle).toBeCloseTo(50);
  });

  test("handles backward pose", () => {
    const positions = forwardKinematics(Pose.backward());
    const [legPose] = inverseKinematics(positions).unwrap().legPoses;
    expect(legPose.hipAbductionAngle).toBeCloseTo(0);
    expect(legPose.hipFlexionAngle).toBeCloseTo(0);
    expect(legPose.kneeFlexionAngle).toBeCloseTo(50);
  });

  // test("handles fall left pose", () => {
  //   const positions = forwardKinematics(Pose.fallLeft());
  //   const [legPose] = inverseKinematics(positions).unwrap().legPoses;
  //   expect(legPose.hipAbductionAngle).toBeCloseTo(0);
  //   expect(legPose.hipFlexionAngle).toBeCloseTo(-100);
  //   expect(legPose.kneeFlexionAngle).toBeCloseTo(-100);
  // });

  // test("handles fall right pose", () => {
  //   const positions = forwardKinematics(Pose.fallRight());
  //   const [legPose] = inverseKinematics(positions).unwrap().legPoses;
  //   expect(legPose.hipAbductionAngle).toBeCloseTo(0);
  //   expect(legPose.hipFlexionAngle).toBeCloseTo(100);
  //   expect(legPose.kneeFlexionAngle).toBeCloseTo(100);
  // });

  // test("handles fall forward pose", () => {
  //   const positions = forwardKinematics(Pose.fallForward());
  //   const [legPose] = inverseKinematics(positions).unwrap().legPoses;
  //   expect(legPose.hipAbductionAngle).toBeCloseTo(0);
  //   expect(legPose.hipFlexionAngle).toBeCloseTo(-100);
  //   expect(legPose.kneeFlexionAngle).toBeCloseTo(-100);
  // });

  // test("handles fall backward pose", () => {
  //   const positions = forwardKinematics(Pose.fallBackward());
  //   const [legPose] = inverseKinematics(positions).unwrap().legPoses;
  //   expect(legPose.hipAbductionAngle).toBeCloseTo(0);
  //   expect(legPose.hipFlexionAngle).toBeCloseTo(100);
  //   expect(legPose.kneeFlexionAngle).toBeCloseTo(100);
  // });

  // test("acts as the inverse of forwardKinematics", () => {
  //   const legPoses = [
  //     new LegPose(degToRad(5), degToRad(10), degToRad(15)),
  //     new LegPose(degToRad(5), degToRad(10), degToRad(15)),
  //     new LegPose(degToRad(-5), degToRad(25), degToRad(30)),
  //     new LegPose(degToRad(-5), degToRad(25), degToRad(30)),
  //   ];

  //   const positions = forwardKinematics(new Pose(legPoses));
  //   const solvedPose = inverseKinematics(positions).unwrap();

  //   expect(solvedPose.legPoses[0].hipAbductionAngle).toBeCloseTo(legPoses[0].hipAbductionAngle);
  //   expect(solvedPose.legPoses[0].hipFlexionAngle).toBeCloseTo(legPoses[0].hipFlexionAngle);
  //   expect(solvedPose.legPoses[0].kneeFlexionAngle).toBeCloseTo(legPoses[0].kneeFlexionAngle);

  //   expect(solvedPose.legPoses[1].hipAbductionAngle).toBeCloseTo(legPoses[1].hipAbductionAngle);
  //   expect(solvedPose.legPoses[1].hipFlexionAngle).toBeCloseTo(legPoses[1].hipFlexionAngle);
  //   expect(solvedPose.legPoses[1].kneeFlexionAngle).toBeCloseTo(legPoses[1].kneeFlexionAngle);

  //   expect(solvedPose.legPoses[2].hipAbductionAngle).toBeCloseTo(legPoses[2].hipAbductionAngle);
  //   expect(solvedPose.legPoses[2].hipFlexionAngle).toBeCloseTo(legPoses[2].hipFlexionAngle);
  //   expect(solvedPose.legPoses[2].kneeFlexionAngle).toBeCloseTo(legPoses[2].kneeFlexionAngle);

  //   expect(solvedPose.legPoses[3].hipAbductionAngle).toBeCloseTo(legPoses[3].hipAbductionAngle);
  //   expect(solvedPose.legPoses[3].hipFlexionAngle).toBeCloseTo(legPoses[3].hipFlexionAngle);
  //   expect(solvedPose.legPoses[3].kneeFlexionAngle).toBeCloseTo(legPoses[3].kneeFlexionAngle);
  // });
});
