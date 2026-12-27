import * as THREE from "three";

import { LEGO_COLORS, type LegoColorName } from "./palette";
import {
  PIN_HOLE_RADIUS_STUDS,
  createAxleShape,
  createCircleHolePath,
  createExtrudedDiscGeometry,
  createPinHolePath,
} from "./primitives";

const PIN_BORE_RADIUS_STUDS = 0.19;
const PIN_COLLAR_RADIUS_STUDS = 0.37;
const PIN_COLLAR_THICKNESS_STUDS = 0.1;
const PIN_LIP_RADIUS_STUDS = 0.315;
const PIN_LIP_THICKNESS_STUDS = 0.08;
const PIN_RIDGE_HEIGHT_STUDS = 0.025;
const PIN_RIDGE_WIDTH_STUDS = 0.05;

function createPinMaterials(color: LegoColorName) {
  const palette = LEGO_COLORS[color];
  return {
    meshMat: new THREE.MeshStandardMaterial({
      color: palette.fill,
      roughness: 0.45,
      metalness: 0.15,
    }),
    edgeMat: new THREE.LineBasicMaterial({
      color: palette.edge,
      transparent: true,
      opacity: 0.55,
    }),
  };
}

function addPartMesh(
  group: THREE.Group,
  geom: THREE.BufferGeometry,
  meshMat: THREE.Material,
  edgeMat: THREE.LineBasicMaterial,
  x = 0,
  y = 0,
  z = 0
) {
  const mesh = new THREE.Mesh(geom, meshMat);
  mesh.position.set(x, y, z);
  mesh.add(new THREE.LineSegments(new THREE.EdgesGeometry(geom, 25), edgeMat));
  group.add(mesh);
}

function createHollowCylinderAlongX(
  outerRadius: number,
  innerRadius: number,
  length: number
): THREE.ExtrudeGeometry {
  const geom = createExtrudedDiscGeometry({
    radius: outerRadius,
    depth: length,
    holes: [createCircleHolePath(innerRadius)],
    curveSegments: 24,
  });
  geom.rotateY(Math.PI / 2);
  return geom;
}

/**
 * Part 3749 — Technic, Axle 1L with Pin without Friction Ridges (Light Gray).
 * 2 studs total length along X: a 1L cross-axle on -X, a center stop collar at x = 0,
 * and a 1L smooth hollow pin on +X.
 */
export function createAxlePinGroup(): THREE.Group {
  const group = new THREE.Group();
  group.name = "axle-pin-3749";
  // 2 studs along X spans two stud centers at x = ±0.5.
  group.userData.gridOffset = { x: 0.5, z: 0 };

  const { meshMat, edgeMat } = createPinMaterials("lightGray");

  const axleLength = 1 - PIN_COLLAR_THICKNESS_STUDS / 2;
  const axleGeom = new THREE.ExtrudeGeometry(createAxleShape(), {
    depth: axleLength,
    bevelEnabled: false,
    curveSegments: 1,
  });
  axleGeom.translate(0, 0, -axleLength / 2);
  axleGeom.rotateY(Math.PI / 2);
  addPartMesh(group, axleGeom, meshMat, edgeMat, -1 + axleLength / 2);

  const collarGeom = createHollowCylinderAlongX(
    PIN_COLLAR_RADIUS_STUDS,
    PIN_BORE_RADIUS_STUDS,
    PIN_COLLAR_THICKNESS_STUDS
  );
  addPartMesh(group, collarGeom, meshMat, edgeMat, 0);

  const pinStart = PIN_COLLAR_THICKNESS_STUDS / 2;
  const pinBarrelLength = 1 - pinStart - PIN_LIP_THICKNESS_STUDS;
  const pinBarrelGeom = createHollowCylinderAlongX(
    PIN_HOLE_RADIUS_STUDS,
    PIN_BORE_RADIUS_STUDS,
    pinBarrelLength
  );
  addPartMesh(
    group,
    pinBarrelGeom,
    meshMat,
    edgeMat,
    pinStart + pinBarrelLength / 2
  );

  const pinLipGeom = createHollowCylinderAlongX(
    PIN_LIP_RADIUS_STUDS,
    PIN_BORE_RADIUS_STUDS,
    PIN_LIP_THICKNESS_STUDS
  );
  addPartMesh(
    group,
    pinLipGeom,
    meshMat,
    edgeMat,
    1 - PIN_LIP_THICKNESS_STUDS / 2
  );

  return group;
}

/**
 * Part 2780 — Technic, Pin with Short Friction Ridges (Black).
 * 2 studs total length along X: symmetrical hollow pin with a center stop collar,
 * end retention lips, and 4 longitudinal friction ridges on each half.
 */
