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

  withShoulderAngle(hipAbductionAngle: number): LegPose {
    return new LegPose(hipAbductionAngle, this.hipFlexionAngle, this.kneeFlexionAngle);
  }

  withHipAngles(hipFlexionAngle: number, kneeFlexionAngle: number): LegPose {
    return new LegPose(this.hipAbductionAngle, hipFlexionAngle, kneeFlexionAngle);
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

  static center(index: number) {
    const upPosition = legForwardKinematics(0, LegPose.up(index));
    const downPosition = legForwardKinematics(0, LegPose.down(index));
    const centerPosition = upPosition.add(downPosition).multiplyScalar(0.5);
    return legInverseKinematics(0, centerPosition);
  }

  static up(index: number) {
    return [new LegPose(0, 100, 0), new LegPose(0, -100, 0), new LegPose(0, -100, 0), new LegPose(0, 100, 0)][index];
  }

  static down(index: number) {
    return [new LegPose(0, 0, 100), new LegPose(0, 0, -100), new LegPose(0, 0, -100), new LegPose(0, 0, 100)][index];
  }

  static left() {
    return new LegPose(100, 0, 100);
  }

  static right() {
    return new LegPose(-100, 0, 100);
  }

  static forward() {
    return new LegPose(0, 0, 50);
  }

  static backward() {
    return new LegPose(0, -50, 50);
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
