import { m } from "@/paraglide/messages";

import { defineSubmodel, type SubmodelDefinition } from "./builder";

export const SUBMODELS_CATALOG: readonly SubmodelDefinition[] = [
  defineSubmodel({
    id: "front-hub",
    getName: () => m.submodels_item_front_hub_name(),
    parts: [
      {
        partId: "51515",
        label: "hub",
        position: [0, 1, 0],
        rotationDeg: [0, 90, 0],
      },
      { partId: "64178", position: [0, -0.5, -6], rotationDeg: [90, 0, 0] },
      { partId: "64178", position: [0, -0.5, 6], rotationDeg: [90, 0, 0] },
    ],
  }),
  defineSubmodel({
    id: "rear-hub",
    getName: () => m.submodels_item_rear_hub_name(),
    parts: [
      {
        partId: "45601",
        label: "hub",
        position: [0, 1, 0],
        rotationDeg: [0, 90, 0],
      },
      { partId: "64178", position: [0, -0.5, -6], rotationDeg: [90, 0, 0] },
      { partId: "64178", position: [0, -0.5, 6], rotationDeg: [90, 0, 0] },
    ],
  }),
  defineSubmodel({
    id: "medium-motor",
    getName: () => m.submodels_item_medium_motor_name(),
    parts: [
      {
        partId: "88018",
        label: "motor",
        position: [-1, 0, 2],
        rotationDeg: [-90, 0, -90],
      },
      { partId: "69779", position: [2, 0, 6], rotationDeg: [0, 0, 90] },
      { partId: "69778", position: [2, 0, 4], rotationDeg: [0, 0, 90] },
      { partId: "4519", position: [2, 0, 4], rotationDeg: [0, 0, 0] },
      { partId: "4519", position: [2, 0, 6], rotationDeg: [0, 0, 0] },
      { partId: "39794", position: [0, 2, 0], rotationDeg: [0, 90, 0] },
      { partId: "39794", position: [0, -2, 0], rotationDeg: [0, 90, 0] },
    ],
    anchors: {
      outputGear: { position: [2, 0, 6] },
    },
  }),
  defineSubmodel({
    id: "large-motors-middle",
    getName: () => m.submodels_item_large_motors_middle_name(),
    parts: [
      {
        partId: "88017",
        label: "motor-front-left",
        position: [2, 0, -9],
        rotationDeg: [90, 0, -90],
      },
      {
        partId: "88017",
        label: "motor-front-right",
        position: [2, 0, 9],
        rotationDeg: [-90, 0, -90],
      },
      {
        partId: "88017",
        label: "motor-rear-left",
        position: [-2, 0, -9],
        rotationDeg: [-90, 0, 90],
      },
      {
        partId: "88017",
        label: "motor-rear-right",
        position: [-2, 0, 9],
        rotationDeg: [90, 0, 90],
      },
      { partId: "18939", position: [4.5, 0, -11], rotationDeg: [90, 0, -90] },
      { partId: "18939", position: [4.5, 0, 11], rotationDeg: [90, 0, -90] },
      { partId: "18939", position: [-4.5, 0, -11], rotationDeg: [-90, 0, 90] },
      { partId: "18939", position: [-4.5, 0, 11], rotationDeg: [-90, 0, 90] },
      { partId: "67491", position: [0, 0, 0], rotationDeg: [90, 0, 90] },
    ],
    anchors: {
      outputFrontLeft: { position: [4, 0, -11] },
      outputFrontRight: { position: [4, 0, 11] },
      outputRearLeft: { position: [-4, 0, -11] },
      outputRearRight: { position: [-4, 0, 11] },
    },
  }),
  defineSubmodel({
    id: "large-motors-end",
    getName: () => m.submodels_item_large_motors_end_name(),
    parts: [
      {
        partId: "88017",
        label: "motor-left",
        position: [0, 0, -9],
        rotationDeg: [90, 0, -90],
      },
      {
        partId: "88017",
        label: "motor-right",
        position: [0, 0, 9],
        rotationDeg: [-90, 0, -90],
      },
      { partId: "18939", position: [2.5, 0, -11], rotationDeg: [90, 0, -90] },
      { partId: "18939", position: [2.5, 0, 11], rotationDeg: [90, 0, -90] },
      { partId: "67491", position: [-2, 0, 0], rotationDeg: [90, 0, 90] },
    ],
    anchors: {
      outputLeft: { position: [2, 0, -11] },
      outputRight: { position: [2, 0, 11] },
    },
  }),
  defineSubmodel({
    id: "hip",
    getName: () => m.submodels_item_hip_name(),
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
    id: "slider-guide",
    getName: () => m.submodels_item_slider_guide_name(),
    parts: [
      { partId: "11478", position: [0, 0, -1.25], rotationDeg: [0, 90, 90] },
      { partId: "11478", position: [0, 0, -0.75], rotationDeg: [0, 90, 90] },
      { partId: "11478", position: [0, 0, 0.75], rotationDeg: [0, 90, 90] },
      { partId: "11478", position: [0, 0, 1.25], rotationDeg: [0, 90, 90] },
      { partId: "27940", position: [0, -2, 0], rotationDeg: [0, 90, 0] },
      { partId: "87082", position: [0, -1, 0], rotationDeg: [0, 90, 0] },
    ],
    anchors: {
      topPivot: { position: [0, 2, 0] },
      centerHole: { position: [0, 0, 0] },
      endLeft: { position: [0, 0, -2] },
      endRight: { position: [0, 0, 2] },
    },
  }),
  defineSubmodel({
    id: "worm-slider",
    getName: () => m.submodels_item_worm_slider_name(),
    parts: [{ partId: "7660", position: [0, 0, 0], rotationDeg: [90, 0, -90] }],
    anchors: {
      boreCenter: { position: [0, 0, 0] },
      pinLeft: { position: [0, 0, -2] },
      pinRight: { position: [0, 0, 2] },
    },
  }),
  defineSubmodel({
    id: "leg-link",
    getName: () => m.submodels_item_leg_link_name(),
    parts: [
      { partId: "40490", position: [0, 0, -2], rotationDeg: [90, 0, 0] },
      { partId: "40490", position: [0, 0, 2], rotationDeg: [90, 0, 0] },
      { partId: "2780", position: [-4, 0, -1.5], rotationDeg: [0, -90, 0] },
      { partId: "2780", position: [-4, 0, 1.5], rotationDeg: [0, 90, 0] },
      { partId: "3749", position: [4, 0, -1.5], rotationDeg: [0, -90, 0] },
      { partId: "3749", position: [4, 0, 1.5], rotationDeg: [0, 90, 0] },
    ],
    anchors: {
      frictionPinEnd: { position: [-4, 0, 0] },
      axlePinEnd: { position: [4, 0, 0] },
    },
  }),
  defineSubmodel({
    id: "foot",
    getName: () => m.submodels_item_foot_name(),
    parts: [
      { partId: "58090", position: [0, -4.25, 0] },
      { partId: "3482", position: [0, -4.25, 0] },
      { partId: "3482", position: [0, -3.25, 0] },
      { partId: "98585", position: [0, -2.25, 0], rotationDeg: [0, 90, 0] },
      { partId: "39793", position: [0, -1.25, 0] },
      { partId: "4519", position: [0, -3.25, 0], rotationDeg: [0, 0, 90] },
      { partId: "2780", position: [-1, -1.75, 0], rotationDeg: [0, 0, 90] },
      { partId: "2780", position: [1, -1.75, 0], rotationDeg: [0, 0, 90] },
      { partId: "55013", position: [0, 2.25, 0], rotationDeg: [0, 0, 90] },
    ],
    anchors: {
      topCenter: { position: [0, -1.25, 0] },
      groundContact: { position: [0, -5.125, 0] },
      sliderTip: { position: [0, 6.25, 0] },
    },
  }),
];

export function getSubmodelById(id: string): SubmodelDefinition | undefined {
  return SUBMODELS_CATALOG.find((submodel) => submodel.id === id);
}
