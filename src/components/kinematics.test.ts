import { expect, test, describe } from "vitest";
import {
  shoulderAngleFromPercentage,
  shoulderAngleFromRad,
  hipAngleFromPercentage,
  hipAngleFromRad,
  limbForwardKinematics,
  limbInverseKinematics,
  planeForwardKinematics,
  minTranslationY,
  maxTranslationY,
  translationY,
  minTranslationX,
  maxTranslationX,
  translationX,
  minTranslationZ,
  maxTranslationZ,
  translationZ,
} from "./kinematics";
import { degToRad } from "three/src/math/MathUtils.js";
import { Configuration, LimbConfiguration } from "./configurations";
import { Quaternion, Vector3 } from "three";

const endEffector = new Vector3(13, -13.28, -13);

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

describe("limbForwardKinematics", () => {
  test("handles zero configuration", () => {
    const position = limbForwardKinematics(0, LimbConfiguration.zero());
    expect(position.x).toBeCloseTo(endEffector.x);
    expect(position.y).toBeCloseTo(endEffector.y);
    expect(position.z).toBeCloseTo(endEffector.z);
  });

  test("handles up configuration", () => {
    const position = limbForwardKinematics(0, LimbConfiguration.up());
    expect(position.y).toBeLessThan(endEffector.y);
  });

  test("handles down configuration", () => {
    const position = limbForwardKinematics(0, LimbConfiguration.down());
    expect(position.y).toBeGreaterThan(endEffector.y);
  });

  test("handles left configuration", () => {
    const position = limbForwardKinematics(0, LimbConfiguration.left());
    expect(position.x).toBeCloseTo(endEffector.x);
    expect(position.y).toBeGreaterThan(endEffector.y);
    expect(position.z).toBeGreaterThan(endEffector.z);
  });

  test("handles right configuration", () => {
    const position = limbForwardKinematics(0, LimbConfiguration.right());
    expect(position.x).toBeCloseTo(endEffector.x);
    expect(position.y).toBeGreaterThan(endEffector.y);
    expect(position.z).toBeLessThan(endEffector.z);
  });

  test("handles forward configuration", () => {
    const position = limbForwardKinematics(0, LimbConfiguration.forward());
    expect(position.x).toBeLessThan(endEffector.x);
    expect(position.y).toBeGreaterThan(endEffector.y);
    expect(position.z).toBeCloseTo(endEffector.z);
  });

  test("handles backward configuration", () => {
    const position = limbForwardKinematics(0, LimbConfiguration.backward());
    expect(position.x).toBeGreaterThan(endEffector.x);
    expect(position.y).toBeGreaterThan(endEffector.y);
    expect(position.z).toBeCloseTo(endEffector.z);
  });

  test("handles fall left configuration", () => {
    const position = limbForwardKinematics(0, LimbConfiguration.fallLeft(0));
    expect(position.x).toBeCloseTo(endEffector.x);
    expect(position.y).toBeGreaterThan(endEffector.y);
    expect(position.z).toBeCloseTo(endEffector.z);
  });

  test("handles fall right configuration", () => {
    const position = limbForwardKinematics(0, LimbConfiguration.fallRight(0));
    expect(position.x).toBeCloseTo(endEffector.x);
    expect(position.y).toBeLessThan(endEffector.y);
    expect(position.z).toBeCloseTo(endEffector.z);
  });

  test("handles fall forward configuration", () => {
    const position = limbForwardKinematics(0, LimbConfiguration.fallForward(0));
    expect(position.x).toBeCloseTo(endEffector.x);
    expect(position.y).toBeGreaterThan(endEffector.y);
    expect(position.z).toBeCloseTo(endEffector.z);
  });

  test("handles fall backward configuration", () => {
    const position = limbForwardKinematics(0, LimbConfiguration.fallBackward(0));
    expect(position.x).toBeCloseTo(endEffector.x);
    expect(position.y).toBeLessThan(endEffector.y);
    expect(position.z).toBeCloseTo(endEffector.z);
  });

  test("acts as the inverse of limbInverseKinematics", () => {
    const x = 14;
    const y = -12;
    const z = -11;

    const position = new Vector3(x, y, z);
    const limbConfiguration = limbInverseKinematics(0, position);
    const solvedPosition = limbForwardKinematics(0, limbConfiguration);

    expect(solvedPosition.x).toBeCloseTo(x);
    expect(solvedPosition.y).toBeCloseTo(y);
    expect(solvedPosition.z).toBeCloseTo(z);
  });
});

