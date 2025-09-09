import { expect, test, describe } from "vitest";
import {
  hipAbductionPercentageFromAngle,
  hipAbductionAngleFromPercentage,
  hipFlexionAngleFromPercentage,
  hipFlexionPercentageFromAngle,
  kneeFlexionPercentageFromAngle,
  kneeFlexionAngleFromPercentage,
} from "./utils";
import { degToRad } from "three/src/math/MathUtils.js";

describe("hipAbductionPercentageFromAngle", () => {
  test("converts percentage to radians", () => {
    expect(hipAbductionAngleFromPercentage(100)).toBeCloseTo(degToRad(-22.5));
    expect(hipAbductionAngleFromPercentage(0)).toBeCloseTo(degToRad(0));
    expect(hipAbductionAngleFromPercentage(-100)).toBeCloseTo(degToRad(22.5));
  });
});

describe("hipAbductionAngleFromPercentage", () => {
  test("converts radians to percentage", () => {
    expect(hipAbductionPercentageFromAngle(degToRad(-22.5))).toBeCloseTo(100);
    expect(hipAbductionPercentageFromAngle(degToRad(0))).toBeCloseTo(0);

    expect(hipAbductionPercentageFromAngle(degToRad(22.5))).toBeCloseTo(-100);
  });
});

describe("hipFlexionAngleFromPercentage", () => {
  test("converts percentage to radians", () => {
    expect(hipFlexionAngleFromPercentage(100)).toBeCloseTo(degToRad(0));
    expect(hipFlexionAngleFromPercentage(0)).toBeCloseTo(degToRad(-45));
    expect(hipFlexionAngleFromPercentage(-100)).toBeCloseTo(degToRad(-90));
  });
});

describe("hipFlexionPercentageFromAngle", () => {
  test("converts radians to percentage", () => {
    expect(hipFlexionPercentageFromAngle(degToRad(0))).toBeCloseTo(100);
    expect(hipFlexionPercentageFromAngle(degToRad(-45))).toBeCloseTo(0);
    expect(hipFlexionPercentageFromAngle(degToRad(-90))).toBeCloseTo(-100);
  });
});

describe("kneeFlexionAngleFromPercentage", () => {
  test("converts percentage to radians", () => {
    expect(kneeFlexionAngleFromPercentage(100)).toBeCloseTo(degToRad(90));
    expect(kneeFlexionAngleFromPercentage(0)).toBeCloseTo(degToRad(0));
    expect(kneeFlexionAngleFromPercentage(-100)).toBeCloseTo(degToRad(-90));
  });
});

describe("kneeFlexionPercentageFromAngle", () => {
  test("converts radians to percentage", () => {
    expect(kneeFlexionPercentageFromAngle(degToRad(90))).toBeCloseTo(100);
    expect(kneeFlexionPercentageFromAngle(degToRad(0))).toBeCloseTo(0);
    expect(kneeFlexionPercentageFromAngle(degToRad(-90))).toBeCloseTo(-100);
  });
});
