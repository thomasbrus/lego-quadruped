import { lerp } from "three/src/math/MathUtils.js";
import { legForwardKinematics } from "../kinematics/forward2";
import { legInverseKinematics } from "../kinematics/inverse2";
import { assertBetween } from "../kinematics/utils";

export class LegPose {
  constructor(
    public hipAbductionAngle: number,
    public hipFlexionAngle: number,
    public kneeFlexionAngle: number
  ) {
    assertBetween(Math.round(hipAbductionAngle), -100, 100);
    assertBetween(Math.round(hipFlexionAngle), -100, 100);
    assertBetween(Math.round(kneeFlexionAngle), -100, 100);
    this.hipAbductionAngle = hipAbductionAngle;
    this.hipFlexionAngle = hipFlexionAngle;
    this.kneeFlexionAngle = kneeFlexionAngle;
  }

  get angles(): [number, number, number] {
    return [this.hipAbductionAngle, this.hipFlexionAngle, this.kneeFlexionAngle];
  }

  withHipAbductionAngle(angle: number): LegPose {
    return new LegPose(angle, this.hipFlexionAngle, this.kneeFlexionAngle);
  }

  lerp(otherLegPose: LegPose, alpha: number): LegPose {
    return new LegPose(
      lerp(this.hipAbductionAngle, otherLegPose.hipAbductionAngle, alpha),
      lerp(this.hipFlexionAngle, otherLegPose.hipFlexionAngle, alpha),
      lerp(this.kneeFlexionAngle, otherLegPose.kneeFlexionAngle, alpha)
    );
  }

  static zero() {
    return new LegPose(0, 0, 0);
  }

  static center() {
    const upPosition = legForwardKinematics(0, LegPose.up());
    const downPosition = legForwardKinematics(0, LegPose.down());
    const centerPosition = upPosition.add(downPosition).multiplyScalar(0.5);
    return legInverseKinematics(0, centerPosition);
  }

  static up() {
    return new LegPose(0, 100, 0);
  }

  static down() {
    return new LegPose(0, 0, 100);
  }

  static left() {
    return new LegPose(100, 100, 0);
  }

  static right() {
    return new LegPose(-100, 100, 0);
  }

  static forward(index: number): LegPose {
    return index < 2 ? new LegPose(0, 100, 50) : LegPose.backward(index % 2);
  }

  static backward(index: number): LegPose {
    return index < 2 ? new LegPose(0, 0, 50) : LegPose.forward(index % 2);
  }

  static fallLeft(index: number) {
    const hipAbductionAngle = [-100, 100][index % 2];
    return new LegPose(0, hipAbductionAngle, hipAbductionAngle);
  }

  static fallRight(index: number) {
    const hipAbductionAngle = [100, -100][index % 2];
    return new LegPose(0, hipAbductionAngle, hipAbductionAngle);
  }

  static fallForward(index: number) {
    const hipAbductionAngle = [-100, 100][Math.floor(index / 2)];
    return new LegPose(0, hipAbductionAngle, hipAbductionAngle);
  }

  static fallBackward(index: number) {
    const hipAbductionAngle = [100, -100][Math.floor(index / 2)];
    return new LegPose(0, hipAbductionAngle, hipAbductionAngle);
  }

  static turnLeft(index: number) {
    const hipAbductionAngle = [-100, 100][index % 2];
    const hipFlexionAngle = [100, -100][Math.floor(index / 2)];
    const kneeFlexionAngle = [-100, 100][Math.floor(index / 2)];

    return new LegPose(hipAbductionAngle, hipFlexionAngle, kneeFlexionAngle);
  }

  static turnRight(index: number) {
    const hipAbductionAngle = [100, -100][index % 2];
    const hipFlexionAngle = [-100, 100][Math.floor(index / 2)];
    const kneeFlexionAngle = [100, -100][Math.floor(index / 2)];

    return new LegPose(hipAbductionAngle, hipFlexionAngle, kneeFlexionAngle);
  }
}
