import { expect, test, describe } from "vitest";
import { shoulderAngleFromPercentage, shoulderAngleFromRad, hipAngleFromPercentage, hipAngleFromRad } from "./utils";
import { degToRad } from "three/src/math/MathUtils.js";

describe("shoulderAngleFromPercentage", () => {
  test("converts percentage to radians", () => {
    expect(shoulderAngleFromPercentage(0)).toBeCloseTo(degToRad(0));
    expect(shoulderAngleFromPercentage(100)).toBeCloseTo(degToRad(36));
    expect(shoulderAngleFromPercentage(-100)).toBeCloseTo(degToRad(-36));
  });
});

describe("shoulderAngleFromRad", () => {
  test("converts radians to percentage", () => {
    expect(shoulderAngleFromRad(degToRad(0))).toBeCloseTo(0);
    expect(shoulderAngleFromRad(degToRad(36))).toBeCloseTo(100);
    expect(shoulderAngleFromRad(degToRad(-36))).toBeCloseTo(-100);
  });
});

describe("hipAngleFromPercentage", () => {
  test("converts percentage to radians", () => {
    expect(hipAngleFromPercentage(0)).toBeCloseTo(degToRad(0));
    expect(hipAngleFromPercentage(100)).toBeCloseTo(degToRad(45));
    expect(hipAngleFromPercentage(-100)).toBeCloseTo(degToRad(-45));
  });
});

describe("hipAngleFromRad", () => {
  test("converts radians to percentage", () => {
    expect(hipAngleFromRad(degToRad(0))).toBeCloseTo(0);
    expect(hipAngleFromRad(degToRad(45))).toBeCloseTo(100);
    expect(hipAngleFromRad(degToRad(-45))).toBeCloseTo(-100);
  });
});
