import type * as THREE from "three";

import { m } from "@/paraglide/messages";

import {
  createLargeAngularMotorGroup,
  createMediumAngularMotorGroup,
} from "./angular-motors";
import { createAxle3LGroup, createAxle4LGroup } from "./axles";
import {
  createFrame3x19Group,
  createFrame5x11Group,
  createFrame7x11Group,
} from "./frames";
import { createGear12TGroup, createGear20TGroup } from "./gears";
import { createRobotInventorHubGroup, createSpikePrimeHubGroup } from "./hubs";
import {
  createTurntable60TBaseGroup,
  createTurntable60TTopGroup,
} from "./turntables";
import { createWormGear6LGroup, createWormGearSliderGroup } from "./worm-drive";

export type PartCategory =
  "axle" | "frame" | "gear" | "motor" | "hub" | "turntable" | "connector";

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
  bricklinkUrl: string;
  specs: readonly PartSpec[];
  buildMesh: () => THREE.Group;
}

export const PARTS_CATALOG: readonly PartDefinition[] = [
  {
    id: "69779",
    partNumber: "69779",
    getName: () => m.parts_item_69779_name(),
    category: "gear",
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
        value: "1.5 studs",
      },
    ],
    buildMesh: createTurntable60TTopGroup,
  },
  {
    id: "18939",
    partNumber: "18939",
    getName: () => m.parts_item_18939_name(),
    category: "turntable",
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
] as const;
