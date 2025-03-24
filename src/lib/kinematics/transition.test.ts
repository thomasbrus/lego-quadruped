import { expect, test, describe } from "vitest";
import { Pose } from "@/lib/poses/pose";
import { solveTransitionDuration } from "./transition";

describe("solveTransitionDuration", () => {
  test("returns zero for identical poses", () => {
    const pose = Pose.center();
    const duration = solveTransitionDuration(pose, pose);
    expect(duration).toBe(0);
  });

  test("returns non-zero for other poses", () => {
    const pose1 = Pose.center();
    const pose2 = Pose.up();
    const duration = solveTransitionDuration(pose1, pose2);
    expect(duration).toBeCloseTo(157.37);
  });

  test("returns maximum duration for complex transitions", () => {
    const pose1 = Pose.turnLeft();
    const pose2 = Pose.turnRight();
    const duration = solveTransitionDuration(pose1, pose2);
    expect(duration).toBeCloseTo(360);
  });
});
