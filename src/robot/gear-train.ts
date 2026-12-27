import type {
  DriveConfig,
  GearStage,
  LinearTransmission,
  RotaryTransmission,
} from "./types";

/**
 * Computes the total gear reduction ratio (motor revolutions per output revolution)
 * for an ordered list of meshed gear stages.
 *
 * Each stage is an ordered list of meshed tooth counts from input to output
 * (e.g. `[12, 60]` for 12T driving 60T = 5:1, or `[12, 20, 60]` with a 20T idler = 5:1).
 */
export function computeGearTrainRatio(stages: readonly GearStage[]): number {
  let ratio = 1;
  for (const stage of stages) {
    const first = stage[0];
    const last = stage[stage.length - 1];
    if (stage.length < 2 || !first || !last) {
      throw new Error(
        `Each gear stage must list at least two positive tooth counts (got [${stage.join(", ")}])`
      );
    }
    ratio *= last / first;
  }
  return ratio;
}

/**
 * Computes the net rotational sign (+1 or -1) induced by external gear meshes
 * across all stages (each external mesh reverses rotation direction).
 */
export function computeGearTrainDirection(
  stages: readonly GearStage[]
): 1 | -1 {
  let meshCount = 0;
  for (const stage of stages) {
    if (stage.length >= 2) {
      meshCount += stage.length - 1;
    }
  }
  return meshCount % 2 === 0 ? 1 : -1;
}

export function rotaryOutputToMotorDeg(
  outputDeg: number,
  transmission: RotaryTransmission
): number {
  return outputDeg * computeGearTrainRatio(transmission.gears);
}

export function motorDegToRotaryOutput(
  motorDeg: number,
  transmission: RotaryTransmission
): number {
  return motorDeg / computeGearTrainRatio(transmission.gears);
}

export function computeLinearStudsPerMotorRev(
  transmission: LinearTransmission
): number {
  return (
    transmission.leadStudsPerRev / computeGearTrainRatio(transmission.gears)
  );
}

export function linearOutputToMotorDeg(
  outputStuds: number,
  transmission: LinearTransmission
): number {
  return (outputStuds / computeLinearStudsPerMotorRev(transmission)) * 360;
}

export function motorDegToLinearOutput(
  motorDeg: number,
  transmission: LinearTransmission
): number {
  return (motorDeg / 360) * computeLinearStudsPerMotorRev(transmission);
}

export function computeEffectiveHipGearRatio(drive: DriveConfig): number {
  return computeGearTrainRatio(drive.hip.gears);
}

export function computeEffectiveWormStudsPerRev(drive: DriveConfig): number {
  return computeLinearStudsPerMotorRev(drive.wormSlider);
}
