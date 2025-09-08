import { expect, test, describe } from "vitest";
import { forwardKinematics } from "./forward2";
import { inverseKinematics } from "./inverse2";
import { Pose } from "@/lib/poses/pose2";
import { Vector3 } from "three";
import { degToRad } from "three/src/math/MathUtils.js";

const hipFlexionOffsetX = 15 * Math.cos(degToRad(45));
const hipFlexionOffsetY = -15 * Math.sin(degToRad(45));

const zeroPositions = [
  new Vector3(17 + hipFlexionOffsetX, hipFlexionOffsetY, -13),
  new Vector3(17 + hipFlexionOffsetX, hipFlexionOffsetY, 13),
  new Vector3(-17 - hipFlexionOffsetX, hipFlexionOffsetY, -13),
  new Vector3(-17 - hipFlexionOffsetX, hipFlexionOffsetY, 13),
];

describe("forwardKinematics", () => {
  test("handles zero pose", () => {
    const [position1, position2, position3, position4] = forwardKinematics(Pose.zero());

    expect(position1.x).toBeCloseTo(zeroPositions[0].x);
    expect(position1.y).toBeCloseTo(zeroPositions[0].y);
    expect(position1.z).toBeCloseTo(zeroPositions[0].z);

    expect(position2.x).toBeCloseTo(zeroPositions[1].x);
    expect(position2.y).toBeCloseTo(zeroPositions[1].y);
    expect(position2.z).toBeCloseTo(zeroPositions[1].z);

    expect(position3.x).toBeCloseTo(zeroPositions[2].x);
    expect(position3.y).toBeCloseTo(zeroPositions[2].y);
    expect(position3.z).toBeCloseTo(zeroPositions[2].z);

    expect(position4.x).toBeCloseTo(zeroPositions[3].x);
    expect(position4.y).toBeCloseTo(zeroPositions[3].y);
    expect(position4.z).toBeCloseTo(zeroPositions[3].z);
  });

  test("handles up pose", () => {
    const [position] = forwardKinematics(Pose.up());
    console.log(`position: ${position.x}, ${position.y}, ${position.z}`);
    // expect(position.y).toBeLessThan(zeroPosition.y);
  });

  // test("handles down pose", () => {
  //   const [position] = forwardKinematics(Pose.down());
  //   expect(position.y).toBeGreaterThan(zeroPosition.y);
  // });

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
