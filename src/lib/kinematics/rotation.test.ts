import { expect, test, describe } from "vitest";
import { solveBodyRotation } from "./rotation";
import { Pose } from "@/lib/pose";
import { degToRad, radToDeg } from "three/src/math/MathUtils.js";
import { counteractKinematics } from "./counteract";
import { Euler, Vector3 } from "three";

describe("solveBodyRotation", () => {
  test("handles zero pose", () => {
    const solvedRotation = solveBodyRotation(Pose.zero());
    expect(solvedRotation.x).toBeCloseTo(0);
    expect(solvedRotation.y).toBeCloseTo(0);
    expect(solvedRotation.z).toBeCloseTo(0);
  });

  test("handles fall left pose", () => {
    const solvedRotation = solveBodyRotation(Pose.fallLeft());
    expect(radToDeg(solvedRotation.x)).toBeCloseTo(7.41);
    expect(radToDeg(solvedRotation.y)).toBeCloseTo(0);
    expect(radToDeg(solvedRotation.z)).toBeCloseTo(0);
  });

  test("handles fall right pose", () => {
    const solvedRotation = solveBodyRotation(Pose.fallRight());
    expect(radToDeg(solvedRotation.x)).toBeCloseTo(-7.41);
    expect(radToDeg(solvedRotation.y)).toBeCloseTo(0);
    expect(radToDeg(solvedRotation.z)).toBeCloseTo(0);
  });

  test("handles fall forward pose", () => {
    const solvedRotation = solveBodyRotation(Pose.fallForward());

    expect(radToDeg(solvedRotation.x)).toBeCloseTo(0);
    expect(radToDeg(solvedRotation.y)).toBeCloseTo(0);
    expect(radToDeg(solvedRotation.z)).toBeCloseTo(7.41);
  });

  test("handles fall backward pose", () => {
    const solvedRotation = solveBodyRotation(Pose.fallBackward());
    expect(radToDeg(solvedRotation.x)).toBeCloseTo(0);
    expect(radToDeg(solvedRotation.y)).toBeCloseTo(0);
    expect(radToDeg(solvedRotation.z)).toBeCloseTo(-7.41);
  });

  test("it acts as the inverse of counteractKinematics", () => {
    const rotationX = degToRad(0.4);
    const rotationY = degToRad(0.4);
    const rotationZ = degToRad(0.4);
    const counteractPose = counteractKinematics(new Euler(rotationX, rotationY, rotationZ), new Vector3(0, 0, 0)).unwrap();
    const solvedRotation = solveBodyRotation(counteractPose);

    expect(radToDeg(solvedRotation.x)).toBeCloseTo(radToDeg(rotationX));
    expect(radToDeg(solvedRotation.y)).toBeCloseTo(radToDeg(rotationY));
    expect(radToDeg(solvedRotation.z)).toBeCloseTo(radToDeg(rotationZ));
  });
});
