import { Euler, Vector3 } from "three";
import { bodySupportPose, getEndEffectorPosition, solveLimbConfiguration } from "./kinematics";

export type Angles = number[];

export class Configuration {
  constructor(
    public shoulderAngles: Angles,
    public frontHipAngles: Angles,
    public backHipAngles: Angles
  ) {
    this.shoulderAngles = shoulderAngles;
    this.frontHipAngles = frontHipAngles;
    this.backHipAngles = backHipAngles;
  }

  withShoulderAngles(angles: Angles): Configuration {
    return new Configuration(angles, this.frontHipAngles, this.backHipAngles);
  }

  withFrontHipAngles(angles: Angles): Configuration {
    return new Configuration(this.shoulderAngles, angles, this.backHipAngles);
  }

  withBackHipAngles(angles: Angles): Configuration {
    return new Configuration(this.shoulderAngles, this.frontHipAngles, angles);
  }

  getHipAngles(limbIndex: number): [number, number] {
    const arr: [number, number][] = [
      [this.frontHipAngles[0], this.frontHipAngles[1]],
      [this.frontHipAngles[2], this.frontHipAngles[3]],
      [this.backHipAngles[0], this.backHipAngles[1]],
      [this.backHipAngles[2], this.backHipAngles[3]],
    ];
    return arr[limbIndex];
  }

  getLimbConfiguration(limbIndex: number): LimbConfiguration {
    return new LimbConfiguration(this.shoulderAngles[limbIndex], ...this.getHipAngles(limbIndex));
  }

  static fromLimbConfigurations(limbConfigurations: LimbConfiguration[]): Configuration {
    const shoulderAngles = limbConfigurations.map((config) => config.shoulderAngle);
    const frontHipAngles = limbConfigurations.map((config) => config.leftHipAngle);
    const backHipAngles = limbConfigurations.map((config) => config.rightHipAngle);
    return new Configuration(shoulderAngles, frontHipAngles, backHipAngles);
  }

  static zero() {
    return new Configuration([0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]);
  }

  static center() {
    // ...
  }

  static up() {
    return new Configuration([0, 0, 0, 0], [100, 100, 100, 100], [100, 100, 100, 100]);
  }

  static down() {
    return new Configuration([0, 0, 0, 0], [-100, -100, -100, -100], [-100, -100, -100, -100]);
  }

  static tiltUp() {
    return new Configuration([100, 100, 100, 100], [100, 100, 100, 100], [-100, -100, -100, -100]);
  }

  static tiltDown() {
    return new Configuration([-100, -100, -100, -100], [-100, -100, -100, -100], [100, 100, 100, 100]);
  }

  static leanLeft() {
    const fallLeft = Configuration.fallLeft();
    const pose = bodySupportPose(fallLeft);
    const angle = new Euler().setFromRotationMatrix(pose).x;

    const endEffector1 = getEndEffectorPosition(0, fallLeft.getLimbConfiguration(0));
    const endEffector2 = getEndEffectorPosition(1, fallLeft.getLimbConfiguration(1));
    const endEffector3 = getEndEffectorPosition(2, fallLeft.getLimbConfiguration(2));
    const endEffector4 = getEndEffectorPosition(3, fallLeft.getLimbConfiguration(3));

    const delta = endEffector1.y * Math.sin(angle);
    const newEndEffector1 = endEffector1.clone().add(new Vector3(0, delta, delta));
    const newEndEffector2 = endEffector2.clone().add(new Vector3(0, -delta, delta));
    const newEndEffector3 = endEffector3.clone().add(new Vector3(0, delta, delta));
    const newEndEffector4 = endEffector4.clone().add(new Vector3(0, -delta, delta));

    console.log("endEffector1", endEffector1, "newEndEffector1", newEndEffector1);
    console.log("endEffector2", endEffector2, "newEndEffector2", newEndEffector2);
    console.log("endEffector3", endEffector3, "newEndEffector3", newEndEffector3);
    console.log("endEffector4", endEffector4, "newEndEffector4", newEndEffector4);

    // TODO: Fix bugs in inverse kinematics
    const lc1 = solveLimbConfiguration(0, newEndEffector1);
    const lc2 = solveLimbConfiguration(1, newEndEffector2);
    const lc3 = solveLimbConfiguration(2, newEndEffector3);
    const lc4 = solveLimbConfiguration(3, newEndEffector4);

    console.log("lc1", lc1);
    console.log("lc2", lc2);
    console.log("lc3", lc3);
    console.log("lc4", lc4);

    return Configuration.zero();
  }

  static leanRight() {
    return Configuration.zero();
  }

  static turnLeft() {
    return Configuration.zero();
  }

  static turnRight() {
    return Configuration.zero();
  }

  static left() {
    return new Configuration([0, 0, 0, 0], [100, -100, 100, -100], [100, -100, 100, -100]);
  }

  static right() {
    return new Configuration([0, 0, 0, 0], [-100, 100, -100, 100], [-100, 100, -100, 100]);
  }

  static forward() {
    return new Configuration([100, 100, 100, 100], [100, 100, 100, 100], [100, 100, 100, 100]);
  }

  static backward() {
    return new Configuration([-100, -100, -100, -100], [100, 100, 100, 100], [100, 100, 100, 100]);
  }

  static fallLeft() {
    return new Configuration([0, 0, 0, 0], [-100, -100, 100, 100], [-100, -100, 100, 100]);
  }

  static fallRight() {
    return new Configuration([0, 0, 0, 0], [100, 100, -100, -100], [100, 100, -100, -100]);
  }

  static fallForward() {
    return new Configuration([0, 0, 0, 0], [-100, -100, -100, -100], [100, 100, 100, 100]);
  }

  static fallBackward() {
    return new Configuration([0, 0, 0, 0], [100, 100, 100, 100], [-100, -100, -100, -100]);
  }
}

export class LimbConfiguration {
  constructor(
    public shoulderAngle: number,
    public leftHipAngle: number,
    public rightHipAngle: number
  ) {
    this.shoulderAngle = shoulderAngle;
    this.leftHipAngle = leftHipAngle;
    this.rightHipAngle = rightHipAngle;
  }
}
