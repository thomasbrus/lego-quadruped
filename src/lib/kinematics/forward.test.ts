import { expect, test, describe } from "vitest";
import { forwardKinematics } from "./forward";
import { inverseKinematics } from "./inverse";
import { Pose } from "@/lib/pose";
import { Vector3 } from "three";

const initialPosition = new Vector3(13, -13.28, -13);

describe("forwardKinematics", () => {
  test("handles zero pose", () => {
    const [position] = forwardKinematics(Pose.zero());
    expect(position.x).toBeCloseTo(initialPosition.x);
    expect(position.y).toBeCloseTo(initialPosition.y);
    expect(position.z).toBeCloseTo(initialPosition.z);
  });

  test("handles up pose", () => {
    const [position] = forwardKinematics(Pose.up());
    expect(position.y).toBeLessThan(initialPosition.y);
  });

  test("handles down pose", () => {
    const [position] = forwardKinematics(Pose.down());
    expect(position.y).toBeGreaterThan(initialPosition.y);
  });

  test("handles left pose", () => {
    const [position] = forwardKinematics(Pose.left());
    expect(position.x).toBeCloseTo(initialPosition.x);
    expect(position.y).toBeGreaterThan(initialPosition.y);
    expect(position.z).toBeGreaterThan(initialPosition.z);
  });

  test("handles right pose", () => {
    const [position] = forwardKinematics(Pose.right());
    expect(position.x).toBeCloseTo(initialPosition.x);
    expect(position.y).toBeGreaterThan(initialPosition.y);
    expect(position.z).toBeLessThan(initialPosition.z);
  });

  test("handles forward pose", () => {
    const [position] = forwardKinematics(Pose.forward());
    expect(position.x).toBeLessThan(initialPosition.x);
    expect(position.y).toBeGreaterThan(initialPosition.y);
    expect(position.z).toBeCloseTo(initialPosition.z);
  });

  test("handles backward pose", () => {
    const [position] = forwardKinematics(Pose.backward());
    expect(position.x).toBeGreaterThan(initialPosition.x);
    expect(position.y).toBeGreaterThan(initialPosition.y);
    expect(position.z).toBeCloseTo(initialPosition.z);
  });

  test("handles fall left pose", () => {
    const [position] = forwardKinematics(Pose.fallLeft());
    expect(position.x).toBeCloseTo(initialPosition.x);
    expect(position.y).toBeGreaterThan(initialPosition.y);
    expect(position.z).toBeCloseTo(initialPosition.z);
  });

  test("handles fall right pose", () => {
    const [position] = forwardKinematics(Pose.fallRight());
    expect(position.x).toBeCloseTo(initialPosition.x);
    expect(position.y).toBeLessThan(initialPosition.y);
    expect(position.z).toBeCloseTo(initialPosition.z);
  });

  test("handles fall forward pose", () => {
    const [position] = forwardKinematics(Pose.fallForward());
    expect(position.x).toBeCloseTo(initialPosition.x);
    expect(position.y).toBeGreaterThan(initialPosition.y);
    expect(position.z).toBeCloseTo(initialPosition.z);
  });

  test("handles fall backward pose", () => {
    const [position] = forwardKinematics(Pose.fallBackward());
    expect(position.x).toBeCloseTo(initialPosition.x);
    expect(position.y).toBeLessThan(initialPosition.y);
    expect(position.z).toBeCloseTo(initialPosition.z);
  });

  test("acts as the inverse of inverseKinematics", () => {
    const positions = [new Vector3(14, -12, -11), new Vector3(14, -12, 11), new Vector3(-14, -12, -11), new Vector3(-14, -12, 11)];
    const pose = inverseKinematics(positions).unwrap();
    const solvedPositions = forwardKinematics(pose);

    expect(solvedPositions[0].x).toBeCloseTo(positions[0].x);
    expect(solvedPositions[0].y).toBeCloseTo(positions[0].y);
    expect(solvedPositions[0].z).toBeCloseTo(positions[0].z);
    expect(solvedPositions[1].x).toBeCloseTo(positions[1].x);
    expect(solvedPositions[1].y).toBeCloseTo(positions[1].y);
    expect(solvedPositions[1].z).toBeCloseTo(positions[1].z);
    expect(solvedPositions[2].x).toBeCloseTo(positions[2].x);
    expect(solvedPositions[2].y).toBeCloseTo(positions[2].y);
    expect(solvedPositions[2].z).toBeCloseTo(positions[2].z);
    expect(solvedPositions[3].x).toBeCloseTo(positions[3].x);
    expect(solvedPositions[3].y).toBeCloseTo(positions[3].y);
    expect(solvedPositions[3].z).toBeCloseTo(positions[3].z);
  });
});
