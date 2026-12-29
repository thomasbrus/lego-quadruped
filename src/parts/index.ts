export {
  MOTOR_CABLE_EXIT_NAME,
  createAngularMotorGroup,
  createLargeAngularMotorGroup,
  createMediumAngularMotorGroup,
  type AngularMotorOptions,
} from "./angular-motors";
export {
  createAxle3LGroup,
  createAxle4LGroup,
  createAxle8LWithStopGroup,
  createAxleGroup,
  type AxleOptions,
} from "./axles";
export {
  getPartById,
  PARTS_CATALOG,
  type PartCategory,
  type PartDefinition,
  type PartSpec,
} from "./catalog";
export {
  createAxlePinConnectorHub2AxlesGroup,
  createConnectorBlock3x3Group,
  createConnectorBlockRound3x3Group,
} from "./connectors";
export {
  createFrame3x19Group,
  createFrame5x11Group,
  createFrame7x11Group,
} from "./frames";
export {
  createGear12TGroup,
  createGear20TGroup,
  createSpurGearGroup,
  type SpurGearOptions,
} from "./gears";
export {
  HUB_INDICATOR_USER_DATA_KEY,
  HUB_PORT_LETTERS,
  HUB_STATUS_LIGHT_NAME,
  createRobotInventorHubGroup,
  createSpikePrimeHubGroup,
  createTechnicHubGroup,
  getHubDisplayLedObjectName,
  getHubPortObjectName,
  type HubPortLetter,
  type TechnicHubOptions,
} from "./hubs";
export {
  createLiftarm1x9Group,
  createLiftarmGroup,
  createLiftarmThin1x5Group,
  type LiftarmOptions,
} from "./liftarms";
export {
  createCachedPartMeshBuilder,
  disposeObject3D,
  isSharedGeometry,
} from "./mesh-cache";
export {
  LEGO_COLORS,
  SCHEMATIC_COLORS,
  type LegoColorMapping,
  type LegoColorName,
} from "./palette";
export {
  createAxlePinGroup,
  createPin2LFrictionGroup,
  createPin3LCenterHoleGroup,
} from "./pins";
export {
  AXLE_ARM_THICKNESS_STUDS,
  AXLE_SPAN_STUDS,
  LEGO_GEAR_MODULE_STUDS,
  PIN_HOLE_RADIUS_STUDS,
  createAxleHolePath,
  createAxleShape,
  createCircleHolePath,
  createExtrudedDiscGeometry,
  createPinHolePath,
  createSimpleGearShape,
  createTechnicBeamGeometry,
  type ExtrudedDiscOptions,
} from "./primitives";
export {
  createTurntable60TBaseGroup,
  createTurntable60TTopGroup,
} from "./turntables";
export { createTire43x28Group, createWheel43x28Group } from "./wheels";
export {
  WORM_LENGTH_STUDS,
  WORM_SLIDER_THICKNESS_STUDS,
  createWormGear6LGroup,
  createWormGearSliderGroup,
} from "./worm-drive";
