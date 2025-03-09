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

  static fromLimbConfigurations(limbConfigurations: LimbConfiguration[]): Configuration {
    const shoulderAngles = limbConfigurations.map((config) => config.shoulderAngle);
    const frontHipAngles = limbConfigurations.map((config) => config.leftHipAngle);
    const backHipAngles = limbConfigurations.map((config) => config.rightHipAngle);
    return new Configuration(shoulderAngles, frontHipAngles, backHipAngles);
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

  getLimbConfiguration(limbIndex: number): LimbConfiguration {
    return new LimbConfiguration(this.shoulderAngles[limbIndex], this.frontHipAngles[limbIndex], this.backHipAngles[limbIndex]);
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
