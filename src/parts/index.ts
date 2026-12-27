export {
  createAngularMotorGroup,
  createLargeAngularMotorGroup,
  createMediumAngularMotorGroup,
  type AngularMotorOptions,
} from "./angular-motors";
export {
  createAxle3LGroup,
  createAxle4LGroup,
  createAxleGroup,
  type AxleOptions,
} from "./axles";
export {
  PARTS_CATALOG,
  type PartCategory,
  type PartDefinition,
  type PartSpec,
} from "./catalog";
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
  createRobotInventorHubGroup,
  createSpikePrimeHubGroup,
  createTechnicHubGroup,
  type TechnicHubOptions,
} from "./hubs";
export {
  LEGO_COLORS,
  SCHEMATIC_COLORS,
  type LegoColorMapping,
  type LegoColorName,
} from "./palette";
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
export { createWormGear6LGroup, createWormGearSliderGroup } from "./worm-drive";
