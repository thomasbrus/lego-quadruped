import { m } from "@/paraglide/messages";

import { defineSubmodel, type SubmodelDefinition } from "./builder";

export const SUBMODELS_CATALOG: readonly SubmodelDefinition[] = [
  defineSubmodel({
    id: "front-hub",
    getName: () => m.submodels_item_front_hub_name(),
    dimensions: { x: 13, y: 6, z: 11 },
    parts: [
      { partId: "51515", position: [0, 1, 0] },
      { partId: "64178", position: [6, -0.5, 0], rotationDeg: [90, 0, 90] },
      { partId: "64178", position: [-6, -0.5, 0], rotationDeg: [90, 0, 90] },
    ],
  }),
  defineSubmodel({
    id: "rear-hub",
    getName: () => m.submodels_item_rear_hub_name(),
    dimensions: { x: 13, y: 6, z: 11 },
    parts: [
      { partId: "45601", position: [0, 1, 0] },
      { partId: "64178", position: [6, -0.5, 0], rotationDeg: [90, 0, 90] },
      { partId: "64178", position: [-6, -0.5, 0], rotationDeg: [90, 0, 90] },
    ],
  }),
  defineSubmodel({
    id: "medium-motor",
    getName: () => m.submodels_item_medium_motor_name(),
    dimensions: { x: 13, y: 5, z: 7 },
    parts: [
      { partId: "88018", position: [-2, 0, -1], rotationDeg: [90, 180, 0] },
      { partId: "69779", position: [-6, 0, 2], rotationDeg: [0, 0, 0] },
      { partId: "69778", position: [-4, 0, 2], rotationDeg: [0, 0, 0] },
      { partId: "4519", position: [-4, 0, 2], rotationDeg: [0, 90, 0] },
      { partId: "4519", position: [-6, 0, 2], rotationDeg: [0, 90, 0] },
      { partId: "39794", position: [0, 2, 0], rotationDeg: [0, 0, 0] },
      { partId: "39794", position: [0, -2, 0], rotationDeg: [0, 0, 0] },
    ],
  }),
  defineSubmodel({
    id: "large-motors-middle",
    getName: () => m.submodels_item_large_motors_middle_name(),
    dimensions: { x: 25, y: 5, z: 9 },
    parts: [
      { partId: "88017", position: [8, 0, 2], rotationDeg: [90, 0, 0] },
      { partId: "88017", position: [-8, 0, 2], rotationDeg: [90, 180, 0] },
      { partId: "88017", position: [8, 0, -2], rotationDeg: [-90, 0, 0] },
      { partId: "88017", position: [-8, 0, -2], rotationDeg: [-90, 180, 0] },
      { partId: "67491", position: [0, 0, 0], rotationDeg: [90, 0, 0] },
    ],
  }),
  defineSubmodel({
    id: "large-motors-end",
    getName: () => m.submodels_item_large_motors_end_name(),
    dimensions: { x: 25, y: 5, z: 5 },
    parts: [
      { partId: "88017", position: [8, 0, 0], rotationDeg: [90, 0, 0] },
      { partId: "88017", position: [-8, 0, 0], rotationDeg: [90, 180, 0] },
      { partId: "67491", position: [0, 0, -2], rotationDeg: [90, 0, 0] },
    ],
  }),
];

export function getSubmodelById(id: string): SubmodelDefinition | undefined {
  return SUBMODELS_CATALOG.find((submodel) => submodel.id === id);
}
