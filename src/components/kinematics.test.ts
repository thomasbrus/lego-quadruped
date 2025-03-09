import { expect, test, describe } from "vitest";
import {
  shoulderAngleFromPercentage,
  shoulderAngleFromRad,
  hipAngleFromPercentage,
  hipAngleFromRad,
  getEndEffectorPosition,
  solveLimbConfiguration,
} from "./kinematics";
import { degToRad } from "three/src/math/MathUtils.js";
import { Configuration } from "./configurations";

describe("shoulderAngleFromPercentage", () => {
  test("converts percentage to radians", () => {
    expect(shoulderAngleFromPercentage(0)).toBeCloseTo(degToRad(0));
    expect(shoulderAngleFromPercentage(100)).toBeCloseTo(degToRad(36));
    expect(shoulderAngleFromPercentage(-100)).toBeCloseTo(degToRad(-36));
  });

  test("throws error for out of range values", () => {
    expect(() => shoulderAngleFromPercentage(101)).toThrowError("Value is out of range: 101 (-100, 100)");
    expect(() => shoulderAngleFromPercentage(-101)).toThrowError("Value is out of range: -101 (-100, 100)");
  });
});

describe("shoulderAngleFromRad", () => {
  test("converts radians to percentage", () => {
    expect(shoulderAngleFromRad(degToRad(0))).toBeCloseTo(0);
    expect(shoulderAngleFromRad(degToRad(36))).toBeCloseTo(100);
    expect(shoulderAngleFromRad(degToRad(-36))).toBeCloseTo(-100);
  });

  test("throws error for out of range values", () => {
    expect(() => shoulderAngleFromRad(degToRad(37))).toThrowError("Value is out of range: 37 (-36, 36)");
    expect(() => shoulderAngleFromRad(degToRad(-37))).toThrowError("Value is out of range: -37 (-36, 36)");
  });
});

describe("hipAngleFromPercentage", () => {
  test("converts percentage to radians", () => {
    expect(hipAngleFromPercentage(0)).toBeCloseTo(degToRad(0));
    expect(hipAngleFromPercentage(100)).toBeCloseTo(degToRad(45));
    expect(hipAngleFromPercentage(-100)).toBeCloseTo(degToRad(-45));
  });

  test("throws error for out of range values", () => {
    expect(() => hipAngleFromPercentage(101)).toThrowError("Value is out of range: 101 (-100, 100)");
    expect(() => hipAngleFromPercentage(-101)).toThrowError("Value is out of range: -101 (-100, 100)");
  });
});

describe("hipAngleFromRad", () => {
  test("converts radians to percentage", () => {
    expect(hipAngleFromRad(degToRad(0))).toBeCloseTo(0);
    expect(hipAngleFromRad(degToRad(45))).toBeCloseTo(100);
    expect(hipAngleFromRad(degToRad(-45))).toBeCloseTo(-100);
  });

  test("throws error for out of range values", () => {
    expect(() => hipAngleFromRad(degToRad(46))).toThrowError("Value is out of range: 46 (-45, 45)");
    expect(() => hipAngleFromRad(degToRad(-46))).toThrowError("Value is out of range: -46 (-45, 45)");
  });
});

describe("getEndEffectorPosition", () => {
  const x = 13;
  const y = -13.28;
  const z = -13;

  const calculatePosition = (limbIndex: number, configuration: Configuration) => {
    return getEndEffectorPosition(limbIndex, configuration.getLimbConfiguration(0));
  };

  test("handles zero configuration", () => {
    const position = calculatePosition(0, Configuration.zero());
    expect(position.x).toBeCloseTo(x);
    expect(position.y).toBeCloseTo(y);
    expect(position.z).toBeCloseTo(z);
  });

  test("handles up configuration", () => {
    const position = calculatePosition(0, Configuration.up());
    expect(position.y).toBeLessThan(y);
  });

  test("handles down configuration", () => {
    const position = calculatePosition(0, Configuration.down());
    expect(position.y).toBeGreaterThan(y);
  });

  test("handles left configuration", () => {
    const position = calculatePosition(0, Configuration.left());
    expect(position.x).toBeCloseTo(x);
    expect(position.y).toBeGreaterThan(y);
    expect(position.z).toBeGreaterThan(z);
  });

  test("handles right configuration", () => {
    const position = calculatePosition(0, Configuration.right());
    expect(position.x).toBeCloseTo(x);
    expect(position.y).toBeGreaterThan(y);
    expect(position.z).toBeLessThan(z);
  });

  test("handles forward configuration", () => {
    const position = calculatePosition(0, Configuration.forward());
    expect(position.x).toBeLessThan(x);
    expect(position.y).toBeGreaterThan(y);
    expect(position.z).toBeCloseTo(z);
  });

  test("handles backward configuration", () => {
    const position = calculatePosition(0, Configuration.backward());
    expect(position.x).toBeGreaterThan(x);
    expect(position.y).toBeGreaterThan(y);
    expect(position.z).toBeCloseTo(z);
  });

  test("handles fall left configuration", () => {
    const position = calculatePosition(0, Configuration.fallLeft());
    expect(position.x).toBeCloseTo(x);
    expect(position.y).toBeGreaterThan(y);
    expect(position.z).toBeCloseTo(z);
  });

  test("handles fall right configuration", () => {
    const position = calculatePosition(0, Configuration.fallRight());
    expect(position.x).toBeCloseTo(x);
    expect(position.y).toBeLessThan(y);
    expect(position.z).toBeCloseTo(z);
  });

  test("handles fall forward configuration", () => {
    const position = calculatePosition(0, Configuration.fallForward());
    expect(position.x).toBeCloseTo(x);
    expect(position.y).toBeGreaterThan(y);
    expect(position.z).toBeCloseTo(z);
  });

  test("handles fall backward configuration", () => {
    const position = calculatePosition(0, Configuration.fallBackward());
    expect(position.x).toBeCloseTo(x);
    expect(position.y).toBeLessThan(y);
    expect(position.z).toBeCloseTo(z);
  });
});

