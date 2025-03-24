import { LimbPose } from "./limb-pose";

export class Pose {
  constructor(public limbPoses: LimbPose[]) {
    this.limbPoses = limbPoses;
  }

  get frontHipAngles(): number[] {
    return [
      this.limbPoses[0].leftHipAngle,
      this.limbPoses[0].rightHipAngle,
      this.limbPoses[1].leftHipAngle,
      this.limbPoses[1].rightHipAngle,
    ];
  }

  get backHipAngles(): number[] {
    return [
      this.limbPoses[2].leftHipAngle,
      this.limbPoses[2].rightHipAngle,
      this.limbPoses[3].leftHipAngle,
      this.limbPoses[3].rightHipAngle,
    ];
  }

  get shoulderAngles(): number[] {
    return this.limbPoses.map((limbPose) => limbPose.shoulderAngle);
  }

  withShoulderAngles(shoulderAngles: number[]): Pose {
    return new Pose(this.limbPoses.map((limbPose, index) => limbPose.withShoulderAngle(shoulderAngles[index])));
  }

  withFrontHipAngles(frontHipAngles: number[]): Pose {
    return new Pose([
      this.limbPoses[0].withHipAngles(frontHipAngles[0], frontHipAngles[1]),
      this.limbPoses[1].withHipAngles(frontHipAngles[2], frontHipAngles[3]),
      this.limbPoses[2],
      this.limbPoses[3],
    ]);
  }

  withBackHipAngles(backHipAngles: number[]): Pose {
    return new Pose([
      this.limbPoses[0],
      this.limbPoses[1],
      this.limbPoses[2].withHipAngles(backHipAngles[0], backHipAngles[1]),
      this.limbPoses[3].withHipAngles(backHipAngles[2], backHipAngles[3]),
    ]);
  }

  lerp(otherPose: Pose, alpha: number): Pose {
    return new Pose(this.limbPoses.map((limbPose, index) => limbPose.lerp(otherPose.limbPoses[index], alpha)));
  }

  static fromLimbPose(limbPose: LimbPose): Pose {
    return new Pose([limbPose, limbPose, limbPose, limbPose]);
  }

  static fromLimbPoseFn(limbPoseFn: (index: number) => LimbPose): Pose {
    return new Pose([0, 1, 2, 3].map(limbPoseFn));
  }

  static up() {
    return Pose.fromLimbPose(LimbPose.up());
  }

  static down() {
    return Pose.fromLimbPose(LimbPose.down());
  }

  static center() {
    return Pose.fromLimbPose(LimbPose.center());
  }

  static zero() {
    return Pose.fromLimbPose(LimbPose.zero());
  }

  static tiltUp() {
    return null;
  }

  static tiltDown() {
    return null;
  }

  static leanLeft() {
    return null;
  }

  static leanRight() {
    return null;
  }

  static left() {
    return Pose.fromLimbPose(LimbPose.left());
  }

  static right() {
    return Pose.fromLimbPose(LimbPose.right());
  }

  static forward() {
    return Pose.fromLimbPose(LimbPose.forward());
  }

  static backward() {
    return Pose.fromLimbPose(LimbPose.backward());
  }

  static fallLeft() {
    return Pose.fromLimbPoseFn(LimbPose.fallLeft);
  }

  static fallRight() {
    return Pose.fromLimbPoseFn(LimbPose.fallRight);
  }

  static fallForward() {
    return Pose.fromLimbPoseFn(LimbPose.fallForward);
  }

  static fallBackward() {
    return Pose.fromLimbPoseFn(LimbPose.fallBackward);
  }

  static lookLeft() {
    return null;
  }

  static lookRight() {
    return null;
  }

  static turnLeft() {
    return Pose.fromLimbPoseFn(LimbPose.turnLeft);
  }

  static turnRight() {
    return Pose.fromLimbPoseFn(LimbPose.turnRight);
  }
}