describe("limbInverseKinematics", () => {
  test("handles zero configuration", () => {
    const position = limbForwardKinematics(0, LimbConfiguration.zero());
    const limbConfiguration = limbInverseKinematics(0, position);
    expect(limbConfiguration.shoulderAngle).toBeCloseTo(0);
    expect(limbConfiguration.leftHipAngle).toBeCloseTo(0);
    expect(limbConfiguration.rightHipAngle).toBeCloseTo(0);
  });

  test("handles up configuration", () => {
    const position = limbForwardKinematics(0, LimbConfiguration.up());
    const limbConfiguration = limbInverseKinematics(0, position);
    expect(limbConfiguration.shoulderAngle).toBeCloseTo(0);
    expect(limbConfiguration.leftHipAngle).toBeCloseTo(100);
    expect(limbConfiguration.rightHipAngle).toBeCloseTo(100);
  });

  test("handles down configuration", () => {
    const position = limbForwardKinematics(0, LimbConfiguration.down());
    const limbConfiguration = limbInverseKinematics(0, position);
    expect(limbConfiguration.shoulderAngle).toBeCloseTo(0);
    expect(limbConfiguration.leftHipAngle).toBeCloseTo(-100);
    expect(limbConfiguration.rightHipAngle).toBeCloseTo(-100);
  });

  test("handles left configuration", () => {
    const position = limbForwardKinematics(0, LimbConfiguration.left());
    const limbConfiguration = limbInverseKinematics(0, position);
    expect(limbConfiguration.shoulderAngle).toBeCloseTo(0);
    expect(limbConfiguration.leftHipAngle).toBeCloseTo(100);
    expect(limbConfiguration.rightHipAngle).toBeCloseTo(-100);
  });

  test("handles right configuration", () => {
    const position = limbForwardKinematics(0, LimbConfiguration.right());
    const limbConfiguration = limbInverseKinematics(0, position);
    expect(limbConfiguration.shoulderAngle).toBeCloseTo(0);
    expect(limbConfiguration.leftHipAngle).toBeCloseTo(-100);
    expect(limbConfiguration.rightHipAngle).toBeCloseTo(100);
  });

  test("handles forward configuration", () => {
    const position = limbForwardKinematics(0, LimbConfiguration.forward());
    const limbConfiguration = limbInverseKinematics(0, position);
    expect(limbConfiguration.shoulderAngle).toBeCloseTo(100);
    expect(limbConfiguration.leftHipAngle).toBeCloseTo(100);
    expect(limbConfiguration.rightHipAngle).toBeCloseTo(100);
  });

  test("handles backward configuration", () => {
    const position = limbForwardKinematics(0, LimbConfiguration.backward());
    const limbConfiguration = limbInverseKinematics(0, position);
    expect(limbConfiguration.shoulderAngle).toBeCloseTo(-100);
    expect(limbConfiguration.leftHipAngle).toBeCloseTo(100);
    expect(limbConfiguration.rightHipAngle).toBeCloseTo(100);
  });

  test("handles fall left configuration", () => {
    const position = limbForwardKinematics(0, LimbConfiguration.fallLeft(0));
    const limbConfiguration = limbInverseKinematics(0, position);
    expect(limbConfiguration.shoulderAngle).toBeCloseTo(0);
    expect(limbConfiguration.leftHipAngle).toBeCloseTo(-100);
    expect(limbConfiguration.rightHipAngle).toBeCloseTo(-100);
  });

  test("handles fall right configuration", () => {
    const position = limbForwardKinematics(0, LimbConfiguration.fallRight(0));
    const limbConfiguration = limbInverseKinematics(0, position);
    expect(limbConfiguration.shoulderAngle).toBeCloseTo(0);
    expect(limbConfiguration.leftHipAngle).toBeCloseTo(100);
    expect(limbConfiguration.rightHipAngle).toBeCloseTo(100);
  });

  test("handles fall forward configuration", () => {
    const position = limbForwardKinematics(0, LimbConfiguration.fallForward(0));
    const limbConfiguration = limbInverseKinematics(0, position);
    expect(limbConfiguration.shoulderAngle).toBeCloseTo(0);
    expect(limbConfiguration.leftHipAngle).toBeCloseTo(-100);
    expect(limbConfiguration.rightHipAngle).toBeCloseTo(-100);
  });

  test("handles fall backward configuration", () => {
    const position = limbForwardKinematics(0, LimbConfiguration.fallBackward(0));
    const limbConfiguration = limbInverseKinematics(0, position);
    expect(limbConfiguration.shoulderAngle).toBeCloseTo(0);
    expect(limbConfiguration.leftHipAngle).toBeCloseTo(100);
    expect(limbConfiguration.rightHipAngle).toBeCloseTo(100);
  });

  test("acts as the inverse of limbForwardKinematics", () => {
    const shoulderAngle = degToRad(5);
    const leftHipAngle = degToRad(10);
    const rightHipAngle = degToRad(25);

    const limbConfiguration = new LimbConfiguration(shoulderAngle, leftHipAngle, rightHipAngle);
    const position = limbForwardKinematics(0, limbConfiguration);
    const solvedLimbConfiguration = limbInverseKinematics(0, position);
    expect(solvedLimbConfiguration.shoulderAngle).toBeCloseTo(shoulderAngle);
    expect(solvedLimbConfiguration.leftHipAngle).toBeCloseTo(leftHipAngle);
    expect(solvedLimbConfiguration.rightHipAngle).toBeCloseTo(rightHipAngle);
  });
});

