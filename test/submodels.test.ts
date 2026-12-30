import * as THREE from "three";
import { describe, expect, it } from "vitest";

import { getSubmodelUsage, QUADRUPED_ASSEMBLY } from "@/assembly";
import {
  computeGridAlignedOffset,
  getGridAxisOffsets,
} from "@/components/parts/part-preview-scene";
import {
  createSubmodelGroup,
  getSubmodelDimensions,
  SUBMODELS_CATALOG,
} from "@/submodels";

describe("submodel builder", () => {
  it("positions and rotates child parts relative to the submodel origin", () => {
    const group = createSubmodelGroup("test-motor-submodel", [
      {
        partId: "88017",
        position: [1, -1, 0.5],
        rotationDeg: [0, 90, 0],
      },
    ]);

    const motor = group.children[0];
    expect(motor).toBeDefined();
    if (!motor) return;
    expect(motor.position.x).toBeCloseTo(1, 5);
    expect(motor.position.y).toBeCloseTo(-1, 5);
    expect(motor.position.z).toBeCloseTo(0.5, 5);
    expect(motor.rotation.y).toBeCloseTo(Math.PI / 2, 5);
  });

  it("throws when referencing an unknown part ID", () => {
    expect(() =>
      createSubmodelGroup("invalid", [
        { partId: "does-not-exist", position: [0, 0, 0] },
      ])
    ).toThrow(/Unknown partId/);
  });
});

describe("computeGridAlignedOffset", () => {
  it("preserves integer hole alignment for centered and asymmetric models", () => {
    expect(computeGridAlignedOffset(0, 0)).toBe(0);
    // Asymmetric protrusion shifts by an integer, keeping integer holes on integer grid lines
    expect(computeGridAlignedOffset(-0.5, 0)).toBe(0);
    expect(computeGridAlignedOffset(1.6, 0)).toBe(-2);
    // Even-sized models (holes at half-integers) shift by -0.5 so holes land on integer grid lines
    expect(computeGridAlignedOffset(0, 0.5)).toBe(-0.5);
    expect(computeGridAlignedOffset(0.5, 0.5)).toBe(-0.5);
  });
});

describe("getGridAxisOffsets", () => {
  it("aligns hole-centers mode to hole centers and stud-edges mode to stud boundaries", () => {
    expect(getGridAxisOffsets("hole-centers")).toEqual({ xz: 0, y: 0.5 });
    expect(getGridAxisOffsets("stud-edges")).toEqual({ xz: 0.5, y: 0 });
  });
});