export function createPin2LFrictionGroup(): THREE.Group {
  const group = new THREE.Group();
  group.name = "pin-2l-friction-2780";
  // 2 studs along X spans two stud centers at x = ±0.5.
  group.userData.gridOffset = { x: 0.5, z: 0 };

  const { meshMat, edgeMat } = createPinMaterials("black");

  const collarGeom = createHollowCylinderAlongX(
    PIN_COLLAR_RADIUS_STUDS,
    PIN_BORE_RADIUS_STUDS,
    PIN_COLLAR_THICKNESS_STUDS
  );
  addPartMesh(group, collarGeom, meshMat, edgeMat, 0);

  const barrelStart = PIN_COLLAR_THICKNESS_STUDS / 2;
  const barrelLength = 1 - barrelStart - PIN_LIP_THICKNESS_STUDS;
  const barrelGeom = createHollowCylinderAlongX(
    PIN_HOLE_RADIUS_STUDS,
    PIN_BORE_RADIUS_STUDS,
    barrelLength
  );
  const lipGeom = createHollowCylinderAlongX(
    PIN_LIP_RADIUS_STUDS,
    PIN_BORE_RADIUS_STUDS,
    PIN_LIP_THICKNESS_STUDS
  );

  const ridgeLength = barrelLength * 0.72;
  const ridgeOffset =
    PIN_HOLE_RADIUS_STUDS + PIN_RIDGE_HEIGHT_STUDS / 2 - 0.005;
  const ridgeHorizontalGeom = new THREE.BoxGeometry(
    ridgeLength,
    PIN_RIDGE_WIDTH_STUDS,
    PIN_RIDGE_HEIGHT_STUDS
  );
  const ridgeVerticalGeom = new THREE.BoxGeometry(
    ridgeLength,
    PIN_RIDGE_HEIGHT_STUDS,
    PIN_RIDGE_WIDTH_STUDS
  );

  for (const sign of [-1, 1] as const) {
    const barrelCenter = sign * (barrelStart + barrelLength / 2);
    addPartMesh(group, barrelGeom, meshMat, edgeMat, barrelCenter);
    addPartMesh(
      group,
      lipGeom,
      meshMat,
      edgeMat,
      sign * (1 - PIN_LIP_THICKNESS_STUDS / 2)
    );

    addPartMesh(
      group,
      ridgeVerticalGeom,
      meshMat,
      edgeMat,
      barrelCenter,
      ridgeOffset,
      0
    );
    addPartMesh(
      group,
      ridgeVerticalGeom,
      meshMat,
      edgeMat,
      barrelCenter,
      -ridgeOffset,
      0
    );
    addPartMesh(
      group,
      ridgeHorizontalGeom,
      meshMat,
      edgeMat,
      barrelCenter,
      0,
      ridgeOffset
    );
    addPartMesh(
      group,
      ridgeHorizontalGeom,
      meshMat,
      edgeMat,
      barrelCenter,
      0,
      -ridgeOffset
    );
  }

  return group;
}

/**
 * Part 87082 — Technic, Pin 3L with Friction Ridges and Center Pin Hole (Red).
 * 3 studs total length along X: a 1-stud center hub with a vertical (Y) pin hole,
 * flanked by two 1L hollow friction pins extending along -X and +X.
 */
export function createPin3LCenterHoleGroup(): THREE.Group {
  const group = new THREE.Group();
  group.name = "pin-3l-center-hole-87082";
  group.userData.gridOffset = { x: 0, z: 0 };

  const { meshMat, edgeMat } = createPinMaterials("red");

  const hubGeom = createExtrudedDiscGeometry({
    radius: 0.5,
    depth: 1,
    holes: [createPinHolePath(0, 0)],
    curveSegments: 24,
  });
  hubGeom.rotateX(-Math.PI / 2);
  addPartMesh(group, hubGeom, meshMat, edgeMat, 0);

  const barrelStart = 0.5;
  const barrelLength = 1 - PIN_LIP_THICKNESS_STUDS;
  const barrelGeom = createHollowCylinderAlongX(
    PIN_HOLE_RADIUS_STUDS,
    PIN_BORE_RADIUS_STUDS,
    barrelLength
  );
  const lipGeom = createHollowCylinderAlongX(
    PIN_LIP_RADIUS_STUDS,
    PIN_BORE_RADIUS_STUDS,
    PIN_LIP_THICKNESS_STUDS
  );

  const ridgeLength = barrelLength * 0.72;
  const ridgeOffset =
    PIN_HOLE_RADIUS_STUDS + PIN_RIDGE_HEIGHT_STUDS / 2 - 0.005;
  const ridgeHorizontalGeom = new THREE.BoxGeometry(
    ridgeLength,
    PIN_RIDGE_WIDTH_STUDS,
    PIN_RIDGE_HEIGHT_STUDS
  );
  const ridgeVerticalGeom = new THREE.BoxGeometry(
    ridgeLength,
    PIN_RIDGE_HEIGHT_STUDS,
    PIN_RIDGE_WIDTH_STUDS
  );

  for (const sign of [-1, 1] as const) {
    const barrelCenter = sign * (barrelStart + barrelLength / 2);
    addPartMesh(group, barrelGeom, meshMat, edgeMat, barrelCenter);
    addPartMesh(
      group,
      lipGeom,
      meshMat,
      edgeMat,
      sign * (1.5 - PIN_LIP_THICKNESS_STUDS / 2)
    );

    addPartMesh(
      group,
      ridgeVerticalGeom,
      meshMat,
      edgeMat,
      barrelCenter,
      ridgeOffset,
      0
    );
    addPartMesh(
      group,
      ridgeVerticalGeom,
      meshMat,
      edgeMat,
      barrelCenter,
      -ridgeOffset,
      0
    );
    addPartMesh(
      group,
      ridgeHorizontalGeom,
      meshMat,
      edgeMat,
      barrelCenter,
      0,
      ridgeOffset
    );
    addPartMesh(
      group,
      ridgeHorizontalGeom,
      meshMat,
      edgeMat,
      barrelCenter,
      0,
      -ridgeOffset
    );
  }

  return group;
}
