import { expect, test, describe } from "vitest";
import { solveBodyRotation } from "./rotation";
import { Pose } from "@/lib/poses/pose";
import { degToRad, radToDeg } from "three/src/math/MathUtils.js";
import { counteractKinematics } from "./counteract";
import { Euler, Quaternion, Vector3 } from "three";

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

  test("it acts as the inverse of counteractKinematics", () => {
    const rotationX = degToRad(1);
    const rotationY = degToRad(2);
    const rotationZ = degToRad(3);
    const quaternion = new Quaternion().setFromEuler(new Euler(rotationX, rotationY, rotationZ));
    const counteractPose = counteractKinematics(quaternion, new Vector3(0, 0, 0)).unwrap();
    const solvedRotation = solveBodyRotation(counteractPose);

    expect(radToDeg(solvedRotation.x)).toBeCloseTo(radToDeg(rotationX));
    expect(radToDeg(solvedRotation.y)).toBeCloseTo(radToDeg(rotationY));
    expect(radToDeg(solvedRotation.z)).toBeCloseTo(radToDeg(rotationZ));
  });
});
