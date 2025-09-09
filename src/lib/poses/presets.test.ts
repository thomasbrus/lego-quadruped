import { expect, test, describe } from "vitest";
import {
  backwardPose,
  centerPose,
  downPose,
  fallBackwardPose,
  fallForwardPose,
  fallLeftPose,
  fallRightPose,
  forwardPose,
  leftPose,
  lookLeftPose,
  lookRightPose,
  rightPose,
  turnLeftPose,
  turnRightPose,
  upPose,
  zeroPose,
} from "./presets";
import { forwardKinematics } from "../kinematics/forward2";
import { inverseKinematics } from "../kinematics/inverse2";

describe("presets", () => {
  test("calculates zero pose", () => {
    const [position1, position2, position3, position4] = forwardKinematics(zeroPose());

    expect(position1.x).toBeCloseTo(27.61);
    expect(position1.y).toBeCloseTo(-10.61);
    expect(position1.z).toBeCloseTo(-13);

    expect(position3.x).toBeCloseTo(-27.61);
    expect(position3.y).toBeCloseTo(-10.61);
    expect(position3.z).toBeCloseTo(-13);

    const [legPose] = inverseKinematics([position1, position2, position3, position4]).unwrap().legPoses;
    expect(legPose.hipAbductionAngle).toBeCloseTo(0);
    expect(legPose.hipFlexionAngle).toBeCloseTo(0);
    expect(legPose.kneeFlexionAngle).toBeCloseTo(0);
  });

  test("calculates center pose", () => {
    const positions = forwardKinematics(centerPose());

    expect(positions[0].x).toBeCloseTo(17);
    expect(positions[0].y).toBeCloseTo(-12.82);
    expect(positions[0].z).toBeCloseTo(-13);

    expect(positions[2].x).toBeCloseTo(-17);
    expect(positions[2].y).toBeCloseTo(-12.82);
    expect(positions[2].z).toBeCloseTo(-13);

    const [legPose] = inverseKinematics(positions).unwrap().legPoses;
    expect(legPose.hipAbductionAngle).toBeCloseTo(0);
    expect(legPose.hipFlexionAngle).toBeCloseTo(25.07);
    expect(legPose.kneeFlexionAngle).toBeCloseTo(69.76);
  });

  test("calculates up pose", () => {
    const positions = forwardKinematics(upPose());

    expect(positions[0].x).toBeCloseTo(17);
    expect(positions[0].y).toBeCloseTo(-15);
    expect(positions[0].z).toBeCloseTo(-13);

    const [legPose] = inverseKinematics(positions).unwrap().legPoses;
    expect(legPose.hipAbductionAngle).toBeCloseTo(0);
    expect(legPose.hipFlexionAngle).toBeCloseTo(100);
    expect(legPose.kneeFlexionAngle).toBeCloseTo(0);
  });

  test("calculates down pose", () => {
    const positions = forwardKinematics(downPose());
    expect(positions[0].x).toBeCloseTo(17);
    expect(positions[0].y).toBeCloseTo(-10.63);
    expect(positions[0].z).toBeCloseTo(-13);

    const [legPose] = inverseKinematics(positions).unwrap().legPoses;
    expect(legPose.hipAbductionAngle).toBeCloseTo(0);
    expect(legPose.hipFlexionAngle).toBeCloseTo(-8.48);
    expect(legPose.kneeFlexionAngle).toBeCloseTo(100);
  });

  test("calculates left pose", () => {
    const positions = forwardKinematics(leftPose());
    expect(positions[0].x).toBeCloseTo(17);
    expect(positions[0].y).toBeCloseTo(-12.82);
    expect(positions[0].z).toBeCloseTo(-7.69);

    const [legPose] = inverseKinematics(positions).unwrap().legPoses;
    expect(legPose.hipAbductionAngle).toBeCloseTo(100);
    expect(legPose.hipFlexionAngle).toBeCloseTo(46.66);
    expect(legPose.kneeFlexionAngle).toBeCloseTo(53.24);
  });

  test("calculates right pose", () => {
    const positions = forwardKinematics(rightPose());
    expect(positions[0].x).toBeCloseTo(17);
    expect(positions[0].y).toBeCloseTo(-12.82);
    expect(positions[0].z).toBeCloseTo(-18.31);

    const [legPose] = inverseKinematics(positions).unwrap().legPoses;
    expect(legPose.hipAbductionAngle).toBeCloseTo(-100);
    expect(legPose.hipFlexionAngle).toBeCloseTo(46.66);
    expect(legPose.kneeFlexionAngle).toBeCloseTo(53.24);
  });

  test("calculates forward pose", () => {
    const positions = forwardKinematics(forwardPose());
    expect(positions[0].x).toBeCloseTo(11.51);
    expect(positions[0].y).toBeCloseTo(-12.82);
    expect(positions[0].z).toBeCloseTo(-13);

    const [legPose] = inverseKinematics(positions).unwrap().legPoses;
    expect(legPose.hipAbductionAngle).toBeCloseTo(0);
    expect(legPose.hipFlexionAngle).toBeCloseTo(100);
    expect(legPose.kneeFlexionAngle).toBeCloseTo(48.19);
  });

  test("calculates backward pose", () => {
    const positions = forwardKinematics(backwardPose());
    expect(positions[0].x).toBeCloseTo(22.49);
    expect(positions[0].y).toBeCloseTo(-12.82);
    expect(positions[0].z).toBeCloseTo(-13);

    const [legPose] = inverseKinematics(positions).unwrap().legPoses;
    expect(legPose.hipAbductionAngle).toBeCloseTo(0);
    expect(legPose.hipFlexionAngle).toBeCloseTo(-3.14);
    expect(legPose.kneeFlexionAngle).toBeCloseTo(48.19);
  });

  test("calculates fall left pose", () => {
    const positions = forwardKinematics(fallLeftPose());
    expect(positions[0].x).toBeCloseTo(17);
    expect(positions[0].y).toBeCloseTo(-13.86);
    expect(positions[0].z).toBeCloseTo(-7.26);
  });

  test("calculates fall right pose", () => {
    const positions = forwardKinematics(fallRightPose());
    expect(positions[0].x).toBeCloseTo(17);
    expect(positions[0].y).toBeCloseTo(-13.86);
    expect(positions[0].z).toBeCloseTo(-18.74);

    const [legPose] = inverseKinematics(positions).unwrap().legPoses;
    expect(legPose.hipAbductionAngle).toBeCloseTo(-100);
    expect(legPose.hipFlexionAngle).toBeCloseTo(100);
    expect(legPose.kneeFlexionAngle).toBeCloseTo(0);
  });

  test("calculates fall forward pose", () => {
    const positions = forwardKinematics(fallForwardPose());
    expect(positions[0].x).toBeCloseTo(9.61);
    expect(positions[0].y).toBeCloseTo(-10.06);
    expect(positions[0].z).toBeCloseTo(-13);

    const [legPose] = inverseKinematics(positions).unwrap().legPoses;
    expect(legPose.hipAbductionAngle).toBeCloseTo(0);
    expect(legPose.hipFlexionAngle).toBeCloseTo(100);
    expect(legPose.kneeFlexionAngle).toBeCloseTo(75);
  });

  test("calculates fall backward pose", () => {
    const positions = forwardKinematics(fallBackwardPose());
    expect(positions[0].x).toBeCloseTo(27.61);
    expect(positions[0].y).toBeCloseTo(-10.61);
    expect(positions[0].z).toBeCloseTo(-13);

    const [legPose] = inverseKinematics(positions).unwrap().legPoses;
    expect(legPose.hipAbductionAngle).toBeCloseTo(0);
    expect(legPose.hipFlexionAngle).toBeCloseTo(0);
    expect(legPose.kneeFlexionAngle).toBeCloseTo(0);
  });

  test("calculates turn left pose", () => {
    const positions = forwardKinematics(turnLeftPose());
    expect(positions[0].x).toBeCloseTo(17);
    expect(positions[0].y).toBeCloseTo(-13.86);
    expect(positions[0].z).toBeCloseTo(-7.26);

    const [legPose] = inverseKinematics(positions).unwrap().legPoses;
    expect(legPose.hipAbductionAngle).toBeCloseTo(100);
    expect(legPose.hipFlexionAngle).toBeCloseTo(100);
    expect(legPose.kneeFlexionAngle).toBeCloseTo(0);
  });

  test("calculates turn right pose", () => {
    const positions = forwardKinematics(turnRightPose());
    expect(positions[0].x).toBeCloseTo(9.61);
    expect(positions[0].y).toBeCloseTo(-10.06);
    expect(positions[0].z).toBeCloseTo(-13);

    const [legPose] = inverseKinematics(positions).unwrap().legPoses;
    expect(legPose.hipAbductionAngle).toBeCloseTo(0);
    expect(legPose.hipFlexionAngle).toBeCloseTo(100);
    expect(legPose.kneeFlexionAngle).toBeCloseTo(75);
  });

  test("calculates look left pose", () => {
    const positions = forwardKinematics(lookLeftPose());
    expect(positions[0].x).toBeCloseTo(19.67);
    expect(positions[0].y).toBeCloseTo(-12.8);
    expect(positions[0].z).toBeCloseTo(-8.1);

    const [legPose] = inverseKinematics(positions).unwrap().legPoses;
    expect(legPose.hipAbductionAngle).toBeCloseTo(93.07);
    expect(legPose.hipFlexionAngle).toBeCloseTo(24.3);
    expect(legPose.kneeFlexionAngle).toBeCloseTo(49.11);
  });

  test("calculates look right pose", () => {
    const positions = forwardKinematics(lookRightPose());
    expect(positions[0].x).toBeCloseTo(12.7);
    expect(positions[0].y).toBeCloseTo(-12.59);
    expect(positions[0].z).toBeCloseTo(-16.93);

    const [legPose] = inverseKinematics(positions).unwrap().legPoses;
    expect(legPose.hipAbductionAngle).toBeCloseTo(-76.99);
    expect(legPose.hipFlexionAngle).toBeCloseTo(86.87);
    expect(legPose.kneeFlexionAngle).toBeCloseTo(52.93);
  });
});
