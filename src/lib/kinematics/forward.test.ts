import { expect, test, describe } from "vitest";
import { forwardKinematics } from "./forward";
import { Vector3 } from "three";
import { inverseKinematics } from "./inverse";

describe("forwardKinematics", () => {
  test("acts as the inverse of inverseKinematics", () => {
    const positions = [
      new Vector3(16.4444297669804, -12.450412798128744, -12.265760735683099),
      new Vector3(20.64876368719722, -11.586399703355019, 12.772472333375077),
      new Vector3(-15.458585666873681, -11.685851042697955, -12.54086166205671),
      new Vector3(-19.47100938581839, -11.119752539804887, 13.87514350435003),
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
