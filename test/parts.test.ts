import * as THREE from "three";
import { describe, expect, it } from "vitest";

import { getAxisArrowMetrics } from "@/components/parts/axis-arrows";
import { computePreviewCameraDistance } from "@/components/parts/part-preview-scene";
import {
  AXLE_SPAN_STUDS,
  LEGO_COLORS,
  PARTS_CATALOG,
  getPartById,
  createAxle3LGroup,
  createAxle4LGroup,
  createAxle8LWithStopGroup,
  createAxleGroup,
  createAxlePinConnectorHub2AxlesGroup,
  createAxlePinGroup,
  createConnectorBlock3x3Group,
  createConnectorBlockRound3x3Group,
  createFrame3x19Group,
  createFrame5x11Group,
  createFrame7x11Group,
  createGear12TGroup,
  createGear20TGroup,
  createLargeAngularMotorGroup,
  createLiftarm1x9Group,
  createLiftarmGroup,
  createLiftarmThin1x5Group,
  createMediumAngularMotorGroup,
  createPin2LFrictionGroup,
  createPin3LCenterHoleGroup,
  createRobotInventorHubGroup,
  createSpikePrimeHubGroup,
  createTire43x28Group,
  createTurntable60TBaseGroup,
  createTurntable60TTopGroup,
  createWheel43x28Group,
  createWormGear6LGroup,
  createWormGearSliderGroup,
} from "@/parts";

