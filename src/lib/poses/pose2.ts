import { LegPose } from "./leg-pose";

export class Pose {
  constructor(public legPoses: LegPose[]) {
    this.legPoses = legPoses;
  }

  get frontLegAngles(): number[] {
    return this.legPoses[0].angles.concat(this.legPoses[1].angles);
  }

  get backLegAngles(): number[] {
    return this.legPoses[2].angles.concat(this.legPoses[3].angles);
  }

  map(fn: (legPose: LegPose, index: number) => LegPose): Pose {
    return new Pose(this.legPoses.map(fn));
  }

  withFrontLegAngles(frontLegAngles: number[]): Pose {
    return new Pose([
      new LegPose(frontLegAngles[0], frontLegAngles[1], frontLegAngles[2]),
      new LegPose(frontLegAngles[3], frontLegAngles[4], frontLegAngles[5]),
      this.legPoses[2],
      this.legPoses[3],
    ]);
  }

  withBackLegAngles(backLegAngles: number[]): Pose {
    return new Pose([
      this.legPoses[0],
      this.legPoses[1],
      new LegPose(backLegAngles[0], backLegAngles[1], backLegAngles[2]),
      new LegPose(backLegAngles[3], backLegAngles[4], backLegAngles[5]),
    ]);
  }

  lerp(otherPose: Pose, alpha: number): Pose {
    return new Pose(this.legPoses.map((legPose, index) => legPose.lerp(otherPose.legPoses[index], alpha)));
  }

  static fromLegPose(legPose: LegPose | ((index: number) => LegPose)): Pose {
    if (legPose instanceof LegPose) {
      return new Pose([legPose, legPose, legPose, legPose]);
    } else if (typeof legPose === "function") {
      return new Pose([0, 1, 2, 3].map(legPose));
    } else {
      throw new Error("Invalid legPose argument");
    }
  }
}
