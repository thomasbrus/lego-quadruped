import { expect, test, describe } from "vitest";
import { solveBodyTranslation } from "./translation";
import { Pose } from "@/lib/poses/pose";

describe("solveBodyTranslation", () => {
  test("handles center pose", () => {
    const solvedTranslation = solveBodyTranslation(Pose.center());
    expect(solvedTranslation.x).toBeCloseTo(0);
    expect(solvedTranslation.y).toBeCloseTo(0);
    expect(solvedTranslation.z).toBeCloseTo(0);
  });

  test("handles up pose", () => {
    const solvedTranslation = solveBodyTranslation(Pose.up());
    expect(solvedTranslation.x).toBeCloseTo(0);
    expect(solvedTranslation.y).toBeCloseTo(3.44);
    expect(solvedTranslation.z).toBeCloseTo(0);
  });

  test("handles down pose", () => {
    const solvedTranslation = solveBodyTranslation(Pose.down());
    expect(solvedTranslation.x).toBeCloseTo(0);
    expect(solvedTranslation.y).toBeCloseTo(-3.44);
    expect(solvedTranslation.z).toBeCloseTo(0);
  });
});
