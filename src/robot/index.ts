export { DEFAULT_ROBOT_CONFIG } from "./config";
export {
  computeNominalWorldFeet,
  computeStandingHeightRange,
  createNeutralBodyPose,
  getLegWorldTransform,
  solveRobotBodyPose,
  solveRobotFromMotorAngles,
  transformPointsLocalToWorld,
} from "./body-pose";
export type { StandingHeightRange } from "./body-pose";
export {
  BODY_POSE_PRESETS,
  BODY_POSE_PRESET_GROUPS,
  isBodyPoseMatchingPreset,
  resolveBodyPosePreset,
} from "./pose-presets";
export type {
  BodyPoseOffset,
  BodyPosePreset,
  BodyPosePresetGroup,
  BodyPosePresetGroupId,
  BodyPosePresetId,
} from "./pose-presets";
export {
  computeEffectiveHipGearRatio,
  computeEffectiveWormStudsPerRev,
  computeGearTrainDirection,
  computeGearTrainRatio,
  computeLinearStudsPerMotorRev,
  linearOutputToMotorDeg,
  motorDegToLinearOutput,
  motorDegToRotaryOutput,
  rotaryOutputToMotorDeg,
} from "./gear-train";
export {
  jointsToMotorAngles,
  motorAnglesToJoints,
  solveLegFk,
  solveLegIk,
} from "./leg-kinematics";
export {
  addVec3,
  clamp,
  degToRad,
  distVec3,
  eulerDegToMat3,
  mulMat3,
  mulMat3Vec3,
  radToDeg,
  scaleVec3,
  subVec3,
  transposeMat3,
  vec3,
} from "./math";
export { LEG_IDS } from "./types";
export type {
  BodyConfig,
  BodyPose,
  DriveConfig,
  EulerDeg,
  GearStage,
  LegGeometryConfig,
  LegId,
  LegIkResult,
  LegJointState,
  LegLimitReason,
  LegMotorAngles,
  LegMountConfig,
  LegSchematicPoints,
  LinearTransmission,
  RobotConfig,
  RobotPoseSolution,
  RotaryTransmission,
  SolvedLegState,
  Vec2,
  Vec3,
} from "./types";
