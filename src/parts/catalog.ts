import type * as THREE from "three";

import { m } from "@/paraglide/messages";

import { createGear12TGroup, createGear20TGroup } from "./gears";
import { createLargeAngularMotorGroup } from "./large-angular-motor";

export type PartCategory = "gear" | "motor";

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
] as const;
