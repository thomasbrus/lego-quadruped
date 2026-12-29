import type * as THREE from "three";

import { m } from "@/paraglide/messages";

import { createCachedPartMeshBuilder } from "./mesh-cache";

import {
  createLargeAngularMotorGroup,
  createMediumAngularMotorGroup,
} from "./angular-motors";
import {
  createAxle3LGroup,
  createAxle4LGroup,
  createAxle8LWithStopGroup,
} from "./axles";
import {
  createAxlePinConnectorHub2AxlesGroup,
  createConnectorBlock3x3Group,
  createConnectorBlockRound3x3Group,
} from "./connectors";
import {
  createFrame3x19Group,
  createFrame5x11Group,
  createFrame7x11Group,
} from "./frames";
import { createGear12TGroup, createGear20TGroup } from "./gears";
import { createRobotInventorHubGroup, createSpikePrimeHubGroup } from "./hubs";
import { createLiftarm1x9Group, createLiftarmThin1x5Group } from "./liftarms";
import {
  createAxlePinGroup,
  createPin2LFrictionGroup,
  createPin3LCenterHoleGroup,
} from "./pins";
import {
  createTurntable60TBaseGroup,
  createTurntable60TTopGroup,
} from "./turntables";
import { createTire43x28Group, createWheel43x28Group } from "./wheels";
import { createWormGear6LGroup, createWormGearSliderGroup } from "./worm-drive";

export type PartCategory =
  | "axle"
  | "pin"
  | "liftarm"
  | "frame"
  | "gear"
  | "motor"
  | "hub"
  | "turntable"
  | "connector"
  | "wheel"
  | "tire";

export interface PartSpec {
  id: string;
  getLabel: () => string;
  value: string;
}

export interface PartDefinition {
  id: string;
  partNumber: string;
  getName: () => string;
  category: PartCategory;
  /** Approximate physical mass in grams (from BrickLink). */
  massGrams: number;
  bricklinkUrl: string;
  specs: readonly PartSpec[];
  buildMesh: () => THREE.Group;
}

