import { expect, test, describe } from "vitest";
import { forwardKinematics } from "./forward";
import { Vector3 } from "three";
import { inverseKinematics } from "./inverse";

describe("forwardKinematics", () => {
  test("acts as the inverse of inverseKinematics", () => {
    const positions = [
      new Vector3(15.444429766980399, -14.446944018498176, -7.148019128380721),
      new Vector3(19.64876368719722, -13.586014184319149, 7.73320494845382),
      new Vector3(-14.458585666873681, -13.6843091151794, -7.462342030538572),
      new Vector3(-18.47100938581839, -13.113587207271141, 9.03206169580572),
    ];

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
