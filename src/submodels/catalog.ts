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
    anchors: {
      outputGear: { position: [-6, 0, 2] },
    },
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
    anchors: {
      outputFrontLeft: { position: [10, 0, 4] },
      outputFrontRight: { position: [-10, 0, 4] },
      outputRearLeft: { position: [10, 0, -4] },
      outputRearRight: { position: [-10, 0, -4] },
    },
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
    anchors: {
      outputLeft: { position: [10, 0, 2] },
      outputRight: { position: [-10, 0, 2] },
    },
  }),
  defineSubmodel({
    id: "hip",
    getName: () => m.submodels_item_hip_name(),
    dimensions: { x: 19, y: 7, z: 7 },
    parts: [
      { partId: "73763", position: [4.5, 0, 0], rotationDeg: [0, 0, 0] },
      { partId: "73763", position: [-4.5, 0, 0], rotationDeg: [0, 180, 0] },
      { partId: "18938", position: [8.5, 0, 0], rotationDeg: [90, 0, 90] },
      { partId: "18938", position: [-8.5, 0, 0], rotationDeg: [-90, 0, -90] },
    ],
    anchors: {
      turntableFront: { position: [8.5, 0, 0] },
      turntableRear: { position: [-8.5, 0, 0] },
      centerPivot: { position: [0, 0, 0] },
      frontWormCenter: { position: [4.5, 0, 0] },
      rearWormCenter: { position: [-4.5, 0, 0] },
    },
  }),
  defineSubmodel({
    id: "worm-slider",
    getName: () => m.submodels_item_worm_slider_name(),
    dimensions: { x: 1, y: 3, z: 5 },
    parts: [{ partId: "7660", position: [0, 0, 0], rotationDeg: [180, 90, 0] }],
    anchors: {
      boreCenter: { position: [0, 0, 0] },
      pinLeft: { position: [0, 0, -2] },
      pinRight: { position: [0, 0, 2] },
    },
  }),
];

export function getSubmodelById(id: string): SubmodelDefinition | undefined {
  return SUBMODELS_CATALOG.find((submodel) => submodel.id === id);
}
