import { expect, test, describe } from "vitest";
import { forwardKinematics } from "./forward2";
import { Pose } from "@/lib/poses/pose2";

describe("forwardKinematics", () => {
  test("handles zero pose", () => {
    const [position1, _position2, position3, _position4] = forwardKinematics(Pose.zero());

    expect(position1.x).toBeCloseTo(27.61);
    expect(position1.y).toBeCloseTo(-10.61);
    expect(position1.z).toBeCloseTo(-13);

    expect(position3.x).toBeCloseTo(-27.61);
    expect(position3.y).toBeCloseTo(-10.61);
    expect(position3.z).toBeCloseTo(-13);
  });

  test("handles center pose", () => {
    const [position1, _position2, position3, _position4] = forwardKinematics(Pose.center());

    expect(position1.x).toBeCloseTo(17);
    expect(position1.y).toBeCloseTo(-12.82);
    expect(position1.z).toBeCloseTo(-13);

    expect(position3.x).toBeCloseTo(-17);
    expect(position3.y).toBeCloseTo(-12.82);
    expect(position3.z).toBeCloseTo(-13);
  });

  test("handles up pose", () => {
    const [position] = forwardKinematics(Pose.up());

    expect(position.x).toBeCloseTo(17);
    expect(position.y).toBeCloseTo(-15);
    expect(position.z).toBeCloseTo(-13);
  });

  test("handles down pose", () => {
    const [position] = forwardKinematics(Pose.down());
    expect(position.x).toBeCloseTo(17);
    expect(position.y).toBeCloseTo(-10.63);
    expect(position.z).toBeCloseTo(-13);
  });

  test("handles left pose", () => {
    const [position] = forwardKinematics(Pose.left());
    expect(position.x).toBeCloseTo(17);
    expect(position.y).toBeCloseTo(-12.82);
    expect(position.z).toBeCloseTo(-7.69);
  });

  test("handles right pose", () => {
    const [position] = forwardKinematics(Pose.right());
    expect(position.x).toBeCloseTo(17);
    expect(position.y).toBeCloseTo(-12.82);
    expect(position.z).toBeCloseTo(-18.31);
  });

  test("handles forward pose", () => {
    const [position] = forwardKinematics(Pose.forward());
    expect(position.x).toBeCloseTo(11.51);
    expect(position.y).toBeCloseTo(-12.82);
    expect(position.z).toBeCloseTo(-13);
  });

  test("handles backward pose", () => {
    const [position] = forwardKinematics(Pose.backward());
    expect(position.x).toBeCloseTo(22.49);
    expect(position.y).toBeCloseTo(-12.82);
    expect(position.z).toBeCloseTo(-13);
  });

  test("handles fall left pose", () => {
    const [position] = forwardKinematics(Pose.fallLeft());
    expect(position.x).toBeCloseTo(17);
    expect(position.y).toBeCloseTo(-13.86);
    expect(position.z).toBeCloseTo(-7.26);
  });

  test("handles fall right pose", () => {
    const [position] = forwardKinematics(Pose.fallRight());
    expect(position.x).toBeCloseTo(17);
    expect(position.y).toBeCloseTo(-13.86);
    expect(position.z).toBeCloseTo(-18.74);
  });

  test("handles fall forward pose", () => {
    const [position] = forwardKinematics(Pose.fallForward());
    expect(position.x).toBeCloseTo(9.61);
    expect(position.y).toBeCloseTo(-10.06);
    expect(position.z).toBeCloseTo(-13);
  });

  test("handles fall backward pose", () => {
    const [position] = forwardKinematics(Pose.fallBackward());
    expect(position.x).toBeCloseTo(27.61);
    expect(position.y).toBeCloseTo(-10.61);
    expect(position.z).toBeCloseTo(-13);
  });

  test("handles turn left pose", () => {
    const [position] = forwardKinematics(Pose.turnLeft());
    expect(position.x).toBeCloseTo(17);
    expect(position.y).toBeCloseTo(-13.86);
    expect(position.z).toBeCloseTo(-7.26);
  });

  test("handles turn right pose", () => {
    const [position] = forwardKinematics(Pose.turnRight());
    expect(position.x).toBeCloseTo(9.61);
    expect(position.y).toBeCloseTo(-10.06);
    expect(position.z).toBeCloseTo(-13);
  });

  // test("acts as the inverse of inverseKinematics", () => {
  //   const positions = [new Vector3(14, -12, -11), new Vector3(14, -12, 11), new Vector3(-14, -12, -11), new Vector3(-14, -12, 11)];
  //   const pose = inverseKinematics(positions).unwrap();
  //   const solvedPositions = forwardKinematics(pose);

  //   expect(solvedPositions[0].x).toBeCloseTo(positions[0].x);
  //   expect(solvedPositions[0].y).toBeCloseTo(positions[0].y);
  //   expect(solvedPositions[0].z).toBeCloseTo(positions[0].z);
  //   expect(solvedPositions[1].x).toBeCloseTo(positions[1].x);
  //   expect(solvedPositions[1].y).toBeCloseTo(positions[1].y);
  //   expect(solvedPositions[1].z).toBeCloseTo(positions[1].z);
  //   expect(solvedPositions[2].x).toBeCloseTo(positions[2].x);
  //   expect(solvedPositions[2].y).toBeCloseTo(positions[2].y);
  //   expect(solvedPositions[2].z).toBeCloseTo(positions[2].z);
  //   expect(solvedPositions[3].x).toBeCloseTo(positions[3].x);
  //   expect(solvedPositions[3].y).toBeCloseTo(positions[3].y);
  //   expect(solvedPositions[3].z).toBeCloseTo(positions[3].z);
  // });
});
