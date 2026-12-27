import * as THREE from "three";
import { describe, expect, it } from "vitest";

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
  });

  it("builds Medium Motor with a 13 x 5 x 7 frame and centered Medium Angular Motor", () => {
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
    expect(motor?.position.x).toBeCloseTo(0, 5);
    expect(motor?.position.y).toBeCloseTo(0, 5);
    expect(motor?.position.z).toBeCloseTo(0, 5);
  });
});
