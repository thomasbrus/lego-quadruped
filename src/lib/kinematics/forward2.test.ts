import { expect, test, describe } from "vitest";
import { forwardKinematics } from "./forward2";
import { Pose } from "@/lib/poses/pose2";

describe("forwardKinematics", () => {
  test("handles zero pose", () => {
    const [position1, _position2, position3, _position4] = forwardKinematics(Pose.zero());

    expect(position1.x).toBeCloseTo(27.61);
    expect(position1.y).toBeCloseTo(-10.61);
    expect(position1.z).toBeCloseTo(-13);

    expect(position3.x).toBeCloseTo(-27.61);
    expect(position3.y).toBeCloseTo(-10.61);
    expect(position3.z).toBeCloseTo(-13);
  });

  test("handles up pose", () => {
    const [position] = forwardKinematics(Pose.up());

    expect(position.x).toBeCloseTo(17);
    expect(position.y).toBeCloseTo(-15);
    expect(position.z).toBeCloseTo(-13);
  });

  test("handles down pose", () => {
    const [position] = forwardKinematics(Pose.down());
    expect(position.x).toBeCloseTo(16.29);
    expect(position.y).toBeCloseTo(-10.61);
    expect(position.z).toBeCloseTo(-13);
  });

  // test("handles left pose", () => {
  //   const [position] = forwardKinematics(Pose.left());
  //   expect(position.x).toBeCloseTo(zeroPosition.x);
  //   expect(position.y).toBeGreaterThan(zeroPosition.y);
  //   expect(position.z).toBeGreaterThan(zeroPosition.z);
  // });

  // test("handles right pose", () => {
  //   const [position] = forwardKinematics(Pose.right());
  //   expect(position.x).toBeCloseTo(zeroPosition.x);
  //   expect(position.y).toBeGreaterThan(zeroPosition.y);
  //   expect(position.z).toBeLessThan(zeroPosition.z);
  // });

  // test("handles forward pose", () => {
  //   const [position] = forwardKinematics(Pose.forward());
  //   expect(position.x).toBeLessThan(zeroPosition.x);
  //   expect(position.y).toBeGreaterThan(zeroPosition.y);
  //   expect(position.z).toBeCloseTo(zeroPosition.z);
  // });

  // test("handles backward pose", () => {
  //   const [position] = forwardKinematics(Pose.backward());
  //   expect(position.x).toBeGreaterThan(zeroPosition.x);
  //   expect(position.y).toBeGreaterThan(zeroPosition.y);
  //   expect(position.z).toBeCloseTo(zeroPosition.z);
  // });

  // test("handles fall left pose", () => {
  //   const [position] = forwardKinematics(Pose.fallLeft());
  //   expect(position.x).toBeCloseTo(zeroPosition.x);
  //   expect(position.y).toBeGreaterThan(zeroPosition.y);
  //   expect(position.z).toBeCloseTo(zeroPosition.z);
  // });

  // test("handles fall right pose", () => {
  //   const [position] = forwardKinematics(Pose.fallRight());
  //   expect(position.x).toBeCloseTo(zeroPosition.x);
  //   expect(position.y).toBeLessThan(zeroPosition.y);
  //   expect(position.z).toBeCloseTo(zeroPosition.z);
  // });

  // test("handles fall forward pose", () => {
  //   const [position] = forwardKinematics(Pose.fallForward());
  //   expect(position.x).toBeCloseTo(zeroPosition.x);
  //   expect(position.y).toBeGreaterThan(zeroPosition.y);
  //   expect(position.z).toBeCloseTo(zeroPosition.z);
  // });

  // test("handles fall backward pose", () => {
  //   const [position] = forwardKinematics(Pose.fallBackward());
  //   expect(position.x).toBeCloseTo(zeroPosition.x);
  //   expect(position.y).toBeLessThan(zeroPosition.y);
  //   expect(position.z).toBeCloseTo(zeroPosition.z);
  // });

  // test("acts as the inverse of inverseKinematics", () => {
  //   const positions = [new Vector3(14, -12, -11), new Vector3(14, -12, 11), new Vector3(-14, -12, -11), new Vector3(-14, -12, 11)];
  //   const pose = inverseKinematics(positions).unwrap();
  //   const solvedPositions = forwardKinematics(pose);

  //   expect(solvedPositions[0].x).toBeCloseTo(positions[0].x);
  //   expect(solvedPositions[0].y).toBeCloseTo(positions[0].y);
  //   expect(solvedPositions[0].z).toBeCloseTo(positions[0].z);
  //   expect(solvedPositions[1].x).toBeCloseTo(positions[1].x);
  //   expect(solvedPositions[1].y).toBeCloseTo(positions[1].y);
  //   expect(solvedPositions[1].z).toBeCloseTo(positions[1].z);
  //   expect(solvedPositions[2].x).toBeCloseTo(positions[2].x);
  //   expect(solvedPositions[2].y).toBeCloseTo(positions[2].y);
  //   expect(solvedPositions[2].z).toBeCloseTo(positions[2].z);
  //   expect(solvedPositions[3].x).toBeCloseTo(positions[3].x);
  //   expect(solvedPositions[3].y).toBeCloseTo(positions[3].y);
  //   expect(solvedPositions[3].z).toBeCloseTo(positions[3].z);
  // });
});