const RAW_PARTS_CATALOG: readonly PartDefinition[] = [
  {
    id: "69779",
    partNumber: "69779",
    getName: () => m.parts_item_69779_name(),
    category: "gear",
    massGrams: 1.4,
    bricklinkUrl:
      "https://www.bricklink.com/v2/catalog/catalogitem.page?P=69779",
    specs: [
      { id: "teeth", getLabel: () => m.parts_spec_teeth(), value: "20T" },
      {
        id: "pitch",
        getLabel: () => m.parts_spec_pitch_diameter(),
        value: "2.5 studs (20 mm)",
      },
      {
        id: "thickness",
        getLabel: () => m.parts_spec_thickness(),
        value: "1 stud (8 mm)",
      },
    ],
    buildMesh: createGear20TGroup,
  },
  {
    id: "69778",
    partNumber: "69778",
    getName: () => m.parts_item_69778_name(),
    category: "gear",
    massGrams: 0.6,
    bricklinkUrl:
      "https://www.bricklink.com/v2/catalog/catalogitem.page?P=69778",
    specs: [
      { id: "teeth", getLabel: () => m.parts_spec_teeth(), value: "12T" },
      {
        id: "pitch",
        getLabel: () => m.parts_spec_pitch_diameter(),
        value: "1.5 studs (12 mm)",
      },
      {
        id: "thickness",
        getLabel: () => m.parts_spec_thickness(),
        value: "1 stud (8 mm)",
      },
    ],
    buildMesh: createGear12TGroup,
  },
  {
    id: "88017",
    partNumber: "88017",
    getName: () => m.parts_item_88017_name(),
    category: "motor",
    massGrams: 61.0,
    bricklinkUrl:
      "https://www.bricklink.com/v2/catalog/catalogitem.page?S=88017-1",
    specs: [
      {
        id: "dimensions",
        getLabel: () => m.parts_spec_dimensions(),
        value: "9 × 5 × 4 studs",
      },
      {
        id: "hub",
        getLabel: () => m.parts_spec_output_hub(),
        value: "3 studs Ø",
      },
    ],
    buildMesh: createLargeAngularMotorGroup,
  },
  {
    id: "88018",
    partNumber: "88018",
    getName: () => m.parts_item_88018_name(),
    category: "motor",
    massGrams: 41.0,
    bricklinkUrl:
      "https://www.bricklink.com/v2/catalog/catalogitem.page?S=88018-1",
    specs: [
      {
        id: "dimensions",
        getLabel: () => m.parts_spec_dimensions(),
        value: "7 × 3 × 4 studs",
      },
      {
        id: "hub",
        getLabel: () => m.parts_spec_output_hub(),
        value: "3 studs Ø",
      },
    ],
    buildMesh: createMediumAngularMotorGroup,
  },
  {
    id: "45601",
    partNumber: "45601",
    getName: () => m.parts_item_45601_name(),
    category: "hub",
    massGrams: 162.0,
    bricklinkUrl:
      "https://www.bricklink.com/v2/catalog/catalogitem.page?P=67718c01",
    specs: [
      {
        id: "dimensions",
        getLabel: () => m.parts_spec_dimensions(),
        value: "11 × 7 × 4 studs",
      },
    ],
    buildMesh: createSpikePrimeHubGroup,
  },
  {
    id: "51515",
    partNumber: "51515",
    getName: () => m.parts_item_51515_name(),
    category: "hub",
    massGrams: 162.0,
    bricklinkUrl:
      "https://www.bricklink.com/v2/catalog/catalogitem.page?P=67718c01",
    specs: [
      {
        id: "dimensions",
        getLabel: () => m.parts_spec_dimensions(),
        value: "11 × 7 × 4 studs",
      },
    ],
    buildMesh: createRobotInventorHubGroup,
  },
  {
    id: "18938",
    partNumber: "18938",
    getName: () => m.parts_item_18938_name(),
    category: "turntable",
    massGrams: 5.0,
    bricklinkUrl:
      "https://www.bricklink.com/v2/catalog/catalogitem.page?P=18938",
    specs: [
      { id: "teeth", getLabel: () => m.parts_spec_teeth(), value: "60T" },
      {
        id: "pitch",
        getLabel: () => m.parts_spec_pitch_diameter(),
        value: "7.5 studs (60 mm)",
      },
      {
        id: "bore",
        getLabel: () => m.parts_spec_center_bore(),
        value: "3 studs Ø",
      },
      {
        id: "height",
        getLabel: () => m.parts_spec_height(),
        value: "2 studs",
      },
    ],
    buildMesh: createTurntable60TTopGroup,
  },
  {
    id: "18939",
    partNumber: "18939",
    getName: () => m.parts_item_18939_name(),
    category: "turntable",
    massGrams: 4.6,
    bricklinkUrl:
      "https://www.bricklink.com/v2/catalog/catalogitem.page?P=18939",
    specs: [
      {
        id: "outer",
        getLabel: () => m.parts_spec_outer_diameter(),
        value: "6.75 studs",
      },
      {
        id: "bore",
        getLabel: () => m.parts_spec_center_bore(),
        value: "3 studs Ø",
      },
      {
        id: "height",
        getLabel: () => m.parts_spec_height(),
        value: "1.3 studs",
      },
    ],
    buildMesh: createTurntable60TBaseGroup,
  },
  {
    id: "73763",
    partNumber: "73763",
    getName: () => m.parts_item_73763_name(),
    category: "gear",
    massGrams: 3.6,
    bricklinkUrl:
      "https://www.bricklink.com/v2/catalog/catalogitem.page?P=73763#T=C&C=86",
    specs: [
      {
        id: "length",
        getLabel: () => m.parts_spec_length(),
        value: "6 studs (48 mm)",
      },
      {
        id: "outer",
        getLabel: () => m.parts_spec_outer_diameter(),
        value: "2 studs (16 mm)",
      },
    ],
    buildMesh: createWormGear6LGroup,
  },
  {
    id: "7660",
    partNumber: "7660",
    getName: () => m.parts_item_7660_name(),
    category: "connector",
    massGrams: 2.3,
    bricklinkUrl:
      "https://www.bricklink.com/v2/catalog/catalogitem.page?P=7660#T=C&C=1",
    specs: [
      {
        id: "dimensions",
        getLabel: () => m.parts_spec_dimensions(),
        value: "5 × 2.5 × 1 studs",
      },
      {
        id: "bore",
        getLabel: () => m.parts_spec_center_bore(),
        value: "Worm 6L",
      },
    ],
    buildMesh: createWormGearSliderGroup,
  },
  {
    id: "3705",
    partNumber: "3705",
    getName: () => m.parts_item_3705_name(),
    category: "axle",
    massGrams: 0.6,
    bricklinkUrl:
      "https://www.bricklink.com/v2/catalog/catalogitem.page?P=3705#T=C&C=11",
    specs: [
      {
        id: "length",
        getLabel: () => m.parts_spec_length(),
        value: "4 studs (32 mm)",
      },
    ],
    buildMesh: createAxle4LGroup,
  },
  {
    id: "4519",
    partNumber: "4519",
    getName: () => m.parts_item_4519_name(),
    category: "axle",
    massGrams: 0.45,
    bricklinkUrl:
      "https://www.bricklink.com/v2/catalog/catalogitem.page?P=4519#T=C&C=3",
    specs: [
      {
        id: "length",
        getLabel: () => m.parts_spec_length(),
        value: "3 studs (24 mm)",
      },
    ],
    buildMesh: createAxle3LGroup,
  },
  {
    id: "64178",
    partNumber: "64178",
    getName: () => m.parts_item_64178_name(),
    category: "frame",
    massGrams: 8.8,
    bricklinkUrl:
      "https://www.bricklink.com/v2/catalog/catalogitem.page?P=64178&C=86#T=C&C=86",
    specs: [
      {
        id: "dimensions",
        getLabel: () => m.parts_spec_dimensions(),
        value: "11 × 5 × 1 studs",
      },
      {
        id: "open-center",
        getLabel: () => m.parts_spec_open_center(),
        value: "5 × 3 studs",
      },
    ],
    buildMesh: createFrame5x11Group,
  },
  {
    id: "39794",
    partNumber: "39794",
    getName: () => m.parts_item_39794_name(),
    category: "frame",
    massGrams: 9.5,
    bricklinkUrl:
      "https://www.bricklink.com/v2/catalog/catalogitem.page?P=39794&C=11#T=C&C=11",
    specs: [
      {
        id: "dimensions",
        getLabel: () => m.parts_spec_dimensions(),
        value: "11 × 7 × 1 studs",
      },
      {
        id: "open-center",
        getLabel: () => m.parts_spec_open_center(),
        value: "9 × 5 studs",
      },
    ],
    buildMesh: createFrame7x11Group,
  },
  {
    id: "67491",
    partNumber: "67491",
    getName: () => m.parts_item_67491_name(),
    category: "frame",
    massGrams: 13.5,
    bricklinkUrl:
      "https://www.bricklink.com/v2/catalog/catalogitem.page?P=67491&C=85#T=C&C=85",
    specs: [
      {
        id: "dimensions",
        getLabel: () => m.parts_spec_dimensions(),
        value: "19 × 3 × 1 studs",
      },
      {
        id: "open-center",
        getLabel: () => m.parts_spec_open_center(),
        value: "3 × (5 × 1) studs",
      },
    ],
    buildMesh: createFrame3x19Group,
  },
  {
    id: "3749",
    partNumber: "3749",
    getName: () => m.parts_item_3749_name(),
    category: "pin",
    massGrams: 0.2,
    bricklinkUrl:
      "https://www.bricklink.com/v2/catalog/catalogitem.page?P=3749&C=9#T=C&C=9",
    specs: [
      {
        id: "length",
        getLabel: () => m.parts_spec_length(),
        value: "2 studs (16 mm)",
      },
    ],
    buildMesh: createAxlePinGroup,
  },
  {
    id: "2780",
    partNumber: "2780",
    getName: () => m.parts_item_2780_name(),
    category: "pin",
    massGrams: 0.2,
    bricklinkUrl:
      "https://www.bricklink.com/v2/catalog/catalogitem.page?P=2780&C=11#T=C&C=11",
    specs: [
      {
        id: "length",
        getLabel: () => m.parts_spec_length(),
        value: "2 studs (16 mm)",
      },
    ],
    buildMesh: createPin2LFrictionGroup,
  },
  {
    id: "39793",
    partNumber: "39793",
    getName: () => m.parts_item_39793_name(),
    category: "connector",
    massGrams: 1.7,
    bricklinkUrl:
      "https://www.bricklink.com/v2/catalog/catalogitem.page?P=39793&C=85#T=C&C=85",
    specs: [
      {
        id: "dimensions",
        getLabel: () => m.parts_spec_dimensions(),
        value: "3 × 3 × 1 studs",
      },
      {
        id: "pin-holes",
        getLabel: () => m.parts_spec_pin_holes(),
        value: "9",
      },
    ],
    buildMesh: createConnectorBlock3x3Group,
  },
  {
    id: "40490",
    partNumber: "40490",
    getName: () => m.parts_item_40490_name(),
    category: "liftarm",
    massGrams: 2.8,
    bricklinkUrl:
      "https://www.bricklink.com/v2/catalog/catalogitem.page?P=40490&C=85#T=C&C=85",
    specs: [
      {
        id: "dimensions",
        getLabel: () => m.parts_spec_dimensions(),
        value: "9 × 1 × 1 studs",
      },
      {
        id: "length",
        getLabel: () => m.parts_spec_length(),
        value: "9 studs (72 mm)",
      },
    ],
    buildMesh: createLiftarm1x9Group,
  },
  {
    id: "6579",
    partNumber: "6579",
    getName: () => m.parts_item_6579_name(),
    category: "tire",
    massGrams: 21.5,
    bricklinkUrl:
      "https://www.bricklink.com/v2/catalog/catalogitem.page?P=6579&C=11#T=C&C=11",
    specs: [
      {
        id: "outer",
        getLabel: () => m.parts_spec_outer_diameter(),
        value: "5.4 studs (43.2 mm)",
      },
      {
        id: "width",
        getLabel: () => m.parts_spec_width(),
        value: "3.5 studs (28 mm)",
      },
    ],
    buildMesh: createTire43x28Group,
  },
  {
    id: "6580",
    partNumber: "6580",
    getName: () => m.parts_item_6580_name(),
    category: "wheel",
    massGrams: 6.9,
    bricklinkUrl:
      "https://www.bricklink.com/v2/catalog/catalogitem.page?P=6580&C=3#T=C&C=3",
    specs: [
      {
        id: "outer",
        getLabel: () => m.parts_spec_outer_diameter(),
        value: "3.8 studs (30.4 mm)",
      },
      {
        id: "width",
        getLabel: () => m.parts_spec_width(),
        value: "3.5 studs (28 mm)",
      },
    ],
    buildMesh: createWheel43x28Group,
  },
  {
    id: "98585",
    partNumber: "98585",
    getName: () => m.parts_item_98585_name(),
    category: "connector",
    massGrams: 1.5,
    bricklinkUrl:
      "https://www.bricklink.com/v2/catalog/catalogitem.page?P=98585&C=11#T=C&C=11",
    specs: [
      {
        id: "outer",
        getLabel: () => m.parts_spec_outer_diameter(),
        value: "3 studs (24 mm)",
      },
      {
        id: "height",
        getLabel: () => m.parts_spec_height(),
        value: "1 stud (8 mm)",
      },
    ],
    buildMesh: createConnectorBlockRound3x3Group,
  },
  {
    id: "55013",
    partNumber: "55013",
    getName: () => m.parts_item_55013_name(),
    category: "axle",
    massGrams: 1.1,
    bricklinkUrl:
      "https://www.bricklink.com/v2/catalog/catalogitem.page?P=55013&C=85#T=C&C=85",
    specs: [
      {
        id: "length",
        getLabel: () => m.parts_spec_length(),
        value: "8 studs (64 mm)",
      },
    ],
    buildMesh: createAxle8LWithStopGroup,
  },
  {
    id: "87082",
    partNumber: "87082",
    getName: () => m.parts_item_87082_name(),
    category: "pin",
    massGrams: 0.35,
    bricklinkUrl:
      "https://www.bricklink.com/v2/catalog/catalogitem.page?P=87082&C=5#T=C&C=5",
    specs: [
      {
        id: "length",
        getLabel: () => m.parts_spec_length(),
        value: "3 studs (24 mm)",
      },
    ],
    buildMesh: createPin3LCenterHoleGroup,
  },
  {
    id: "27940",
    partNumber: "27940",
    getName: () => m.parts_item_27940_name(),
    category: "connector",
    massGrams: 0.5,
    bricklinkUrl:
      "https://www.bricklink.com/v2/catalog/catalogitem.page?P=27940&C=85#T=C&C=85",
    specs: [
      {
        id: "dimensions",
        getLabel: () => m.parts_spec_dimensions(),
        value: "3 × 1 × 1 studs",
      },
      {
        id: "length",
        getLabel: () => m.parts_spec_length(),
        value: "3 studs (24 mm)",
      },
    ],
    buildMesh: createAxlePinConnectorHub2AxlesGroup,
  },
  {
    id: "11478",
    partNumber: "11478",
    getName: () => m.parts_item_11478_name(),
    category: "liftarm",
    massGrams: 0.7,
    bricklinkUrl:
      "https://www.bricklink.com/v2/catalog/catalogitem.page?P=11478&C=11#T=C&C=11",
    specs: [
      {
        id: "dimensions",
        getLabel: () => m.parts_spec_dimensions(),
        value: "5 × 1 × 0.5 studs",
      },
      {
        id: "length",
        getLabel: () => m.parts_spec_length(),
        value: "5 studs (40 mm)",
      },
    ],
    buildMesh: createLiftarmThin1x5Group,
  },
] as const;

export const PARTS_CATALOG: readonly PartDefinition[] = RAW_PARTS_CATALOG.map(
  (part) => ({
    ...part,
    buildMesh: createCachedPartMeshBuilder(part.buildMesh),
  })
);

export function getPartById(id: string): PartDefinition | undefined {
  return PARTS_CATALOG.find((part) => part.id === id);
}
