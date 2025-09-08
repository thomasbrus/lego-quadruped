import { expect, test, describe } from "vitest";
import { forwardKinematics } from "./forward2";
import { inverseKinematics } from "./inverse2";
import { Pose } from "@/lib/poses/pose2";
import { LegPose } from "../poses/leg-pose";

describe("inverseKinematics", () => {
  test("acts as the inverse of forwardKinematics", () => {
    const legPoses = [new LegPose(15, 25, 75), new LegPose(-5, -25, 80), new LegPose(10, 25, 85), new LegPose(20, -25, 90)];

    const positions = forwardKinematics(new Pose(legPoses));
    const solvedPose = inverseKinematics(positions).unwrap();

    expect(solvedPose.legPoses[0].hipAbductionAngle).toBeCloseTo(legPoses[0].hipAbductionAngle);
    expect(solvedPose.legPoses[0].hipFlexionAngle).toBeCloseTo(legPoses[0].hipFlexionAngle);
    expect(solvedPose.legPoses[0].kneeFlexionAngle).toBeCloseTo(legPoses[0].kneeFlexionAngle, 0);

    expect(solvedPose.legPoses[1].hipAbductionAngle).toBeCloseTo(legPoses[1].hipAbductionAngle);
    expect(solvedPose.legPoses[1].hipFlexionAngle).toBeCloseTo(legPoses[1].hipFlexionAngle);
    expect(solvedPose.legPoses[1].kneeFlexionAngle).toBeCloseTo(legPoses[1].kneeFlexionAngle, 0);

    expect(solvedPose.legPoses[2].hipAbductionAngle).toBeCloseTo(legPoses[2].hipAbductionAngle);
    expect(solvedPose.legPoses[2].hipFlexionAngle).toBeCloseTo(legPoses[2].hipFlexionAngle);
    expect(solvedPose.legPoses[2].kneeFlexionAngle).toBeCloseTo(legPoses[2].kneeFlexionAngle, 0);

    expect(solvedPose.legPoses[3].hipAbductionAngle).toBeCloseTo(legPoses[3].hipAbductionAngle);
    expect(solvedPose.legPoses[3].hipFlexionAngle).toBeCloseTo(legPoses[3].hipFlexionAngle);
    expect(solvedPose.legPoses[3].kneeFlexionAngle).toBeCloseTo(legPoses[3].kneeFlexionAngle, 0);
  });
});
