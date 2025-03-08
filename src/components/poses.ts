export class Pose {
  constructor(
    public shoulderAngles: Angles,
    public frontHipAngles: Angles,
    public backHipAngles: Angles
  ) {
    this.shoulderAngles = shoulderAngles;
    this.frontHipAngles = frontHipAngles;
    this.backHipAngles = backHipAngles;
  }

  withShoulderAngles(angles: Angles): Pose {
    return new Pose(angles, this.frontHipAngles, this.backHipAngles);
  }

  withFrontHipAngles(angles: Angles): Pose {
    return new Pose(this.shoulderAngles, angles, this.backHipAngles);
  }

  withBackHipAngles(angles: Angles): Pose {
    return new Pose(this.shoulderAngles, this.frontHipAngles, angles);
  }

  getLimbAngles(limbIndex: number): LimbAngles {
    return {
      shoulderAngle: this.shoulderAngles[limbIndex],
      leftHipAngle: this.frontHipAngles[limbIndex],
      rightHipAngle: this.backHipAngles[limbIndex],
    };
  }

  static zero() {
    return new Pose([0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]);
  }

  static up() {
    return new Pose([0, 0, 0, 0], [100, 100, 100, 100], [100, 100, 100, 100]);
  }

  static down() {
    return new Pose([0, 0, 0, 0], [-100, -100, -100, -100], [-100, -100, -100, -100]);
  }

  static tiltUp() {
    return new Pose([100, 100, 100, 100], [100, 100, 100, 100], [-100, -100, -100, -100]);
  }

  static tiltDown() {
    return new Pose([-100, -100, -100, -100], [-100, -100, -100, -100], [100, 100, 100, 100]);
  }

  static left() {
    return new Pose([0, 0, 0, 0], [100, -100, 100, -100], [100, -100, 100, -100]);
  }

  static right() {
    return new Pose([0, 0, 0, 0], [-100, 100, -100, 100], [-100, 100, -100, 100]);
  }

  static forward() {
    return new Pose([100, 100, 100, 100], [100, 100, 100, 100], [100, 100, 100, 100]);
  }

  static backward() {
    return new Pose([-100, -100, -100, -100], [100, 100, 100, 100], [100, 100, 100, 100]);
  }
}

export type Angles = number[];

export interface LimbAngles {
  shoulderAngle: number;
  leftHipAngle: number;
  rightHipAngle: number;
}