describe("solveLimbConfiguration", () => {
  const calculatePosition = (limbIndex: number, configuration: Configuration) => {
    return getEndEffectorPosition(limbIndex, configuration.getLimbConfiguration(0));
  };

  test("handles zero configuration", () => {
    const position = calculatePosition(0, Configuration.zero());
    const limbConfiguration = solveLimbConfiguration(0, position);
    expect(limbConfiguration.shoulderAngle).toBeCloseTo(0);
    expect(limbConfiguration.leftHipAngle).toBeCloseTo(0);
    expect(limbConfiguration.rightHipAngle).toBeCloseTo(0);
  });

  test("handles up configuration", () => {
    const position = calculatePosition(0, Configuration.up());
    const limbConfiguration = solveLimbConfiguration(0, position);

    expect(limbConfiguration.shoulderAngle).toBeCloseTo(0);
    expect(limbConfiguration.leftHipAngle).toBeCloseTo(100);
    expect(limbConfiguration.rightHipAngle).toBeCloseTo(100);
  });

  test("handles down configuration", () => {
    const position = calculatePosition(0, Configuration.down());
    const limbConfiguration = solveLimbConfiguration(0, position);

    expect(limbConfiguration.shoulderAngle).toBeCloseTo(0);
    expect(limbConfiguration.leftHipAngle).toBeCloseTo(-100);
    expect(limbConfiguration.rightHipAngle).toBeCloseTo(-100);
  });

  test("handles left configuration", () => {
    const position = calculatePosition(0, Configuration.left());
    const limbConfiguration = solveLimbConfiguration(0, position);

    expect(limbConfiguration.shoulderAngle).toBeCloseTo(0);
    expect(limbConfiguration.leftHipAngle).toBeCloseTo(100);
    expect(limbConfiguration.rightHipAngle).toBeCloseTo(-100);
  });

  test("handles right configuration", () => {
    const position = calculatePosition(0, Configuration.right());
    const limbConfiguration = solveLimbConfiguration(0, position);

    expect(limbConfiguration.shoulderAngle).toBeCloseTo(0);
    expect(limbConfiguration.leftHipAngle).toBeCloseTo(-100);
    expect(limbConfiguration.rightHipAngle).toBeCloseTo(100);
  });

  test("handles forward configuration", () => {
    const position = calculatePosition(0, Configuration.forward());
    const limbConfiguration = solveLimbConfiguration(0, position);

    expect(limbConfiguration.shoulderAngle).toBeCloseTo(100);
    expect(limbConfiguration.leftHipAngle).toBeCloseTo(100);
    expect(limbConfiguration.rightHipAngle).toBeCloseTo(100);
  });

  test("handles backward configuration", () => {
    const position = calculatePosition(0, Configuration.backward());
    const limbConfiguration = solveLimbConfiguration(0, position);

    expect(limbConfiguration.shoulderAngle).toBeCloseTo(-100);
    expect(limbConfiguration.leftHipAngle).toBeCloseTo(100);
    expect(limbConfiguration.rightHipAngle).toBeCloseTo(100);
  });

  test("handles fall left configuration", () => {
    const position = calculatePosition(0, Configuration.fallLeft());
    const limbConfiguration = solveLimbConfiguration(0, position);

    expect(limbConfiguration.shoulderAngle).toBeCloseTo(0);
    expect(limbConfiguration.leftHipAngle).toBeCloseTo(-100);
    expect(limbConfiguration.rightHipAngle).toBeCloseTo(-100);
  });

  test("handles fall right configuration", () => {
    const position = calculatePosition(0, Configuration.fallRight());
    const limbConfiguration = solveLimbConfiguration(0, position);

    expect(limbConfiguration.shoulderAngle).toBeCloseTo(0);
    expect(limbConfiguration.leftHipAngle).toBeCloseTo(100);
    expect(limbConfiguration.rightHipAngle).toBeCloseTo(100);
  });

  test("handles fall forward configuration", () => {
    const position = calculatePosition(0, Configuration.fallForward());
    const limbConfiguration = solveLimbConfiguration(0, position);

    expect(limbConfiguration.shoulderAngle).toBeCloseTo(0);
    expect(limbConfiguration.leftHipAngle).toBeCloseTo(-100);
    expect(limbConfiguration.rightHipAngle).toBeCloseTo(-100);
  });

  test("handles fall backward configuration", () => {
    const position = calculatePosition(0, Configuration.fallBackward());
    const limbConfiguration = solveLimbConfiguration(0, position);

    expect(limbConfiguration.shoulderAngle).toBeCloseTo(0);
    expect(limbConfiguration.leftHipAngle).toBeCloseTo(100);
    expect(limbConfiguration.rightHipAngle).toBeCloseTo(100);
  });
});
