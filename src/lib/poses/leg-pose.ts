import { lerp } from "three/src/math/MathUtils.js";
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
}