describe("parts schematic models", () => {
  it("lists all twenty-six parts in the catalog", () => {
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
      "3749",
      "2780",
      "39793",
      "40490",
      "6579",
      "6580",
      "98585",
      "55013",
      "87082",
      "27940",
      "11478",
    ]);
    expect(getPartById("69779")?.partNumber).toBe("69779");
    expect(getPartById("does-not-exist")).toBeUndefined();
  });

  it("maps LEGO colors to Tailwind schematic equivalents", () => {
    expect(LEGO_COLORS.white.bricklinkId).toBe(1);
    expect(LEGO_COLORS.red.bricklinkId).toBe(5);
    expect(LEGO_COLORS.lightGray.bricklinkId).toBe(9);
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
    expect(size.y).toBeCloseTo(1.0, 2);
    expect(size.z).toBeGreaterThan(2.6);
    expect(size.z).toBeLessThan(2.85);
  });

  it("models the 12-tooth gear (69778) to standard ~1.7 studs outer diameter and 1 stud thickness", () => {
    const group = createGear12TGroup();
    const size = new THREE.Box3()
      .setFromObject(group)
      .getSize(new THREE.Vector3());

    expect(size.x).toBeGreaterThan(1.6);
    expect(size.x).toBeLessThan(1.85);
    expect(size.y).toBeCloseTo(1.0, 2);
    expect(size.z).toBeGreaterThan(1.6);
    expect(size.z).toBeLessThan(1.85);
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
    expect(topSize.y).toBeCloseTo(2.0, 2);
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
    expect(sliderSize.y).toBeCloseTo(1.0, 2);
    expect(sliderSize.z).toBeCloseTo(2.5, 1);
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

  it("models the light gray axle pin (3749) and black 2L friction pin (2780) to 2-stud lengths", () => {
    const axlePin = createAxlePinGroup();
    const axlePinSize = new THREE.Box3()
      .setFromObject(axlePin)
      .getSize(new THREE.Vector3());
    expect(axlePinSize.x).toBeCloseTo(2.0, 2);
    expect(axlePinSize.y).toBeCloseTo(0.74, 2);
    expect(axlePinSize.z).toBeCloseTo(0.74, 2);
    expect(axlePin.userData.gridOffset).toEqual({ x: 0.5, z: 0 });
    const axlePinMesh = axlePin.children[0] as THREE.Mesh;
    const axlePinMaterial = axlePinMesh.material as THREE.MeshStandardMaterial;
    expect(axlePinMaterial.color.getHex()).toBe(LEGO_COLORS.lightGray.fill);

    const frictionPin = createPin2LFrictionGroup();
    const frictionPinSize = new THREE.Box3()
      .setFromObject(frictionPin)
      .getSize(new THREE.Vector3());
    expect(frictionPinSize.x).toBeCloseTo(2.0, 2);
    expect(frictionPinSize.y).toBeCloseTo(0.74, 2);
    expect(frictionPinSize.z).toBeCloseTo(0.74, 2);
    expect(frictionPin.userData.gridOffset).toEqual({ x: 0.5, z: 0 });
    const frictionPinMesh = frictionPin.children[0] as THREE.Mesh;
    const frictionPinMaterial =
      frictionPinMesh.material as THREE.MeshStandardMaterial;
    expect(frictionPinMaterial.color.getHex()).toBe(LEGO_COLORS.black.fill);
  });

  it("models the dark bluish gray 1 x 3 x 3 pin connector block (39793) to a 3 x 1 x 3 stud envelope", () => {
    const block = createConnectorBlock3x3Group();
    const size = new THREE.Box3()
      .setFromObject(block)
      .getSize(new THREE.Vector3());

    expect(size.x).toBeCloseTo(3.0, 2);
    expect(size.y).toBeCloseTo(1.0, 2);
    expect(size.z).toBeCloseTo(3.0, 2);
    expect(block.children).toHaveLength(5);

    const mesh = block.children[0] as THREE.Mesh;
    const material = mesh.material as THREE.MeshStandardMaterial;
    expect(material.color.getHex()).toBe(LEGO_COLORS.darkBluishGray.fill);
  });

  it("models the dark bluish gray 1 x 9 thick liftarm (40490) and supports arbitrary lengths via the base liftarm builder", () => {
    const liftarm1x9 = createLiftarm1x9Group();
    const size = new THREE.Box3()
      .setFromObject(liftarm1x9)
      .getSize(new THREE.Vector3());

    expect(size.x).toBeCloseTo(9.0, 2);
    expect(size.y).toBeCloseTo(1.0, 2);
    expect(size.z).toBeCloseTo(1.0, 2);
    expect(liftarm1x9.userData.gridOffset).toEqual({ x: 0, z: 0 });

    const mesh = liftarm1x9.children[0] as THREE.Mesh;
    const material = mesh.material as THREE.MeshStandardMaterial;
    expect(material.color.getHex()).toBe(LEGO_COLORS.darkBluishGray.fill);

    const liftarm1x6 = createLiftarmGroup({ length: 6 });
    const size6 = new THREE.Box3()
      .setFromObject(liftarm1x6)
      .getSize(new THREE.Vector3());
    expect(size6.x).toBeCloseTo(6.0, 2);
    expect(liftarm1x6.userData.gridOffset).toEqual({ x: 0.5, z: 0 });
  });

  it("models the black 43.2 x 28 balloon tire (6579) and matching yellow wheel rim (6580)", () => {
    const tire = createTire43x28Group();
    const tireSize = new THREE.Box3()
      .setFromObject(tire)
      .getSize(new THREE.Vector3());

    expect(tireSize.x).toBeCloseTo(5.4, 2);
    expect(tireSize.y).toBeCloseTo(3.5, 2);
    expect(tireSize.z).toBeCloseTo(5.4, 2);

    const tireMat = (tire.children[0] as THREE.Mesh)
      .material as THREE.MeshStandardMaterial;
    expect(tireMat.color.getHex()).toBe(LEGO_COLORS.black.fill);

    const wheel = createWheel43x28Group();
    const wheelSize = new THREE.Box3()
      .setFromObject(wheel)
      .getSize(new THREE.Vector3());

    expect(wheelSize.x).toBeCloseTo(3.8, 2);
    expect(wheelSize.y).toBeCloseTo(3.5, 2);
    expect(wheelSize.z).toBeCloseTo(3.8, 2);
    expect(wheelSize.x).toBeLessThan(tireSize.x);

    const wheelMat = (wheel.children[0] as THREE.Mesh)
      .material as THREE.MeshStandardMaterial;
    expect(wheelMat.color.getHex()).toBe(LEGO_COLORS.yellow.fill);
  });

  it("models the black 3 x 3 round pin/axle connector block (98585) to a 3 x 1 x 3 stud envelope", () => {
    const block = createConnectorBlockRound3x3Group();
    const size = new THREE.Box3()
      .setFromObject(block)
      .getSize(new THREE.Vector3());

    expect(size.x).toBeCloseTo(3.0, 2);
    expect(size.y).toBeCloseTo(1.0, 2);
    expect(size.z).toBeCloseTo(3.0, 2);

    const mesh = block.children[0] as THREE.Mesh;
    const material = mesh.material as THREE.MeshStandardMaterial;
    expect(material.color.getHex()).toBe(LEGO_COLORS.black.fill);
  });

  it("models the dark bluish gray 8L axle with stop (55013) to an 8-stud length with a stop cap at -X", () => {
    const axle = createAxle8LWithStopGroup();
    const box = new THREE.Box3().setFromObject(axle);
    const size = box.getSize(new THREE.Vector3());

    expect(size.x).toBeCloseTo(8.0, 2);
    expect(size.y).toBeCloseTo(0.72, 2);
    expect(size.z).toBeCloseTo(0.72, 2);
    expect(box.min.x).toBeCloseTo(-4.0, 2);
    expect(box.max.x).toBeCloseTo(4.0, 2);
    expect(axle.userData.gridOffset).toEqual({ x: 0.5, z: 0 });

    const material = (axle.children[0] as THREE.Mesh)
      .material as THREE.MeshStandardMaterial;
    expect(material.color.getHex()).toBe(LEGO_COLORS.darkBluishGray.fill);
  });

  it("models the red 3L friction pin with center pin hole (87082) to a 3 x 1 x 1 stud envelope", () => {
    const pin = createPin3LCenterHoleGroup();
    const size = new THREE.Box3()
      .setFromObject(pin)
      .getSize(new THREE.Vector3());

    expect(size.x).toBeCloseTo(3.0, 2);
    expect(size.y).toBeCloseTo(1.0, 2);
    expect(size.z).toBeCloseTo(1.0, 2);
    expect(pin.userData.gridOffset).toEqual({ x: 0, z: 0 });

    const material = (pin.children[0] as THREE.Mesh)
      .material as THREE.MeshStandardMaterial;
    expect(material.color.getHex()).toBe(LEGO_COLORS.red.fill);
  });

  it("models the dark bluish gray 2-axle pin connector hub (27940) to a 3 x 1 x 1 stud envelope", () => {
    const hub = createAxlePinConnectorHub2AxlesGroup();
    const size = new THREE.Box3()
      .setFromObject(hub)
      .getSize(new THREE.Vector3());

    expect(size.x).toBeCloseTo(3.0, 2);
    expect(size.y).toBeCloseTo(1.0, 2);
    expect(size.z).toBeCloseTo(1.0, 2);
    expect(hub.userData.gridOffset).toEqual({ x: 0, z: 0 });

    const material = (hub.children[0] as THREE.Mesh)
      .material as THREE.MeshStandardMaterial;
    expect(material.color.getHex()).toBe(LEGO_COLORS.darkBluishGray.fill);
  });

  it("models the black thin 1 x 5 liftarm with end axle holes (11478) to a 5 x 0.5 x 1 stud envelope", () => {
    const liftarm = createLiftarmThin1x5Group();
    const size = new THREE.Box3()
      .setFromObject(liftarm)
      .getSize(new THREE.Vector3());

    expect(size.x).toBeCloseTo(5.0, 2);
    expect(size.y).toBeCloseTo(0.5, 2);
    expect(size.z).toBeCloseTo(1.0, 2);
    expect(liftarm.userData.gridOffset).toEqual({ x: 0, z: 0 });

    const material = (liftarm.children[0] as THREE.Mesh)
      .material as THREE.MeshStandardMaterial;
    expect(material.color.getHex()).toBe(LEGO_COLORS.black.fill);
  });

  it("frames every catalog part so its X, Y, and Z axis labels fit inside the default preview viewport", () => {
    const fov = 38;
    const aspect = 350 / 256;
    const cameraDirection = new THREE.Vector3(0.78, 0.52, 0.82).normalize();
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, -200, 200);

    for (const part of PARTS_CATALOG) {
      const group = part.buildMesh();
      const box = new THREE.Box3().setFromObject(group);
      const size = box.getSize(new THREE.Vector3());
      const sphere = box.getBoundingSphere(new THREE.Sphere());
      const radius = Math.max(sphere.radius, 1);
      const distance = computePreviewCameraDistance(size, radius, fov);
      const halfHeight = distance * Math.tan(THREE.MathUtils.degToRad(fov / 2));
      const halfWidth = halfHeight * aspect;

      camera.left = -halfWidth;
      camera.right = halfWidth;
      camera.top = halfHeight;
      camera.bottom = -halfHeight;
      camera.position
        .copy(sphere.center)
        .addScaledVector(cameraDirection, distance);
      camera.lookAt(sphere.center);
      camera.updateMatrixWorld();
      camera.updateProjectionMatrix();

      const { overhang, labelOffset, labelScale } = getAxisArrowMetrics(radius);
      const extra = overhang + labelOffset + labelScale / 2;

      const xTip = sphere.center
        .clone()
        .add(new THREE.Vector3(size.x / 2 + extra, 0, 0))
        .project(camera);
      const yTip = sphere.center
        .clone()
        .add(new THREE.Vector3(0, size.y / 2 + extra, 0))
        .project(camera);
      const zTip = sphere.center
        .clone()
        .add(new THREE.Vector3(0, 0, size.z / 2 + extra))
        .project(camera);

      expect(Math.abs(xTip.x), `${part.id} X label x`).toBeLessThanOrEqual(0.9);
      expect(Math.abs(yTip.y), `${part.id} Y label y`).toBeLessThanOrEqual(
        0.86
      );
      expect(Math.abs(zTip.x), `${part.id} Z label x`).toBeLessThanOrEqual(0.9);
    }
  });
});
