export {
  MAX_IMU_TARE_RAW_TILT_DEG,
  checkMotorDeviceMatch,
  clampMotorsToSoftLimits,
  getActuatorCalibrationSpec,
  getSimulatedDeviceIdForRole,
  getSimulatedMechanicalLimits,
  toSimulatedMechanicalLimits,
  type ActuatorCalibrationSpec,
  type ImuTareOffset,
  type ImuZeroResult,
  type MotorDeviceMatch,
  type SliderHomingStatus,
} from "./calibration";
export {
  DualHubController,
  resolveDisplayMotorsByLeg,
  type DualHubSnapshot,
  type HubTransportMode,
  type ManagedHubSnapshot,
  type PortTelemetryState,
} from "./dual-hub-controller";
export {
  GaitController,
  getAverageHubImu,
  type GaitFaultReason,
  type GaitPhase,
  type GaitSnapshot,
  type RecoverStanceOptions,
} from "./gait-controller";
export {
  SequenceController,
  type SequenceFaultReason,
  type SequenceSnapshot,
} from "./sequence-controller";
export {
  ACTUATOR_ROLES,
  DEFAULT_ACTUATOR_MAPPINGS,
  HUB_IDS,
  cloneMotorsByLeg,
  getActuatorAngle,
  getActuatorMotorSize,
  getHubMappings,
  isSameHardwareHighlight,
  setActuatorAngle,
  type ActuatorMapping,
  type ActuatorRole,
  type HardwareHighlight,
  type HardwareHighlightGroup,
  type HubId,
  type MotorSize,
} from "./mapping";
export {
  DEFAULT_ANGLE_TOLERANCE_DEG,
  DEFAULT_MAX_DIRECT_FOOT_LIFT_STUDS,
  DEFAULT_MAX_DIRECT_FOOT_SLIP_STUDS,
  DEFAULT_MAX_MOTOR_SPEED_DEG_PER_SEC,
  DEFAULT_MIN_MOTOR_SPEED_DEG_PER_SEC,
  DEFAULT_MIN_MOVE_DURATION_SEC,
  maxMotorAngleErrorDeg,
  planCoordinatedMotorMoves,
  resolveActuatorMaxSpeedDegPerSec,
  shouldRouteViaNeutral,
  type CoordinatedMoveOptions,
  type CoordinatedMovePlan,
  type NeutralRoutingOptions,
  type PlannedMotorMove,
} from "./motion";
export { type DualHubContextValue } from "./dual-hub-context";
export { DualHubProvider } from "./dual-hub-provider";
export { useDualHub, type UseDualHubResult } from "./use-dual-hub";