describe("planeForwardKinematics", () => {
  test("returns the correct initial position", () => {
    const position = planeForwardKinematics(0, new Quaternion(), new Vector3(), new Vector3(1, 1, 1));
    expect(position.x).toBeCloseTo(endEffector.x);
    expect(position.y).toBeCloseTo(endEffector.y);
    expect(position.z).toBeCloseTo(endEffector.z);
  });

  test("handles rotation along the x-axis", () => {
    const rotation = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), degToRad(10));
    const position = planeForwardKinematics(0, rotation, new Vector3(), new Vector3(1, 1, 1));
    expect(position.x).toBeCloseTo(endEffector.x);
    expect(position.y).toBeGreaterThan(endEffector.y);
    expect(position.z).toBeGreaterThan(endEffector.z);
  });

  test("handles translation along the x-axis", () => {
    const position = planeForwardKinematics(0, new Quaternion(), new Vector3(1, 0, 0), new Vector3(1, 1, 1));
    expect(position.x).toBeCloseTo(endEffector.x + 1);
    expect(position.y).toBeCloseTo(endEffector.y);
    expect(position.z).toBeCloseTo(endEffector.z);
  });

  test("handles scaling along the x-axis", () => {
    const position = planeForwardKinematics(0, new Quaternion(), new Vector3(), new Vector3(2, 1, 1));
    expect(position.x).toBeCloseTo(endEffector.x * 2);
    expect(position.y).toBeCloseTo(endEffector.y);
    expect(position.z).toBeCloseTo(endEffector.z);
  });

  test("handles rotation along the y-axis", () => {
    const rotation = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), degToRad(10));
    const position = planeForwardKinematics(0, rotation, new Vector3(), new Vector3(1, 1, 1));
    expect(position.x).toBeLessThan(endEffector.x);
    expect(position.y).toBeCloseTo(endEffector.y);
    expect(position.z).toBeLessThan(endEffector.z);
  });

  test("handles translation along the y-axis", () => {
    const position = planeForwardKinematics(0, new Quaternion(), new Vector3(0, 1, 0), new Vector3(1, 1, 1));
    expect(position.x).toBeCloseTo(endEffector.x);
    expect(position.y).toBeCloseTo(endEffector.y + 1);
    expect(position.z).toBeCloseTo(endEffector.z);
  });

  test("ignores scaling along the y-axis", () => {
    const position = planeForwardKinematics(0, new Quaternion(), new Vector3(), new Vector3(1, 2, 1));
    expect(position.x).toBeCloseTo(endEffector.x);
    expect(position.y).toBeCloseTo(endEffector.y);
    expect(position.z).toBeCloseTo(endEffector.z);
  });

  test("handles rotation along the z-axis", () => {
    const rotation = new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), degToRad(10));
    const position = planeForwardKinematics(0, rotation, new Vector3(), new Vector3(1, 1, 1));
    expect(position.x).toBeLessThan(endEffector.x);
    expect(position.y).toBeGreaterThan(endEffector.y);
    expect(position.z).toBeCloseTo(endEffector.z);
  });

  test("handles translation along the z-axis", () => {
    const position = planeForwardKinematics(0, new Quaternion(), new Vector3(0, 0, 1), new Vector3(1, 1, 1));
    expect(position.x).toBeCloseTo(endEffector.x);
    expect(position.y).toBeCloseTo(endEffector.y);
    expect(position.z).toBeCloseTo(endEffector.z + 1);
  });

  test("handles scaling along the z-axis", () => {
    const position = planeForwardKinematics(0, new Quaternion(), new Vector3(), new Vector3(1, 1, 2));
    expect(position.x).toBeCloseTo(endEffector.x);
    expect(position.y).toBeCloseTo(endEffector.y);
    expect(position.z).toBeCloseTo(endEffector.z * 2);
  });
});

