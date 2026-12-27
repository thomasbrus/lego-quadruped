import * as THREE from "three";
import { describe, expect, it } from "vitest";

import {
  AXLE_SPAN_STUDS,
  LEGO_COLORS,
  PARTS_CATALOG,
  createAxle3LGroup,
  createAxle4LGroup,
  createAxleGroup,
  createFrame3x19Group,
  createFrame5x11Group,
  createFrame7x11Group,
  createGear12TGroup,
  createGear20TGroup,
  createLargeAngularMotorGroup,
  createMediumAngularMotorGroup,
  createRobotInventorHubGroup,
  createSpikePrimeHubGroup,
  createTurntable60TBaseGroup,
  createTurntable60TTopGroup,
  createWormGear6LGroup,
  createWormGearSliderGroup,
} from "@/parts";

describe("parts schematic models", () => {
  it("lists all fifteen parts in the catalog", () => {
    expect(PARTS_CATALOG.map((p) => p.partNumber)).toEqual([
      "69779",
      "69778",
      "88017",
      "88018",
      "45601",
      "51515",
      "18938",
      "18939",
      "73763",
      "7660",
      "3705",
      "4519",
      "64178",
      "39794",
      "67491",
    ]);
  });

  it("maps LEGO colors to Tailwind schematic equivalents", () => {
    expect(LEGO_COLORS.white.bricklinkId).toBe(1);
    expect(LEGO_COLORS.lightBluishGray.bricklinkId).toBe(86);
    expect(LEGO_COLORS.darkBluishGray.bricklinkId).toBe(85);
  });

  it("models the 20-tooth gear (69779) to standard ~2.7 studs outer diameter and 1 stud thickness", () => {
    const group = createGear20TGroup();
    const size = new THREE.Box3()
      .setFromObject(group)
      .getSize(new THREE.Vector3());

    expect(size.x).toBeGreaterThan(2.6);
    expect(size.x).toBeLessThan(2.85);
    expect(size.y).toBeGreaterThan(2.6);
    expect(size.y).toBeLessThan(2.85);
    expect(size.z).toBeCloseTo(1.0, 2);
  });

  it("models the 12-tooth gear (69778) to standard ~1.7 studs outer diameter and 1 stud thickness", () => {
    const group = createGear12TGroup();
    const size = new THREE.Box3()
      .setFromObject(group)
      .getSize(new THREE.Vector3());

    expect(size.x).toBeGreaterThan(1.6);
    expect(size.x).toBeLessThan(1.85);
    expect(size.y).toBeGreaterThan(1.6);
    expect(size.y).toBeLessThan(1.85);
    expect(size.z).toBeCloseTo(1.0, 2);
  });

  it("models the Large Angular Motor (88017) as a 9 x 4 x 5 stud envelope with an on-grid output hub", () => {
    const group = createLargeAngularMotorGroup();
    const size = new THREE.Box3()
      .setFromObject(group)
      .getSize(new THREE.Vector3());

    expect(size.x).toBeCloseTo(9.0, 2);
    expect(size.y).toBeCloseTo(4.0, 2);
    expect(size.z).toBeCloseTo(5.0, 2);

    // Child 0 is the housing box, child 1 is the 3-stud output cylinder
    const outputHub = group.children[1];
    expect(outputHub?.position.x).toBe(2);
    expect(outputHub?.position.z).toBe(0);
  });

  it("models the Medium Angular Motor (88018) as a 7 x 4 x 3 stud envelope", () => {
    const group = createMediumAngularMotorGroup();
    const size = new THREE.Box3()
      .setFromObject(group)
      .getSize(new THREE.Vector3());

    expect(size.x).toBeCloseTo(7.0, 2);
    expect(size.y).toBeCloseTo(4.0, 2);
    expect(size.z).toBeCloseTo(3.0, 2);
  });

  it("models both SPIKE Prime (45601) and Robot Inventor (51515) hubs to 11 x 4 x 7 studs (3-stud colored lower + 1-stud white upper)", () => {
    for (const group of [
      createSpikePrimeHubGroup(),
      createRobotInventorHubGroup(),
    ]) {
      const size = new THREE.Box3()
        .setFromObject(group)
        .getSize(new THREE.Vector3());

      expect(size.x).toBeCloseTo(11.0, 2);
      expect(size.y).toBeCloseTo(4.0, 1);
      expect(size.z).toBeCloseTo(7.0, 2);

      const bottomSize = new THREE.Box3()
        .setFromObject(group.children[0]!)
        .getSize(new THREE.Vector3());
      const topSize = new THREE.Box3()
        .setFromObject(group.children[1]!)
        .getSize(new THREE.Vector3());

      expect(bottomSize.y).toBeCloseTo(3.0, 2);
      expect(topSize.y).toBeCloseTo(1.0, 2);
    }
  });

  it("models the 60T turntable top (18938) and base (18939) to standard stud sizes", () => {
    const topSize = new THREE.Box3()
      .setFromObject(createTurntable60TTopGroup())
      .getSize(new THREE.Vector3());
    expect(topSize.x).toBeGreaterThan(7.5);
    expect(topSize.x).toBeLessThan(7.9);
    expect(topSize.y).toBeCloseTo(1.5, 2);
    expect(topSize.z).toBeGreaterThan(7.5);
    expect(topSize.z).toBeLessThan(7.9);

    const baseSize = new THREE.Box3()
      .setFromObject(createTurntable60TBaseGroup())
      .getSize(new THREE.Vector3());
    expect(baseSize.x).toBeCloseTo(6.75, 1);
    expect(baseSize.y).toBeCloseTo(1.3, 2);
    expect(baseSize.z).toBeCloseTo(6.75, 1);
  });

  it("models the 6L worm screw (73763) and slider block (7660) to standard stud sizes", () => {
    const wormGroup = createWormGear6LGroup();
    const wormSize = new THREE.Box3()
      .setFromObject(wormGroup)
      .getSize(new THREE.Vector3());
    expect(wormSize.x).toBeCloseTo(6.0, 1);
    expect(wormSize.y).toBeCloseTo(2.0, 1);
    expect(wormSize.z).toBeCloseTo(2.0, 1);
    expect(wormGroup.userData.gridOffset).toEqual({ x: 0.5, z: 0 });

    const sliderSize = new THREE.Box3()
      .setFromObject(createWormGearSliderGroup())
      .getSize(new THREE.Vector3());
    expect(sliderSize.x).toBeCloseTo(5.0, 1);
    expect(sliderSize.y).toBeCloseTo(2.5, 1);
    expect(sliderSize.z).toBeCloseTo(1.0, 2);
  });

  it("models the black 4L (3705) and yellow 3L (4519) Technic axles and supports arbitrary lengths via the base axle builder", () => {
    const axle4L = createAxle4LGroup();
    const axle4LSize = new THREE.Box3()
      .setFromObject(axle4L)
      .getSize(new THREE.Vector3());
    expect(axle4LSize.x).toBeCloseTo(4.0, 2);
    expect(axle4LSize.y).toBeCloseTo(AXLE_SPAN_STUDS, 2);
    expect(axle4LSize.z).toBeCloseTo(AXLE_SPAN_STUDS, 2);
    expect(axle4L.userData.gridOffset).toEqual({ x: 0.5, z: 0 });

    const axle3L = createAxle3LGroup();
    const axle3LSize = new THREE.Box3()
      .setFromObject(axle3L)
      .getSize(new THREE.Vector3());
    expect(axle3LSize.x).toBeCloseTo(3.0, 2);
    expect(axle3LSize.y).toBeCloseTo(AXLE_SPAN_STUDS, 2);
    expect(axle3LSize.z).toBeCloseTo(AXLE_SPAN_STUDS, 2);
    expect(axle3L.userData.gridOffset).toEqual({ x: 0, z: 0 });
    const axle3LMesh = axle3L.children[0] as THREE.Mesh;
    const axle3LMaterial = axle3LMesh.material as THREE.MeshStandardMaterial;
    expect(axle3LMaterial.color.getHex()).toBe(LEGO_COLORS.yellow.fill);

    const axle6L = createAxleGroup({ length: 6, color: "black" });
    const axle6LSize = new THREE.Box3()
      .setFromObject(axle6L)
      .getSize(new THREE.Vector3());
    expect(axle6LSize.x).toBeCloseTo(6.0, 2);
    expect(axle6L.userData.gridOffset).toEqual({ x: 0.5, z: 0 });
  });

  it("models the 5 x 11 (64178), 7 x 11 (39794), and 3 x 19 (67491) open center frames to standard stud sizes", () => {
    const frame5x11 = createFrame5x11Group();
    const frame5x11Size = new THREE.Box3()
      .setFromObject(frame5x11)
      .getSize(new THREE.Vector3());
    expect(frame5x11Size.x).toBeCloseTo(11.0, 2);
    expect(frame5x11Size.y).toBeCloseTo(1.0, 2);
    expect(frame5x11Size.z).toBeCloseTo(5.0, 2);
    const frame5x11Mesh = frame5x11.children[0] as THREE.Mesh;
    const frame5x11Material =
      frame5x11Mesh.material as THREE.MeshStandardMaterial;
    expect(frame5x11Material.color.getHex()).toBe(
      LEGO_COLORS.lightBluishGray.fill
    );

    const frame7x11 = createFrame7x11Group();
    const frame7x11Size = new THREE.Box3()
      .setFromObject(frame7x11)
      .getSize(new THREE.Vector3());
    expect(frame7x11Size.x).toBeCloseTo(11.0, 2);
    expect(frame7x11Size.y).toBeCloseTo(1.0, 2);
    expect(frame7x11Size.z).toBeCloseTo(7.0, 2);
    const frame7x11Mesh = frame7x11.children[0] as THREE.Mesh;
    const frame7x11Material =
      frame7x11Mesh.material as THREE.MeshStandardMaterial;
    expect(frame7x11Material.color.getHex()).toBe(LEGO_COLORS.black.fill);

    const frame3x19 = createFrame3x19Group();
    const frame3x19Size = new THREE.Box3()
      .setFromObject(frame3x19)
      .getSize(new THREE.Vector3());
    expect(frame3x19Size.x).toBeCloseTo(19.0, 2);
    expect(frame3x19Size.y).toBeCloseTo(1.0, 2);
    expect(frame3x19Size.z).toBeCloseTo(3.0, 2);
    const frame3x19Mesh = frame3x19.children[0] as THREE.Mesh;
    const frame3x19Material =
      frame3x19Mesh.material as THREE.MeshStandardMaterial;
    expect(frame3x19Material.color.getHex()).toBe(
      LEGO_COLORS.darkBluishGray.fill
    );
  });
});