describe("SUBMODELS_CATALOG", () => {
  it("builds Front Hub with a top-aligned Robot Inventor Hub and side frames", () => {
    const frontHub = SUBMODELS_CATALOG.find((s) => s.id === "front-hub");
    expect(frontHub).toBeDefined();
    if (!frontHub) return;

    const group = frontHub.buildMesh();

    const hub = group.getObjectByName("hub");
    expect(hub).toBeDefined();
    expect(hub?.position.x).toBeCloseTo(0, 5);
    expect(hub?.position.y).toBeCloseTo(1, 5);
    expect(hub?.position.z).toBeCloseTo(0, 5);

    expect(group.getObjectByName("frame-5x11-64178")).toBeDefined();
  });

  it("builds Rear Hub with a top-aligned SPIKE Prime Hub and side frames", () => {
    const rearHub = SUBMODELS_CATALOG.find((s) => s.id === "rear-hub");
    expect(rearHub).toBeDefined();
    if (!rearHub) return;

    const group = rearHub.buildMesh();

    const hub = group.getObjectByName("hub");
    expect(hub).toBeDefined();
    expect(hub?.position.x).toBeCloseTo(0, 5);
    expect(hub?.position.y).toBeCloseTo(1, 5);
    expect(hub?.position.z).toBeCloseTo(0, 5);

    expect(group.getObjectByName("frame-5x11-64178")).toBeDefined();
  });

  it("builds Medium Motor with a positioned Medium Angular Motor, gears, axles, and frames", () => {
    const mediumMotor = SUBMODELS_CATALOG.find((s) => s.id === "medium-motor");
    expect(mediumMotor).toBeDefined();
    if (!mediumMotor) return;

    const group = mediumMotor.buildMesh();

    const motor = group.getObjectByName("motor");
    expect(motor).toBeDefined();
    expect(motor?.position.x).toBeCloseTo(-1, 5);
    expect(motor?.position.y).toBeCloseTo(0, 5);
    expect(motor?.position.z).toBeCloseTo(2, 5);
    expect(motor?.rotation.x).toBeCloseTo(-Math.PI / 2, 5);
    expect(motor?.rotation.y).toBeCloseTo(0, 5);
    expect(motor?.rotation.z).toBeCloseTo(-Math.PI / 2, 5);

    // Output cylinder starts at (+2, +2, 0); after rotation it is (+2, 0, +2), then offset by (-1, 0, +2) to (+1, 0, +4).
    group.updateMatrixWorld(true);
    const outputHubWorldPos = new THREE.Vector3(2, 2, 0).applyMatrix4(
      motor!.matrixWorld
    );
    expect(outputHubWorldPos.x).toBeCloseTo(1, 5);
    expect(outputHubWorldPos.y).toBeCloseTo(0, 5);
    expect(outputHubWorldPos.z).toBeCloseTo(4, 5);

    expect(group.getObjectByName("gear-20t-69779")).toBeDefined();
    expect(group.getObjectByName("gear-12t-69778")).toBeDefined();
    expect(group.getObjectByName("axle-3l-4519")).toBeDefined();
    expect(group.getObjectByName("frame-7x11-39794")).toBeDefined();
  });

  it("builds Large Motors Middle with four opposed, mirrored Large Angular Motors", () => {
    const submodel = SUBMODELS_CATALOG.find(
      (s) => s.id === "large-motors-middle"
    );
    expect(submodel).toBeDefined();
    if (!submodel) return;

    const group = submodel.buildMesh();

    const motors = [
      "motor-front-left",
      "motor-front-right",
      "motor-rear-left",
      "motor-rear-right",
    ].map((name) => group.getObjectByName(name)!);
    expect(motors.every(Boolean)).toBe(true);

    group.updateMatrixWorld(true);
    const hubPositions = motors.map((motor) => {
      const pos = new THREE.Vector3(2, 2, 0).applyMatrix4(motor.matrixWorld);
      return [
        Math.round(pos.x) + 0,
        Math.round(pos.y) + 0,
        Math.round(pos.z) + 0,
      ] as const;
    });
    expect(hubPositions).toEqual([
      [4, 0, -11],
      [4, 0, 11],
      [-4, 0, -11],
      [-4, 0, 11],
    ]);

    const turntableBases = group.children.filter(
      (child) => child.name === "turntable-60t-base-18939"
    );
    expect(turntableBases).toHaveLength(4);
    expect(
      turntableBases.map((base) => [
        base.position.x,
        base.position.y,
        base.position.z,
      ])
    ).toEqual([
      [4.5, 0, -11],
      [4.5, 0, 11],
      [-4.5, 0, -11],
      [-4.5, 0, 11],
    ]);
    expect(turntableBases[0]?.rotation.z).toBeCloseTo(-Math.PI / 2, 5);
    expect(turntableBases[1]?.rotation.z).toBeCloseTo(-Math.PI / 2, 5);
    expect(turntableBases[2]?.rotation.z).toBeCloseTo(Math.PI / 2, 5);
    expect(turntableBases[3]?.rotation.z).toBeCloseTo(Math.PI / 2, 5);

    expect(submodel.anchors?.outputFrontLeft?.position).toEqual([4, 0, -11]);
    expect(submodel.anchors?.outputFrontRight?.position).toEqual([4, 0, 11]);
    expect(submodel.anchors?.outputRearLeft?.position).toEqual([-4, 0, -11]);
    expect(submodel.anchors?.outputRearRight?.position).toEqual([-4, 0, 11]);

    const centerFrame = group.getObjectByName("frame-3x19-67491");
    expect(centerFrame).toBeDefined();
    expect(centerFrame?.position.x).toBeCloseTo(0, 5);
    expect(centerFrame?.position.y).toBeCloseTo(0, 5);
    expect(centerFrame?.position.z).toBeCloseTo(0, 5);

    const groupBounds = new THREE.Box3().setFromObject(group);
    expect(groupBounds.min.x).toBeCloseTo(-4.8, 2);
    expect(groupBounds.max.x).toBeCloseTo(4.8, 2);
    expect(groupBounds.min.y).toBeCloseTo(-3.375, 2);
    expect(groupBounds.max.y).toBeCloseTo(3.375, 2);
    expect(groupBounds.min.z).toBeCloseTo(-14.375, 2);
    expect(groupBounds.max.z).toBeCloseTo(14.375, 2);
  });

  it("builds Large Motors End with two opposed Large Angular Motors", () => {
    const submodel = SUBMODELS_CATALOG.find((s) => s.id === "large-motors-end");
    expect(submodel).toBeDefined();
    if (!submodel) return;

    const group = submodel.buildMesh();

    const motors = ["motor-left", "motor-right"].map((name) =>
      group.getObjectByName(name)!
    );
    expect(motors.every(Boolean)).toBe(true);

    group.updateMatrixWorld(true);
    const hubPositions = motors.map((motor) => {
      const pos = new THREE.Vector3(2, 2, 0).applyMatrix4(motor.matrixWorld);
      return [
        Math.round(pos.x) + 0,
        Math.round(pos.y) + 0,
        Math.round(pos.z) + 0,
      ] as const;
    });
    expect(hubPositions).toEqual([
      [2, 0, -11],
      [2, 0, 11],
    ]);

    const turntableBases = group.children.filter(
      (child) => child.name === "turntable-60t-base-18939"
    );
    expect(turntableBases).toHaveLength(2);
    expect(
      turntableBases.map((base) => [
        base.position.x,
        base.position.y,
        base.position.z,
      ])
    ).toEqual([
      [2.5, 0, -11],
      [2.5, 0, 11],
    ]);
    expect(turntableBases[0]?.rotation.z).toBeCloseTo(-Math.PI / 2, 5);
    expect(turntableBases[1]?.rotation.z).toBeCloseTo(-Math.PI / 2, 5);

    expect(submodel.anchors?.outputLeft?.position).toEqual([2, 0, -11]);
    expect(submodel.anchors?.outputRight?.position).toEqual([2, 0, 11]);

    const rearFrame = group.getObjectByName("frame-3x19-67491");
    expect(rearFrame).toBeDefined();
    expect(rearFrame?.position.x).toBeCloseTo(-2, 5);
    expect(rearFrame?.position.y).toBeCloseTo(0, 5);
    expect(rearFrame?.position.z).toBeCloseTo(0, 5);

    const groupBounds = new THREE.Box3().setFromObject(group);
    expect(groupBounds.min.x).toBeCloseTo(-2.5, 2);
    expect(groupBounds.max.x).toBeCloseTo(2.8, 2);
    expect(groupBounds.min.y).toBeCloseTo(-3.375, 2);
    expect(groupBounds.max.y).toBeCloseTo(3.375, 2);
    expect(groupBounds.min.z).toBeCloseTo(-14.375, 2);
    expect(groupBounds.max.z).toBeCloseTo(14.375, 2);
  });

  it("builds Hip with two opposed worm drives, two opposed turntable tops, and anchors", () => {
    const submodel = SUBMODELS_CATALOG.find((s) => s.id === "hip");
    expect(submodel).toBeDefined();
    if (!submodel) return;

    const group = submodel.buildMesh();

    const worms = group.children.filter(
      (child) => child.name === "worm-gear-6l-73763"
    );
    expect(worms).toHaveLength(2);
    expect(worms.map((w) => w.position.x)).toEqual([4.5, -4.5]);
    expect(worms[0]?.rotation.y).toBeCloseTo(0, 5);
    expect(worms[1]?.rotation.y).toBeCloseTo(Math.PI, 5);

    const turntables = group.children.filter(
      (child) => child.name === "turntable-60t-top-18938"
    );
    expect(turntables).toHaveLength(2);
    expect(turntables.map((t) => t.position.x)).toEqual([8.5, -8.5]);
    expect(turntables[0]?.rotation.z).toBeCloseTo(Math.PI / 2, 5);
    expect(turntables[1]?.rotation.z).toBeCloseTo(-Math.PI / 2, 5);

    expect(submodel.anchors?.turntableFront?.position).toEqual([8.5, 0, 0]);
    expect(submodel.anchors?.turntableRear?.position).toEqual([-8.5, 0, 0]);
    expect(submodel.anchors?.centerPivot?.position).toEqual([0, 0, 0]);

    const groupBounds = new THREE.Box3().setFromObject(group);
    expect(groupBounds.min.x).toBeCloseTo(-9.5, 2);
    expect(groupBounds.max.x).toBeCloseTo(9.5, 2);
  });

  it("builds Slider Guide with four thin 1 x 5 liftarms, a 27940 end hub, and an 87082 center pin", () => {
    const submodel = SUBMODELS_CATALOG.find((s) => s.id === "slider-guide");
    expect(submodel).toBeDefined();
    if (!submodel) return;

    const group = submodel.buildMesh();

    const liftarms = group.children.filter(
      (child) => child.name === "liftarm-thin-1x5-11478"
    );
    expect(liftarms).toHaveLength(4);
    expect(liftarms.map((l) => l.position.z)).toEqual([
      -1.25, -0.75, 0.75, 1.25,
    ]);

    const endHub = group.getObjectByName("axle-pin-connector-hub-27940");
    expect(endHub).toBeDefined();
    expect(endHub?.position.x).toBeCloseTo(0, 5);
    expect(endHub?.position.y).toBeCloseTo(-2, 5);
    expect(endHub?.position.z).toBeCloseTo(0, 5);

    const centerPin = group.getObjectByName("pin-3l-center-hole-87082");
    expect(centerPin).toBeDefined();
    expect(centerPin?.position.x).toBeCloseTo(0, 5);
    expect(centerPin?.position.y).toBeCloseTo(-1, 5);
    expect(centerPin?.position.z).toBeCloseTo(0, 5);

    expect(submodel.anchors?.centerHole?.position).toEqual([0, 0, 0]);
    expect(submodel.anchors?.endLeft?.position).toEqual([0, 0, -2]);
    expect(submodel.anchors?.endRight?.position).toEqual([0, 0, 2]);
  });

  it("builds Worm Slider with a centered 7660 slider block", () => {
    const submodel = SUBMODELS_CATALOG.find((s) => s.id === "worm-slider");
    expect(submodel).toBeDefined();
    if (!submodel) return;

    const group = submodel.buildMesh();

    const slider = group.getObjectByName("worm-gear-slider-7660");
    expect(slider).toBeDefined();
    expect(slider?.position.x).toBeCloseTo(0, 5);
    expect(slider?.position.y).toBeCloseTo(0, 5);
    expect(slider?.position.z).toBeCloseTo(0, 5);
    expect(slider?.rotation.x).toBeCloseTo(Math.PI / 2, 5);
    expect(slider?.rotation.z).toBeCloseTo(-Math.PI / 2, 5);

    expect(submodel.anchors?.boreCenter?.position).toEqual([0, 0, 0]);
  });

  it("builds Leg with two 1 x 9 liftarms 3 studs apart, friction pins, and 1L axle pins", () => {
    const submodel = SUBMODELS_CATALOG.find((s) => s.id === "leg-link");
    expect(submodel).toBeDefined();
    if (!submodel) return;

    const group = submodel.buildMesh();

    const liftarms = group.children.filter(
      (child) => child.name === "liftarm-1x9-40490"
    );
    expect(liftarms).toHaveLength(2);
    expect(liftarms.map((l) => l.position.z)).toEqual([-2, 2]);

    const frictionPins = group.children.filter(
      (child) => child.name === "pin-2l-friction-2780"
    );
    expect(frictionPins).toHaveLength(2);
    expect(frictionPins.map((p) => [p.position.x, p.position.z])).toEqual([
      [-4, -1.5],
      [-4, 1.5],
    ]);

    const axlePins = group.children.filter(
      (child) => child.name === "axle-pin-3749"
    );
    expect(axlePins).toHaveLength(2);
    expect(axlePins.map((p) => [p.position.x, p.position.z])).toEqual([
      [4, -1.5],
      [4, 1.5],
    ]);

    expect(submodel.anchors?.frictionPinEnd?.position).toEqual([-4, 0, 0]);
    expect(submodel.anchors?.axlePinEnd?.position).toEqual([4, 0, 0]);
  });

  it("builds Foot with horizontal 58090 tire, stacked 3482 wheels, 98585 and 39793 blocks, 3L axle, two friction pins, and upward 8L slider axle", () => {
    const submodel = SUBMODELS_CATALOG.find((s) => s.id === "foot");
    expect(submodel).toBeDefined();
    if (!submodel) return;

    const group = submodel.buildMesh();

    const tire = group.getObjectByName("tire-30x14-58090");
    const wheels = group.children.filter(
      (child) => child.name === "wheel-17x8-3482"
    );
    expect(tire).toBeDefined();
    expect(wheels).toHaveLength(2);
    expect(tire?.position.y).toBeCloseTo(-4.25, 5);
    expect(tire?.rotation.x).toBeCloseTo(0, 5);
    expect(wheels.map((w) => w.position.y)).toEqual([-4.25, -3.25]);
    for (const wheel of wheels) {
      expect(wheel.rotation.x).toBeCloseTo(0, 5);
    }

    const roundBlock = group.getObjectByName("connector-block-round-3x3-98585");
    const topBlock = group.getObjectByName("connector-block-3x3-39793");
    expect(roundBlock?.position.y).toBeCloseTo(-2.25, 5);
    expect(topBlock?.position.y).toBeCloseTo(-1.25, 5);

    const axle = group.getObjectByName("axle-3l-4519");
    expect(axle?.position.y).toBeCloseTo(-3.25, 5);
    expect(axle?.rotation.z).toBeCloseTo(Math.PI / 2, 5);

    const frictionPins = group.children.filter(
      (child) => child.name === "pin-2l-friction-2780"
    );
    expect(frictionPins).toHaveLength(2);
    expect(
      frictionPins.map((p) => [p.position.x, p.position.y, p.position.z])
    ).toEqual([
      [-1, -1.75, 0],
      [1, -1.75, 0],
    ]);

    const sliderAxle = group.getObjectByName("axle-8l-stop-55013");
    expect(sliderAxle).toBeDefined();
    expect(sliderAxle?.position.y).toBeCloseTo(2.25, 5);
    expect(sliderAxle?.rotation.z).toBeCloseTo(Math.PI / 2, 5);

    expect(submodel.anchors?.topCenter?.position).toEqual([0, -1.25, 0]);
    expect(submodel.anchors?.groundContact?.position).toEqual([0, -5.125, 0]);
    expect(submodel.anchors?.sliderTip?.position).toEqual([0, 6.25, 0]);
  });

  it("computes rounded bounding-box dimensions and assembly usage for every submodel", () => {
    const frontHub = SUBMODELS_CATALOG.find((s) => s.id === "front-hub")!;
    expect(getSubmodelDimensions(frontHub)).toEqual([11, 6, 13]);
    expect(getSubmodelUsage(QUADRUPED_ASSEMBLY, "front-hub")).toEqual({
      section: "chassis",
      count: 1,
    });
    expect(getSubmodelUsage(QUADRUPED_ASSEMBLY, "medium-motor")).toEqual({
      section: "chassis",
      count: 4,
    });
    expect(getSubmodelUsage(QUADRUPED_ASSEMBLY, "hip")).toEqual({
      section: "leg",
      count: 4,
    });
    expect(getSubmodelUsage(QUADRUPED_ASSEMBLY, "worm-slider")).toEqual({
      section: "leg",
      count: 8,
    });
    expect(getSubmodelUsage(QUADRUPED_ASSEMBLY, "leg-link")).toEqual({
      section: "leg",
      count: 8,
    });
    expect(getSubmodelUsage(QUADRUPED_ASSEMBLY, "unknown")).toBeNull();
  });
});