describe("minTranslationX", () => {
  test("returns the correct minimum translation along the x-axis", () => {
    const x = minTranslationX();
    expect(x).toBeCloseTo(-9.4);
  });
});

describe("maxTranslationX", () => {
  test("returns the correct maximum translation along the x-axis", () => {
    const x = maxTranslationX();
    expect(x).toBeCloseTo(9.4);
  });
});

describe("translationX", () => {
  test("returns the correct translation along the x-axis for zero configuration", () => {
    const x = translationX(Configuration.zero());
    expect(x).toBeCloseTo(0);
  });
});

describe("minTranslationY", () => {
  test("returns the correct minimum translation along the y-axis", () => {
    const y = minTranslationY();
    expect(y).toBeCloseTo(-16);
  });
});

describe("maxTranslationY", () => {
  test("returns the correct maximum translation along the y-axis", () => {
    const y = maxTranslationY();
    expect(y).toBeCloseTo(-9.12);
  });
});

describe("translationY", () => {
  test("returns the correct translation along the y-axis for zero configuration", () => {
    const y = translationY(Configuration.zero());
    expect(y).toBeCloseTo(-13.28);
  });
});

describe("minTranslationZ", () => {
  test("returns the correct minimum translation along the z-axis", () => {
    const z = minTranslationZ();
    expect(z).toBeCloseTo(-4.57);
  });
});

describe("maxTranslationZ", () => {
  test("returns the correct maximum translation along the z-axis", () => {
    const z = maxTranslationZ();
    expect(z).toBeCloseTo(4.57);
  });
});

describe("translationZ", () => {
  test("returns the correct translation along the z-axis for zero configuration", () => {
    const z = translationZ(Configuration.zero());
    expect(z).toBeCloseTo(0);
  });
});
