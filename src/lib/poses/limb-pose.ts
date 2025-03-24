import { lerp } from "three/src/math/MathUtils.js";
import { limbForwardKinematics } from "../kinematics/forward";
import { limbInverseKinematics } from "../kinematics/inverse";
import { assertBetween } from "../kinematics/utils";

export class LimbPose {
  constructor(
    public shoulderAngle: number,
    public leftHipAngle: number,
    public rightHipAngle: number
  ) {
    assertBetween(Math.round(shoulderAngle), -100, 100);
    assertBetween(Math.round(leftHipAngle), -100, 100);
    assertBetween(Math.round(rightHipAngle), -100, 100);
    this.shoulderAngle = shoulderAngle;
    this.leftHipAngle = leftHipAngle;
    this.rightHipAngle = rightHipAngle;
  }

  get leftKneeAngle() {
    return 0;
  }

  get rightKneeAngle() {
    return 0;
  }

  withShoulderAngle(shoulderAngle: number): LimbPose {
    return new LimbPose(shoulderAngle, this.leftHipAngle, this.rightHipAngle);
  }

  withHipAngles(leftHipAngle: number, rightHipAngle: number): LimbPose {
    return new LimbPose(this.shoulderAngle, leftHipAngle, rightHipAngle);
  }

  lerp(otherLimbPose: LimbPose, alpha: number): LimbPose {
    return new LimbPose(
      lerp(this.shoulderAngle, otherLimbPose.shoulderAngle, alpha),
      lerp(this.leftHipAngle, otherLimbPose.leftHipAngle, alpha),
      lerp(this.rightHipAngle, otherLimbPose.rightHipAngle, alpha)
    );
  }

  static zero() {
    return new LimbPose(0, 0, 0);
  }

  static center() {
    const upPosition = limbForwardKinematics(0, LimbPose.up());
    const downPosition = limbForwardKinematics(0, LimbPose.down());
    const centerPosition = upPosition.add(downPosition).multiplyScalar(0.5);
    return limbInverseKinematics(0, centerPosition);
  }

  static up() {
    return new LimbPose(0, 100, 100);
  }

  static down() {
    return new LimbPose(0, -100, -100);
  }

  static left() {
    return new LimbPose(0, 100, -100);
  }

  static right() {
    return new LimbPose(0, -100, 100);
  }

  static forward() {
    return new LimbPose(100, 100, 100);
  }

  static backward() {
    return new LimbPose(-100, 100, 100);
  }

  static fallLeft(limbIndex: number) {
    const hipAngle = [-100, 100][limbIndex % 2];
    return new LimbPose(0, hipAngle, hipAngle);
  }

  static fallRight(limbIndex: number) {
    const hipAngle = [100, -100][limbIndex % 2];
    return new LimbPose(0, hipAngle, hipAngle);
  }

  static fallForward(limbIndex: number) {
    const hipAngle = [-100, 100][Math.floor(limbIndex / 2)];
    return new LimbPose(0, hipAngle, hipAngle);
  }

  static fallBackward(limbIndex: number) {
    const hipAngle = [100, -100][Math.floor(limbIndex / 2)];
    return new LimbPose(0, hipAngle, hipAngle);
  }

  static turnLeft(limbIndex: number) {
    const shoulderAngle = [-100, 100][limbIndex % 2];
    const leftHipAngle = [100, -100][Math.floor(limbIndex / 2)];
    const rightHipAngle = [-100, 100][Math.floor(limbIndex / 2)];

    return new LimbPose(shoulderAngle, leftHipAngle, rightHipAngle);
  }

  static turnRight(limbIndex: number) {
    const shoulderAngle = [100, -100][limbIndex % 2];
    const leftHipAngle = [-100, 100][Math.floor(limbIndex / 2)];
    const rightHipAngle = [100, -100][Math.floor(limbIndex / 2)];

    return new LimbPose(shoulderAngle, leftHipAngle, rightHipAngle);
  }
}
