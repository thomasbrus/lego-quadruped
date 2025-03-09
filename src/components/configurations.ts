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

  static fromLimbConfiguration(limbConfiguration: LimbConfiguration): Configuration {
    return Configuration.fromLimbConfigurations([limbConfiguration, limbConfiguration, limbConfiguration, limbConfiguration]);
  }

  static fromLimbConfigurations(limbConfigurations: LimbConfiguration[]): Configuration {
    const shoulderAngles = limbConfigurations.map((config) => config.shoulderAngle);
    const frontHipAngles = limbConfigurations.slice(0, 2).flatMap((config) => [config.leftHipAngle, config.rightHipAngle]);
    const backHipAngles = limbConfigurations.slice(2, 4).flatMap((config) => [config.leftHipAngle, config.rightHipAngle]);

    return new Configuration(shoulderAngles, frontHipAngles, backHipAngles);
  }

  static zero() {
    return new Configuration([0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]);
  }

  static center() {
    // ...
  }

  static up() {
    return Configuration.fromLimbConfiguration(LimbConfiguration.up());
  }

  static down() {
    return Configuration.fromLimbConfiguration(LimbConfiguration.down());
  }

  static tiltUp() {
    return Configuration.zero();
  }

  static tiltDown() {
    return Configuration.zero();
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
    return Configuration.fromLimbConfiguration(LimbConfiguration.left());
  }

  static right() {
    return Configuration.fromLimbConfiguration(LimbConfiguration.right());
  }

  static forward() {
    return Configuration.fromLimbConfiguration(LimbConfiguration.forward());
  }

  static backward() {
    return Configuration.fromLimbConfiguration(LimbConfiguration.backward());
  }

  static fallLeft() {
    return Configuration.fromLimbConfigurations([
      LimbConfiguration.fallLeft(0),
      LimbConfiguration.fallLeft(1),
      LimbConfiguration.fallLeft(2),
      LimbConfiguration.fallLeft(3),
    ]);
  }

  static fallRight() {
    return Configuration.fromLimbConfigurations([
      LimbConfiguration.fallRight(0),
      LimbConfiguration.fallRight(1),
      LimbConfiguration.fallRight(2),
      LimbConfiguration.fallRight(3),
    ]);
  }

  static fallForward() {
    return Configuration.fromLimbConfigurations([
      LimbConfiguration.fallForward(0),
      LimbConfiguration.fallForward(1),
      LimbConfiguration.fallForward(2),
      LimbConfiguration.fallForward(3),
    ]);
  }

  static fallBackward() {
    return Configuration.fromLimbConfigurations([
      LimbConfiguration.fallBackward(0),
      LimbConfiguration.fallBackward(1),
      LimbConfiguration.fallBackward(2),
      LimbConfiguration.fallBackward(3),
    ]);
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

  flipX(): LimbConfiguration {
    return new LimbConfiguration(this.shoulderAngle, this.rightHipAngle, this.leftHipAngle);
  }

  flipZ(): LimbConfiguration {
    return new LimbConfiguration(-this.shoulderAngle, this.leftHipAngle, this.rightHipAngle);
  }

  static zero() {
    return new LimbConfiguration(0, 0, 0);
  }

  static center() {
    // ...
  }

  static up() {
    return new LimbConfiguration(0, 100, 100);
  }

  static down() {
    return new LimbConfiguration(0, -100, -100);
  }

  static left() {
    return new LimbConfiguration(0, 100, -100);
  }

  static right() {
    return new LimbConfiguration(0, -100, 100);
  }

  static forward() {
    return new LimbConfiguration(100, 100, 100);
  }

  static backward() {
    return new LimbConfiguration(-100, 100, 100);
  }

  static fallLeft(limbIndex: number) {
    const hipAngle = [-100, 100][limbIndex % 2];
    return new LimbConfiguration(0, hipAngle, hipAngle);
  }

  static fallRight(limbIndex: number) {
    const hipAngle = [100, -100][limbIndex % 2];
    return new LimbConfiguration(0, hipAngle, hipAngle);
  }

  static fallForward(limbIndex: number) {
    const hipAngle = [-100, 100][Math.floor(limbIndex / 2)];
    return new LimbConfiguration(0, hipAngle, hipAngle);
  }

  static fallBackward(limbIndex: number) {
    const hipAngle = [100, -100][Math.floor(limbIndex / 2)];
    return new LimbConfiguration(0, hipAngle, hipAngle);
  }
}
