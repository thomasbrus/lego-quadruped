import { m } from "@/paraglide/messages";

import { defineSubmodel, type SubmodelDefinition } from "./builder";

export const SUBMODELS_CATALOG: readonly SubmodelDefinition[] = [
  defineSubmodel({
    id: "front-hub",
    getName: () => m.submodels_item_front_hub_name(),
    parts: [
      { partId: "51515", label: "hub", position: [0, 1, 0] },
      { partId: "64178", position: [6, -0.5, 0], rotationDeg: [90, 0, 90] },
      { partId: "64178", position: [-6, -0.5, 0], rotationDeg: [90, 0, 90] },
    ],
  }),
  defineSubmodel({
    id: "rear-hub",
    getName: () => m.submodels_item_rear_hub_name(),
    parts: [
      { partId: "45601", label: "hub", position: [0, 1, 0] },
      { partId: "64178", position: [6, -0.5, 0], rotationDeg: [90, 0, 90] },
      { partId: "64178", position: [-6, -0.5, 0], rotationDeg: [90, 0, 90] },
    ],
  }),
  defineSubmodel({
    id: "medium-motor",
    getName: () => m.submodels_item_medium_motor_name(),
    parts: [
      {
        partId: "88018",
        label: "motor",
        position: [-2, 0, -1],
        rotationDeg: [90, 180, 0],
      },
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
    parts: [
      {
        partId: "88017",
        label: "motor-front-left",
        position: [9, 0, 2],
        rotationDeg: [90, 0, 0],
      },
      {
        partId: "88017",
        label: "motor-front-right",
        position: [-9, 0, 2],
        rotationDeg: [90, 180, 0],
      },
      {
        partId: "88017",
        label: "motor-rear-left",
        position: [9, 0, -2],
        rotationDeg: [-90, 0, 0],
      },
      {
        partId: "88017",
        label: "motor-rear-right",
        position: [-9, 0, -2],
        rotationDeg: [-90, 180, 0],
      },
      { partId: "18939", position: [11, 0, 4.5], rotationDeg: [90, 0, 0] },
      { partId: "18939", position: [-11, 0, 4.5], rotationDeg: [90, 0, 0] },
      { partId: "18939", position: [11, 0, -4.5], rotationDeg: [-90, 0, 0] },
      { partId: "18939", position: [-11, 0, -4.5], rotationDeg: [-90, 0, 0] },
      { partId: "67491", position: [0, 0, 0], rotationDeg: [90, 0, 0] },
    ],
    anchors: {
      outputFrontLeft: { position: [11, 0, 4] },
      outputFrontRight: { position: [-11, 0, 4] },
      outputRearLeft: { position: [11, 0, -4] },
      outputRearRight: { position: [-11, 0, -4] },
    },
  }),
  defineSubmodel({
    id: "large-motors-end",
    getName: () => m.submodels_item_large_motors_end_name(),
    parts: [
      {
        partId: "88017",
        label: "motor-left",
        position: [9, 0, 0],
        rotationDeg: [90, 0, 0],
      },
      {
        partId: "88017",
        label: "motor-right",
        position: [-9, 0, 0],
        rotationDeg: [90, 180, 0],
      },
      { partId: "18939", position: [11, 0, 2.5], rotationDeg: [90, 0, 0] },
      { partId: "18939", position: [-11, 0, 2.5], rotationDeg: [90, 0, 0] },
      { partId: "67491", position: [0, 0, -2], rotationDeg: [90, 0, 0] },
    ],
    anchors: {
      outputLeft: { position: [11, 0, 2] },
      outputRight: { position: [-11, 0, 2] },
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
      { partId: "11478", position: [-1.25, 0, 0], rotationDeg: [0, 0, 90] },
      { partId: "11478", position: [-0.75, 0, 0], rotationDeg: [0, 0, 90] },
      { partId: "11478", position: [0.75, 0, 0], rotationDeg: [0, 0, 90] },
      { partId: "11478", position: [1.25, 0, 0], rotationDeg: [0, 0, 90] },
      { partId: "27940", position: [0, -2, 0], rotationDeg: [0, 0, 0] },
      { partId: "87082", position: [0, -1, 0], rotationDeg: [0, 0, 0] },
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
    parts: [{ partId: "7660", position: [0, 0, 0], rotationDeg: [180, 90, 0] }],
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
      { partId: "6579", position: [0, -4.5, 0], rotationDeg: [90, 0, 0] },
      { partId: "6580", position: [0, -4.5, 0], rotationDeg: [90, 0, 0] },
      { partId: "98585", position: [0, -2.25, 0] },
      { partId: "39793", position: [0, -1.25, 0], rotationDeg: [0, 90, 0] },
      { partId: "4519", position: [0, -3.25, 0], rotationDeg: [0, 0, 90] },
      { partId: "2780", position: [0, -1.75, -1], rotationDeg: [0, 0, 90] },
      { partId: "2780", position: [0, -1.75, 1], rotationDeg: [0, 0, 90] },
      { partId: "55013", position: [0, 2.25, 0], rotationDeg: [0, 0, 90] },
    ],
    anchors: {
      topCenter: { position: [0, -1.25, 0] },
      groundContact: { position: [0, -6.25, 0] },
      sliderTip: { position: [0, 6.25, 0] },
    },
  }),
];

export function getSubmodelById(id: string): SubmodelDefinition | undefined {
  return SUBMODELS_CATALOG.find((submodel) => submodel.id === id);
}
