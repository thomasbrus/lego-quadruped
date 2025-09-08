import { lerp } from "three/src/math/MathUtils.js";
import { legForwardKinematics } from "../kinematics/forward2";
import { legInverseKinematics } from "../kinematics/inverse2";
import { assertBetween } from "../kinematics/utils";
import { hipFlexionFrames, kneeFlexionFrames } from "../kinematics/config2";
import { hipAbductionAngleFromPercentage } from "../kinematics/utils2";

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
    const height = Math.hypot(hipFlexionFrames[0].offset.length(), kneeFlexionFrames[0].offset.length());
    const position = legForwardKinematics(0, LegPose.up()).clone().setY(-height);
    return legInverseKinematics(0, position);
  }

  static left() {
    const centerPose = LegPose.center();
    const centerPosition = legForwardKinematics(0, centerPose);
    const adjustedY = centerPosition.y / Math.cos(hipAbductionAngleFromPercentage(100));
    const adjustedPosition = centerPosition.clone().setY(adjustedY);
    return legInverseKinematics(0, adjustedPosition).withHipAbductionAngle(100);
  }

  static right() {
    return LegPose.left().withHipAbductionAngle(-100);
  }

  static forward(index: number): LegPose {
    const centerPose = LegPose.center();
    const centerPosition = legForwardKinematics(0, centerPose);

    const hipFlexionLength = hipFlexionFrames[index].offset.length();
    const kneeFlexionLength = kneeFlexionFrames[index].offset.length();
    const height = centerPosition.y + hipFlexionLength;

    const xOffset = Math.sqrt(kneeFlexionLength * kneeFlexionLength - height * height);

    const forwardPosition = centerPosition.clone().setX(centerPosition.x - xOffset);
    const backwardPosition = centerPosition.clone().setX(centerPosition.x + xOffset);

    return legInverseKinematics(0, index < 2 ? forwardPosition : backwardPosition);
  }

  static backward(index: number): LegPose {
    if (index === 0) {
      return LegPose.forward(2);
    } else if (index === 1) {
      return LegPose.forward(3);
    } else if (index === 2) {
      return LegPose.forward(0);
    } else {
      return LegPose.forward(1);
    }
  }

  static fallLeft() {
    return new LegPose(100, 100, 0);
  }

  static fallRight() {
    return new LegPose(-100, 100, 0);
  }

  static fallForward(index: number): LegPose {
    return index < 2 ? new LegPose(0, 100, 75) : LegPose.fallBackward(index % 2);
  }

  static fallBackward(index: number): LegPose {
    return index < 2 ? new LegPose(0, 0, 0) : LegPose.fallForward(index % 2);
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
