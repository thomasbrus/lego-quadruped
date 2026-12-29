export {
  computeNominalWorldFeet,
  computeStandingHeightRange,
  createNeutralBodyPose,
  getLegWorldTransform,
  solveRobotBodyPose,
  solveRobotFromMotorAngles,
  transformPointsLocalToWorld,
} from "./body-pose";
export type {
  SolveFromMotorAnglesOptions,
  StandingHeightRange,
} from "./body-pose";
export {
  CRAWL_LEG_SEQUENCE,
  DEFAULT_IMU_LEVELING_CONFIG,
  TROT_DIAGONAL_PAIRS,
  ZERO_GAIT_COMMAND,
  computeImuLevelingOrientation,
  computeNextFootholdWorld,
  computeTrotPairFootholds,
  computeWalkEnvelope,
  computeWeightShiftPose,
  computeWorldFeetForBodyPose,
  estimateStanceCenterPose,
  isGaitCommandZero,
  planTrotLiftStep,
  selectCrawlLegSequence,
  selectInitialCrawlLegIndex,
  selectInitialTrotPairIndex,
} from "./gait";
export type {
  DiagonalPair,
  GaitCommand,
  GaitType,
  ImuLevelingConfig,
  PlannedTrotLiftStep,
  TrotPairFootholdPlan,
  WalkEnvelope,
} from "./gait";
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
  EMPTY_DISPLAY_PIXELS,
  MATRIX_EXPRESSIONS,
  SOUND_CUE_SPECS,
  flattenDisplayMatrix,
  getMatrixExpressionPixels,
  getSoundCueTones,
  getSoundTonesDurationMs,
  orientDisplayMatrixForHubYaw,
} from "./hub-effects";
export type { Matrix5x5, SoundCueSpec } from "./hub-effects";
export {
  SEQUENCES,
  SEQUENCE_GROUPS,
  getSequenceDefinition,
  resolveSequenceSteps,
} from "./sequences";
export type {
  HubLightColor,
  MatrixExpression,
  ResolvedSequenceStep,
  SequenceBodyPoseStep,
  SequenceDefinition,
  SequenceGroup,
  SequenceGroupId,
  SequenceHubEffects,
  SequenceId,
  SequencePawLiftStep,
  SequenceStepSpec,
  SoundCue,
} from "./sequences";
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
  ALL_GROUNDED_FEET,
  cloneWorldFeet,
  createGroundedFeetExcept,
  extractMotorsByLeg,
} from "./leg-helpers";
export {
  clampSliders,
  computeHipSliderCouplingDeg,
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
export {
  DEFAULT_GROUND_CONTACT_THRESHOLD_STUDS,
  analyzeRobotStability,
  computeConvexHull2D,
  computeRobotComWorld,
  computeSupportPolygonMargin,
  computeTriangleIncenter,
  detectGroundedFeet,
  projectComToGround,
} from "./stability";
export type {
  StabilityAnalysis,
  StabilityAnalysisOptions,
  StabilityStatus,
} from "./stability";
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
  LegPoints,
  LinearTransmission,
  RobotConfig,
  RobotMassModel,
  RobotPoseSolution,
  RotaryTransmission,
  SolvedLegState,
  Vec2,
  Vec2XY,
  Vec3,
} from "./types";
