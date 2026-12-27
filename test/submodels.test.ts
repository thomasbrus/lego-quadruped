import * as THREE from "three";
import { describe, expect, it } from "vitest";

import {
  computeGridAlignedOffset,
  getGridAxisOffsets,
} from "@/components/parts/part-preview-scene";
import { createSubmodelGroup, SUBMODELS_CATALOG } from "@/submodels";

describe("submodel builder", () => {
  it("builds a translucent frame matching the declared stud dimensions", () => {
    const group = createSubmodelGroup(
      "test-hub-submodel",
      { x: 13, y: 6, z: 9 },
      [{ partId: "45601", position: [0, 0, 0] }]
    );

    const size = new THREE.Box3()
      .setFromObject(group)
      .getSize(new THREE.Vector3());

    expect(size.x).toBeCloseTo(13, 2);
    expect(size.y).toBeCloseTo(6, 2);
    expect(size.z).toBeCloseTo(9, 2);

    const frame = group.getObjectByName("submodel-frame");
    expect(frame).toBeDefined();
    expect(frame?.userData.isFrame).toBe(true);
  });

  it("positions and rotates child parts relative to the submodel center", () => {
    const group = createSubmodelGroup(
      "test-motor-submodel",
      { x: 12, y: 8, z: 8 },
      [
        {
          partId: "88017",
          position: [1, -1, 0.5],
          rotationDeg: [0, 90, 0],
        },
      ]
    );

    // Child 0 is the frame, child 1 is the placed motor
    const motor = group.children[1];
    expect(motor).toBeDefined();
    if (!motor) return;
    expect(motor.position.x).toBeCloseTo(1, 5);
    expect(motor.position.y).toBeCloseTo(-1, 5);
    expect(motor.position.z).toBeCloseTo(0.5, 5);
    expect(motor.rotation.y).toBeCloseTo(Math.PI / 2, 5);
  });

  it("throws when referencing an unknown part ID", () => {
    expect(() =>
      createSubmodelGroup("invalid", { x: 4, y: 4, z: 4 }, [
        { partId: "does-not-exist", position: [0, 0, 0] },
      ])
    ).toThrow(/Unknown partId/);
  });

  it("tags even-dimensioned axes with a 0.5 stud grid offset so hole centers align with grid lines", () => {
    const oddGroup = createSubmodelGroup("odd", { x: 13, y: 6, z: 11 }, []);
    expect(oddGroup.userData.gridOffset).toEqual({ x: 0, z: 0 });

    const mixedGroup = createSubmodelGroup("mixed", { x: 12, y: 6, z: 11 }, []);
    expect(mixedGroup.userData.gridOffset).toEqual({ x: 0.5, z: 0 });

    const evenGroup = createSubmodelGroup("even", { x: 12, y: 6, z: 10 }, []);
    expect(evenGroup.userData.gridOffset).toEqual({ x: 0.5, z: 0.5 });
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
  it("builds Front Hub with a 13 x 6 x 11 frame and top-aligned Robot Inventor Hub", () => {
    const frontHub = SUBMODELS_CATALOG.find((s) => s.id === "front-hub");
    expect(frontHub).toBeDefined();
    if (!frontHub) return;

    const group = frontHub.buildMesh();
    const frame = group.getObjectByName("submodel-frame");
    expect(frame).toBeDefined();
    if (!frame) return;

    const size = new THREE.Box3()
      .setFromObject(frame)
      .getSize(new THREE.Vector3());

    expect(size.x).toBeCloseTo(13, 2);
    expect(size.y).toBeCloseTo(6, 2);
    expect(size.z).toBeCloseTo(11, 2);

    const hub = group.getObjectByName("robot-inventor-hub-51515");
    expect(hub).toBeDefined();
    expect(hub?.position.x).toBeCloseTo(0, 5);
    expect(hub?.position.y).toBeCloseTo(1, 5);
    expect(hub?.position.z).toBeCloseTo(0, 5);

    expect(group.getObjectByName("frame-5x11-64178")).toBeDefined();
  });

  it("builds Rear Hub with a 13 x 6 x 11 frame and top-aligned SPIKE Prime Hub", () => {
    const rearHub = SUBMODELS_CATALOG.find((s) => s.id === "rear-hub");
    expect(rearHub).toBeDefined();
    if (!rearHub) return;

    const group = rearHub.buildMesh();
    const frame = group.getObjectByName("submodel-frame");
    expect(frame).toBeDefined();
    if (!frame) return;

    const size = new THREE.Box3()
      .setFromObject(frame)
      .getSize(new THREE.Vector3());

    expect(size.x).toBeCloseTo(13, 2);
    expect(size.y).toBeCloseTo(6, 2);
    expect(size.z).toBeCloseTo(11, 2);

    const hub = group.getObjectByName("spike-prime-hub-45601");
    expect(hub).toBeDefined();
    expect(hub?.position.x).toBeCloseTo(0, 5);
    expect(hub?.position.y).toBeCloseTo(1, 5);
    expect(hub?.position.z).toBeCloseTo(0, 5);

    expect(group.getObjectByName("frame-5x11-64178")).toBeDefined();
  });

  it("builds Medium Motor with a 13 x 5 x 7 frame and positioned Medium Angular Motor", () => {
    const mediumMotor = SUBMODELS_CATALOG.find((s) => s.id === "medium-motor");
    expect(mediumMotor).toBeDefined();
    if (!mediumMotor) return;

    const group = mediumMotor.buildMesh();
    const frame = group.getObjectByName("submodel-frame");
    expect(frame).toBeDefined();
    if (!frame) return;

    const size = new THREE.Box3()
      .setFromObject(frame)
      .getSize(new THREE.Vector3());

    expect(size.x).toBeCloseTo(13, 2);
    expect(size.y).toBeCloseTo(5, 2);
    expect(size.z).toBeCloseTo(7, 2);

    const motor = group.getObjectByName("medium-angular-motor-88018");
    expect(motor).toBeDefined();
    expect(motor?.position.x).toBeCloseTo(-2, 5);
    expect(motor?.position.y).toBeCloseTo(0, 5);
    expect(motor?.position.z).toBeCloseTo(-1, 5);
    expect(motor?.rotation.x).toBeCloseTo(Math.PI / 2, 5);
    expect(motor?.rotation.y).toBeCloseTo(Math.PI, 5);
    expect(motor?.rotation.z).toBeCloseTo(0, 5);

    // Output cylinder starts at (+2, +2, 0); after rotation it is (-2, 0, +2), then offset by (-2, 0, -1) to (-4, 0, 1).
    group.updateMatrixWorld(true);
    const outputHubWorldPos = new THREE.Vector3(2, 2, 0).applyMatrix4(
      motor!.matrixWorld
    );
    expect(outputHubWorldPos.x).toBeCloseTo(-4, 5);
    expect(outputHubWorldPos.y).toBeCloseTo(0, 5);
    expect(outputHubWorldPos.z).toBeCloseTo(1, 5);

    expect(group.getObjectByName("gear-20t-69779")).toBeDefined();
    expect(group.getObjectByName("gear-12t-69778")).toBeDefined();
    expect(group.getObjectByName("axle-3l-4519")).toBeDefined();
    expect(group.getObjectByName("frame-7x11-39794")).toBeDefined();
  });

  it("builds Large Motors Middle with a 25 x 5 x 9 frame and four opposed, mirrored Large Angular Motors", () => {
    const submodel = SUBMODELS_CATALOG.find(
      (s) => s.id === "large-motors-middle"
    );
    expect(submodel).toBeDefined();
    if (!submodel) return;

    const group = submodel.buildMesh();
    const frame = group.getObjectByName("submodel-frame");
    expect(frame).toBeDefined();
    if (!frame) return;

    const size = new THREE.Box3()
      .setFromObject(frame)
      .getSize(new THREE.Vector3());

    expect(size.x).toBeCloseTo(25, 2);
    expect(size.y).toBeCloseTo(5, 2);
    expect(size.z).toBeCloseTo(9, 2);

    const motors = group.children.filter(
      (child) => child.name === "large-angular-motor-88017"
    );
    expect(motors).toHaveLength(4);

    group.updateMatrixWorld(true);
    const hubPositions = motors.map((motor) => {
      const pos = new THREE.Vector3(2, 2, 0).applyMatrix4(motor.matrixWorld);
      return [Math.round(pos.x), Math.round(pos.y), Math.round(pos.z)] as const;
    });
    expect(hubPositions).toEqual([
      [10, 0, 4],
      [-10, 0, 4],
      [10, 0, -4],
      [-10, 0, -4],
    ]);

    const centerFrame = group.getObjectByName("frame-3x19-67491");
    expect(centerFrame).toBeDefined();
    expect(centerFrame?.position.x).toBeCloseTo(0, 5);
    expect(centerFrame?.position.y).toBeCloseTo(0, 5);
    expect(centerFrame?.position.z).toBeCloseTo(0, 5);

    const groupBounds = new THREE.Box3().setFromObject(group);
    expect(groupBounds.min.x).toBeCloseTo(-12.5, 2);
    expect(groupBounds.max.x).toBeCloseTo(12.5, 2);
    expect(groupBounds.min.y).toBeCloseTo(-2.5, 2);
    expect(groupBounds.max.y).toBeCloseTo(2.5, 2);
    expect(groupBounds.min.z).toBeCloseTo(-4.5, 2);
    expect(groupBounds.max.z).toBeCloseTo(4.5, 2);
  });

  it("builds Large Motors End with a 25 x 5 x 5 frame and two opposed Large Angular Motors", () => {
    const submodel = SUBMODELS_CATALOG.find((s) => s.id === "large-motors-end");
    expect(submodel).toBeDefined();
    if (!submodel) return;

    const group = submodel.buildMesh();
    const frame = group.getObjectByName("submodel-frame");
    expect(frame).toBeDefined();
    if (!frame) return;

    const size = new THREE.Box3()
      .setFromObject(frame)
      .getSize(new THREE.Vector3());

    expect(size.x).toBeCloseTo(25, 2);
    expect(size.y).toBeCloseTo(5, 2);
    expect(size.z).toBeCloseTo(5, 2);

    const motors = group.children.filter(
      (child) => child.name === "large-angular-motor-88017"
    );
    expect(motors).toHaveLength(2);

    group.updateMatrixWorld(true);
    const hubPositions = motors.map((motor) => {
      const pos = new THREE.Vector3(2, 2, 0).applyMatrix4(motor.matrixWorld);
      return [Math.round(pos.x), Math.round(pos.y), Math.round(pos.z)] as const;
    });
    expect(hubPositions).toEqual([
      [10, 0, 2],
      [-10, 0, 2],
    ]);

    const rearFrame = group.getObjectByName("frame-3x19-67491");
    expect(rearFrame).toBeDefined();
    expect(rearFrame?.position.x).toBeCloseTo(0, 5);
    expect(rearFrame?.position.y).toBeCloseTo(0, 5);
    expect(rearFrame?.position.z).toBeCloseTo(-2, 5);

    const groupBounds = new THREE.Box3().setFromObject(group);
    expect(groupBounds.min.x).toBeCloseTo(-12.5, 2);
    expect(groupBounds.max.x).toBeCloseTo(12.5, 2);
    expect(groupBounds.min.y).toBeCloseTo(-2.5, 2);
    expect(groupBounds.max.y).toBeCloseTo(2.5, 2);
    expect(groupBounds.min.z).toBeCloseTo(-2.5, 2);
    expect(groupBounds.max.z).toBeCloseTo(2.5, 2);
  });

  it("builds Hip with a 19 x 7 x 7 frame, two opposed worm drives, two opposed turntable tops, and anchors", () => {
    const submodel = SUBMODELS_CATALOG.find((s) => s.id === "hip");
    expect(submodel).toBeDefined();
    if (!submodel) return;

    const group = submodel.buildMesh();
    const frame = group.getObjectByName("submodel-frame");
    expect(frame).toBeDefined();
    if (!frame) return;

    const size = new THREE.Box3()
      .setFromObject(frame)
      .getSize(new THREE.Vector3());

    expect(size.x).toBeCloseTo(19, 2);
    expect(size.y).toBeCloseTo(7, 2);
    expect(size.z).toBeCloseTo(7, 2);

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

  it("builds Worm Slider with a 1 x 3 x 5 frame and centered 7660 slider block", () => {
    const submodel = SUBMODELS_CATALOG.find((s) => s.id === "worm-slider");
    expect(submodel).toBeDefined();
    if (!submodel) return;

    const group = submodel.buildMesh();
    const frame = group.getObjectByName("submodel-frame");
    expect(frame).toBeDefined();
    if (!frame) return;

    const size = new THREE.Box3()
      .setFromObject(frame)
      .getSize(new THREE.Vector3());

    expect(size.x).toBeCloseTo(1, 2);
    expect(size.y).toBeCloseTo(3, 2);
    expect(size.z).toBeCloseTo(5, 2);

    const slider = group.getObjectByName("worm-gear-slider-7660");
    expect(slider).toBeDefined();
    expect(slider?.position.x).toBeCloseTo(0, 5);
    expect(slider?.position.y).toBeCloseTo(0, 5);
    expect(slider?.position.z).toBeCloseTo(0, 5);
    expect(slider?.rotation.y).toBeCloseTo(Math.PI / 2, 5);

    expect(submodel.anchors?.boreCenter?.position).toEqual([0, 0, 0]);
  });
});
