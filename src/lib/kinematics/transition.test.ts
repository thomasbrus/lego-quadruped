import { expect, test, describe } from "vitest";
import { solveTransitionDuration } from "./transition";
import { centerPose, turnLeftPose, turnRightPose, upPose } from "../poses/presets";

describe("solveTransitionDuration", () => {
  test("returns zero for identical poses", () => {
    const pose = centerPose();
    const duration = solveTransitionDuration(pose, pose);
    expect(duration).toBe(0);
  });

  test("returns non-zero for other poses", () => {
    const pose1 = centerPose();
    const pose2 = upPose();
    const duration = solveTransitionDuration(pose1, pose2);
    expect(duration).toBeCloseTo(313.91);
  });

  test("returns maximum duration for complex transitions", () => {
    const pose1 = turnLeftPose();
    const pose2 = turnRightPose();
    const duration = solveTransitionDuration(pose1, pose2);
    expect(duration).toBeCloseTo(337.5);
  });
});
