import { expect, test, describe } from "vitest";
import {
  shoulderAngleFromPercentage,
  shoulderAngleFromRad,
  hipAngleFromPercentage,
  hipAngleFromRad,
  getEndEffectorPositions,
  inverseKinematics,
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

describe("getEndEffectorPositions", () => {
  test("handles zero configuration", () => {
    const [position] = getEndEffectorPositions(Configuration.zero());
    expect(position.x).toBeCloseTo(endEffector.x);
    expect(position.y).toBeCloseTo(endEffector.y);
    expect(position.z).toBeCloseTo(endEffector.z);
  });

  test("handles up configuration", () => {
    const [position] = getEndEffectorPositions(Configuration.up());
    expect(position.y).toBeLessThan(endEffector.y);
  });

  test("handles down configuration", () => {
    const [position] = getEndEffectorPositions(Configuration.down());
    expect(position.y).toBeGreaterThan(endEffector.y);
  });

  test("handles left configuration", () => {
    const [position] = getEndEffectorPositions(Configuration.left());
    expect(position.x).toBeCloseTo(endEffector.x);
    expect(position.y).toBeGreaterThan(endEffector.y);
    expect(position.z).toBeGreaterThan(endEffector.z);
  });

  test("handles right configuration", () => {
    const [position] = getEndEffectorPositions(Configuration.right());
    expect(position.x).toBeCloseTo(endEffector.x);
    expect(position.y).toBeGreaterThan(endEffector.y);
    expect(position.z).toBeLessThan(endEffector.z);
  });

  test("handles forward configuration", () => {
    const [position] = getEndEffectorPositions(Configuration.forward());
    expect(position.x).toBeLessThan(endEffector.x);
    expect(position.y).toBeGreaterThan(endEffector.y);
    expect(position.z).toBeCloseTo(endEffector.z);
  });

  test("handles backward configuration", () => {
    const [position] = getEndEffectorPositions(Configuration.backward());
    expect(position.x).toBeGreaterThan(endEffector.x);
    expect(position.y).toBeGreaterThan(endEffector.y);
    expect(position.z).toBeCloseTo(endEffector.z);
  });

  test("handles fall left configuration", () => {
    const [position] = getEndEffectorPositions(Configuration.fallLeft());
    expect(position.x).toBeCloseTo(endEffector.x);
    expect(position.y).toBeGreaterThan(endEffector.y);
    expect(position.z).toBeCloseTo(endEffector.z);
  });

  test("handles fall right configuration", () => {
    const [position] = getEndEffectorPositions(Configuration.fallRight());
    expect(position.x).toBeCloseTo(endEffector.x);
    expect(position.y).toBeLessThan(endEffector.y);
    expect(position.z).toBeCloseTo(endEffector.z);
  });

  test("handles fall forward configuration", () => {
    const [position] = getEndEffectorPositions(Configuration.fallForward());
    expect(position.x).toBeCloseTo(endEffector.x);
    expect(position.y).toBeGreaterThan(endEffector.y);
    expect(position.z).toBeCloseTo(endEffector.z);
  });

  test("handles fall backward configuration", () => {
    const [position] = getEndEffectorPositions(Configuration.fallBackward());
    expect(position.x).toBeCloseTo(endEffector.x);
    expect(position.y).toBeLessThan(endEffector.y);
    expect(position.z).toBeCloseTo(endEffector.z);
  });

  test("acts as the inverse of inverseKinematics", () => {
    const positions = [new Vector3(14, -12, -11), new Vector3(14, -12, 11), new Vector3(-14, -12, -11), new Vector3(-14, -12, 11)];
    const configuration = inverseKinematics(positions).unwrap();
    const solvedPositions = getEndEffectorPositions(configuration);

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

describe("inverseKinematics", () => {
  test("handles zero configuration", () => {
    const positions = getEndEffectorPositions(Configuration.zero());
    const limbConfiguration = inverseKinematics(positions).unwrap().getLimbConfiguration(0);
    expect(limbConfiguration.shoulderAngle).toBeCloseTo(0);
    expect(limbConfiguration.leftHipAngle).toBeCloseTo(0);
    expect(limbConfiguration.rightHipAngle).toBeCloseTo(0);
  });

  test("handles up limbConfiguration", () => {
    const positions = getEndEffectorPositions(Configuration.up());
    const limbConfiguration = inverseKinematics(positions).unwrap().getLimbConfiguration(0);
    expect(limbConfiguration.shoulderAngle).toBeCloseTo(0);
    expect(limbConfiguration.leftHipAngle).toBeCloseTo(100);
    expect(limbConfiguration.rightHipAngle).toBeCloseTo(100);
  });

  test("handles down limbConfiguration", () => {
    const positions = getEndEffectorPositions(Configuration.down());
    const limbConfiguration = inverseKinematics(positions).unwrap().getLimbConfiguration(0);
    expect(limbConfiguration.shoulderAngle).toBeCloseTo(0);
    expect(limbConfiguration.leftHipAngle).toBeCloseTo(-100);
    expect(limbConfiguration.rightHipAngle).toBeCloseTo(-100);
  });

  test("handles left limbConfiguration", () => {
    const positions = getEndEffectorPositions(Configuration.left());
    const limbConfiguration = inverseKinematics(positions).unwrap().getLimbConfiguration(0);
    expect(limbConfiguration.shoulderAngle).toBeCloseTo(0);
    expect(limbConfiguration.leftHipAngle).toBeCloseTo(100);
    expect(limbConfiguration.rightHipAngle).toBeCloseTo(-100);
  });

  test("handles right limbConfiguration", () => {
    const positions = getEndEffectorPositions(Configuration.right());
    const limbConfiguration = inverseKinematics(positions).unwrap().getLimbConfiguration(0);
    expect(limbConfiguration.shoulderAngle).toBeCloseTo(0);
    expect(limbConfiguration.leftHipAngle).toBeCloseTo(-100);
    expect(limbConfiguration.rightHipAngle).toBeCloseTo(100);
  });

  test("handles forward limbConfiguration", () => {
    const positions = getEndEffectorPositions(Configuration.forward());
    const limbConfiguration = inverseKinematics(positions).unwrap().getLimbConfiguration(0);
    expect(limbConfiguration.shoulderAngle).toBeCloseTo(100);
    expect(limbConfiguration.leftHipAngle).toBeCloseTo(100);
    expect(limbConfiguration.rightHipAngle).toBeCloseTo(100);
  });

  test("handles backward limbConfiguration", () => {
    const positions = getEndEffectorPositions(Configuration.backward());
    const limbConfiguration = inverseKinematics(positions).unwrap().getLimbConfiguration(0);
    expect(limbConfiguration.shoulderAngle).toBeCloseTo(-100);
    expect(limbConfiguration.leftHipAngle).toBeCloseTo(100);
    expect(limbConfiguration.rightHipAngle).toBeCloseTo(100);
  });

  test("handles fall left limbConfiguration", () => {
    const positions = getEndEffectorPositions(Configuration.fallLeft());
    const limbConfiguration = inverseKinematics(positions).unwrap().getLimbConfiguration(0);
    expect(limbConfiguration.shoulderAngle).toBeCloseTo(0);
    expect(limbConfiguration.leftHipAngle).toBeCloseTo(-100);
    expect(limbConfiguration.rightHipAngle).toBeCloseTo(-100);
  });

  test("handles fall right limbConfiguration", () => {
    const positions = getEndEffectorPositions(Configuration.fallRight());
    const limbConfiguration = inverseKinematics(positions).unwrap().getLimbConfiguration(0);
    expect(limbConfiguration.shoulderAngle).toBeCloseTo(0);
    expect(limbConfiguration.leftHipAngle).toBeCloseTo(100);
    expect(limbConfiguration.rightHipAngle).toBeCloseTo(100);
  });

  test("handles fall forward limbConfiguration", () => {
    const positions = getEndEffectorPositions(Configuration.fallForward());
    const limbConfiguration = inverseKinematics(positions).unwrap().getLimbConfiguration(0);
    expect(limbConfiguration.shoulderAngle).toBeCloseTo(0);
    expect(limbConfiguration.leftHipAngle).toBeCloseTo(-100);
    expect(limbConfiguration.rightHipAngle).toBeCloseTo(-100);
  });

  test("handles fall backward limbConfiguration", () => {
    const positions = getEndEffectorPositions(Configuration.fallBackward());
    const limbConfiguration = inverseKinematics(positions).unwrap().getLimbConfiguration(0);
    expect(limbConfiguration.shoulderAngle).toBeCloseTo(0);
    expect(limbConfiguration.leftHipAngle).toBeCloseTo(100);
    expect(limbConfiguration.rightHipAngle).toBeCloseTo(100);
  });

  test("acts as the inverse of getEndEffectorPositions", () => {
    const shoulderAngles = [degToRad(5), degToRad(5), degToRad(5), degToRad(5)];
    const frontHipAngles = [degToRad(10), degToRad(10), degToRad(10), degToRad(10)];
    const backHipAngles = [degToRad(25), degToRad(25), degToRad(25), degToRad(25)];
    const configuration = new Configuration(shoulderAngles, frontHipAngles, backHipAngles);
    const positions = getEndEffectorPositions(configuration);
    const solvedConfiguration = inverseKinematics(positions).unwrap();

    expect(solvedConfiguration.shoulderAngles[0]).toBeCloseTo(shoulderAngles[0]);
    expect(solvedConfiguration.shoulderAngles[1]).toBeCloseTo(shoulderAngles[1]);
    expect(solvedConfiguration.shoulderAngles[2]).toBeCloseTo(shoulderAngles[2]);
    expect(solvedConfiguration.shoulderAngles[3]).toBeCloseTo(shoulderAngles[3]);

    expect(solvedConfiguration.frontHipAngles[0]).toBeCloseTo(frontHipAngles[0]);
    expect(solvedConfiguration.frontHipAngles[1]).toBeCloseTo(frontHipAngles[1]);
    expect(solvedConfiguration.frontHipAngles[2]).toBeCloseTo(frontHipAngles[2]);
    expect(solvedConfiguration.frontHipAngles[3]).toBeCloseTo(frontHipAngles[3]);

    expect(solvedConfiguration.backHipAngles[0]).toBeCloseTo(backHipAngles[0]);
    expect(solvedConfiguration.backHipAngles[1]).toBeCloseTo(backHipAngles[1]);
    expect(solvedConfiguration.backHipAngles[2]).toBeCloseTo(backHipAngles[2]);
    expect(solvedConfiguration.backHipAngles[3]).toBeCloseTo(backHipAngles[3]);
  });
});

// // describe("planeForwardKinematics", () => {
// //   test("returns the correct initial position", () => {
// //     const [position] = planeForwardKinematics(new Quaternion(), new Vector3(), new Vector3(1, 1, 1));
// //     expect(position.x).toBeCloseTo(endEffector.x);
// //     expect(position.y).toBeCloseTo(endEffector.y);
// //     expect(position.z).toBeCloseTo(endEffector.z);
// //   });

// //   test("handles rotation along the x-axis", () => {
// //     const rotation = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), degToRad(10));
// //     const [position] = planeForwardKinematics(rotation, new Vector3(), new Vector3(1, 1, 1));
// //     expect(position.x).toBeCloseTo(endEffector.x);
// //     expect(position.y).toBeGreaterThan(endEffector.y);
// //     expect(position.z).toBeGreaterThan(endEffector.z);
// //   });

// //   test("handles translation along the x-axis", () => {
// //     const [position] = planeForwardKinematics(new Quaternion(), new Vector3(1, 0, 0), new Vector3(1, 1, 1));
// //     expect(position.x).toBeCloseTo(endEffector.x + 1);
// //     expect(position.y).toBeCloseTo(endEffector.y);
// //     expect(position.z).toBeCloseTo(endEffector.z);
// //   });

// //   test("handles scaling along the x-axis", () => {
// //     const [position] = planeForwardKinematics(new Quaternion(), new Vector3(), new Vector3(2, 1, 1));
// //     expect(position.x).toBeCloseTo(endEffector.x * 2);
// //     expect(position.y).toBeCloseTo(endEffector.y);
// //     expect(position.z).toBeCloseTo(endEffector.z);
// //   });

// //   test("handles rotation along the y-axis", () => {
// //     const rotation = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), degToRad(10));
// //     const [position] = planeForwardKinematics(rotation, new Vector3(), new Vector3(1, 1, 1));
// //     expect(position.x).toBeLessThan(endEffector.x);
// //     expect(position.y).toBeCloseTo(endEffector.y);
// //     expect(position.z).toBeLessThan(endEffector.z);
// //   });

// //   test("handles translation along the y-axis", () => {
// //     const [position] = planeForwardKinematics(new Quaternion(), new Vector3(0, 1, 0), new Vector3(1, 1, 1));
// //     expect(position.x).toBeCloseTo(endEffector.x);
// //     expect(position.y).toBeCloseTo(endEffector.y + 1);
// //     expect(position.z).toBeCloseTo(endEffector.z);
// //   });

// //   test("ignores scaling along the y-axis", () => {
// //     const [position] = planeForwardKinematics(new Quaternion(), new Vector3(), new Vector3(1, 2, 1));
// //     expect(position.x).toBeCloseTo(endEffector.x);
// //     expect(position.y).toBeCloseTo(endEffector.y);
// //     expect(position.z).toBeCloseTo(endEffector.z);
// //   });

// //   test("handles rotation along the z-axis", () => {
// //     const rotation = new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), degToRad(10));
// //     const [position] = planeForwardKinematics(rotation, new Vector3(), new Vector3(1, 1, 1));
// //     expect(position.x).toBeLessThan(endEffector.x);
// //     expect(position.y).toBeGreaterThan(endEffector.y);
// //     expect(position.z).toBeCloseTo(endEffector.z);
// //   });

// //   test("handles translation along the z-axis", () => {
// //     const [position] = planeForwardKinematics(new Quaternion(), new Vector3(0, 0, 1), new Vector3(1, 1, 1));
// //     expect(position.x).toBeCloseTo(endEffector.x);
// //     expect(position.y).toBeCloseTo(endEffector.y);
// //     expect(position.z).toBeCloseTo(endEffector.z + 1);
// //   });

// //   test("handles scaling along the z-axis", () => {
// //     const [position] = planeForwardKinematics(new Quaternion(), new Vector3(), new Vector3(1, 1, 2));
// //     expect(position.x).toBeCloseTo(endEffector.x);
// //     expect(position.y).toBeCloseTo(endEffector.y);
// //     expect(position.z).toBeCloseTo(endEffector.z * 2);
// //   });
// // });

// // describe("minBodyPositionX", () => {
// //   test("returns the correct minimum position along the x-axis", () => {
// //     const x = minBodyPositionX;
// //     expect(x).toBeCloseTo(-9.4);
// //   });
// // });

// // describe("maxBodyPositionX", () => {
// //   test("returns the correct maximum position along the x-axis", () => {
// //     const x = maxBodyPositionX;
// //     expect(x).toBeCloseTo(9.4);
// //   });
// // });

// // describe("bodyPositionX", () => {
// //   test("returns the correct plane position along the x-axis for zero configuration", () => {
// //     const x = bodyPositionX(Configuration.zero());
// //     expect(x).toBeCloseTo(0);
// //   });
// // });

// // describe("minBodyPositionY", () => {
// //   test("returns the correct minimum position along the y-axis", () => {
// //     const y = minBodyPositionY;
// //     expect(y).toBeCloseTo(9.12);
// //   });
// // });

// // describe("maxBodyPositionY", () => {
// //   test("returns the correct maximum position along the y-axis", () => {
// //     const y = maxBodyPositionY;
// //     expect(y).toBeCloseTo(16);
// //   });
// // });

// // describe("bodyPositionY", () => {
// //   test("returns the correct plane position along the y-axis for zero configuration", () => {
// //     const y = bodyPositionY(Configuration.zero());
// //     expect(y).toBeCloseTo(13.28);
// //   });
// // });

// // describe("minBodyPositionZ", () => {
// //   test("returns the correct minimum position along the z-axis", () => {
// //     const z = minBodyPositionZ;
// //     expect(z).toBeCloseTo(-4.57);
// //   });
// // });

// // describe("maxBodyPositionZ", () => {
// //   test("returns the correct maximum position along the z-axis", () => {
// //     const z = maxBodyPositionZ;
// //     expect(z).toBeCloseTo(4.57);
// //   });
// // });

// // describe("bodyPositionZ", () => {
// //   test("returns the correct plane position along the z-axis for zero configuration", () => {
// //     const z = bodyPositionZ(Configuration.zero());
// //     expect(z).toBeCloseTo(0);
// //   });
// // });

// describe("counteractLimbForwardKinematics", () => {
//   test("returns the correct initial position", () => {
//     const counteractPosition = counteractLimbForwardKinematics(0, new Quaternion(), new Vector3());
//     expect(counteractPosition.x).toBeCloseTo(endEffector.x);
//     expect(counteractPosition.y).toBeCloseTo(endEffector.y);
//     expect(counteractPosition.z).toBeCloseTo(endEffector.z);
//   });

//   test("it handles rotation along the x-axis", () => {
//     const rotation = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), degToRad(10));
//     const counteractPosition = counteractLimbForwardKinematics(0, rotation, new Vector3());
//     expect(counteractPosition.x).toBeCloseTo(endEffector.x);
//     expect(counteractPosition.y).toBeGreaterThan(endEffector.y);
//     expect(counteractPosition.z).toBeLessThan(endEffector.z);
//   });

//   test("it handles rotation along the y-axis", () => {
//     const rotation = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), degToRad(10));
//     const counteractPosition = counteractLimbForwardKinematics(0, rotation, new Vector3());
//     expect(counteractPosition.x).toBeLessThan(endEffector.x);
//     expect(counteractPosition.y).toBeCloseTo(endEffector.y);
//     expect(counteractPosition.z).toBeLessThan(endEffector.z);
//   });

//   test("it handles rotation along the z-axis", () => {
//     const rotation = new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), degToRad(10));
//     const counteractPosition = counteractLimbForwardKinematics(0, rotation, new Vector3());
//     expect(counteractPosition.x).toBeGreaterThan(endEffector.x);
//     expect(counteractPosition.y).toBeGreaterThan(endEffector.y);
//     expect(counteractPosition.z).toBeCloseTo(endEffector.z);
//   });
// });
