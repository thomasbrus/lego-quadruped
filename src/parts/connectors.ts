import * as THREE from "three";

import { LEGO_COLORS } from "./palette";
import {
  createAxleHolePath,
  createAxleShape,
  createExtrudedDiscGeometry,
  createPinHolePath,
} from "./primitives";

function createPlusBodyGeometry(): THREE.ExtrudeGeometry {
  const r = 0.5;
  const shape = new THREE.Shape();
  shape.moveTo(-0.5, -1.5);
  shape.lineTo(0.5, -1.5);
  shape.lineTo(0.5, -0.5);
  shape.lineTo(1, -0.5);
  shape.absarc(1, 0, r, -Math.PI / 2, Math.PI / 2, false);
  shape.lineTo(0.5, 0.5);
  shape.lineTo(0.5, 1.5);
  shape.lineTo(-0.5, 1.5);
  shape.lineTo(-0.5, 0.5);
  shape.lineTo(-1, 0.5);
  shape.absarc(-1, 0, r, Math.PI / 2, (Math.PI * 3) / 2, false);
  shape.lineTo(-0.5, -0.5);
  shape.closePath();

  shape.holes.push(
    createPinHolePath(0, 0),
    createPinHolePath(-1, 0),
    createPinHolePath(1, 0),
    createPinHolePath(0, -1),
    createPinHolePath(0, 1)
  );

  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: 1,
    bevelEnabled: false,
    curveSegments: 16,
  });
  geom.translate(0, 0, -0.5);
  geom.rotateX(-Math.PI / 2);
  return geom;
}

function createRoundedCornerHoleGeometry(): THREE.ExtrudeGeometry {
  const r = 0.5;
  const shape = new THREE.Shape();
  shape.moveTo(-0.5, -0.5);
  shape.lineTo(0, -0.5);
  shape.absarc(0, 0, r, -Math.PI / 2, Math.PI / 2, false);
  shape.lineTo(-0.5, 0.5);
  shape.closePath();
  shape.holes.push(createPinHolePath(0, 0));

  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: 1,
    bevelEnabled: false,
    curveSegments: 16,
  });
  geom.translate(0, 0, -0.5);
  return geom;
}

/**
 * Part 39793 — Technic, Pin Connector Block, Liftarm 1 x 3 x 3 (Dark Bluish Gray).
 * Compact 3 (X) x 1 (Y) x 3 (Z) stud block ("biscuit") with 5 vertical pin holes
 * in a plus (+) pattern and 4 horizontal pin holes along Z (2 on each ±Z face,
 * none on the ±X faces), with rounded outer ±X edges matching the real part.
 */
export function createConnectorBlock3x3Group(): THREE.Group {
  const group = new THREE.Group();
  group.name = "connector-block-3x3-39793";

  const palette = LEGO_COLORS.darkBluishGray;
  const meshMat = new THREE.MeshStandardMaterial({
    color: palette.fill,
    roughness: 0.45,
    metalness: 0.12,
  });
  const edgeMat = new THREE.LineBasicMaterial({
    color: palette.edge,
    transparent: true,
    opacity: 0.5,
  });

  const addCell = (geom: THREE.BufferGeometry, x = 0, z = 0, rotationY = 0) => {
    const mesh = new THREE.Mesh(geom, meshMat);
    mesh.position.set(x, 0, z);
    mesh.rotation.y = rotationY;
    mesh.add(
      new THREE.LineSegments(new THREE.EdgesGeometry(geom, 25), edgeMat)
    );
    group.add(mesh);
  };

  // Plus-shaped body with 5 vertical pin holes (center + 4 cardinal positions)
  addCell(createPlusBodyGeometry(), 0, 0);

  // Four corner cells with horizontal pin holes along Z (2 on +Z, 2 on -Z)
  const cornerHoleGeom = createRoundedCornerHoleGeometry();
  addCell(cornerHoleGeom, -1, -1, Math.PI);
  addCell(cornerHoleGeom, 1, -1, 0);
  addCell(cornerHoleGeom, -1, 1, Math.PI);
  addCell(cornerHoleGeom, 1, 1, 0);

  return group;
}

/**
 * Part 98585 — Technic, Pin Connector Block Round with 2 Pin Holes and 3 Axle Holes (Black).
 * 3-stud diameter by 1-stud tall circular block lying in the XZ plane with 5 vertical
 * through-holes in a plus (+) pattern: 3 cross-axle holes along X (-1, 0, +1) and
 * 2 pin holes along Z (-1, +1).
 */
export function createConnectorBlockRound3x3Group(): THREE.Group {
  const group = new THREE.Group();
  group.name = "connector-block-round-3x3-98585";

  const palette = LEGO_COLORS.black;
  const meshMat = new THREE.MeshStandardMaterial({
    color: palette.fill,
    roughness: 0.45,
    metalness: 0.12,
  });
  const edgeMat = new THREE.LineBasicMaterial({
    color: palette.edge,
    transparent: true,
    opacity: 0.5,
  });

  const bodyGeom = createExtrudedDiscGeometry({
    radius: 1.5,
    depth: 1,
    holes: [
      createAxleHolePath(0, 0),
      createAxleHolePath(-1, 0),
      createAxleHolePath(1, 0),
      createPinHolePath(0, -1),
      createPinHolePath(0, 1),
    ],
    curveSegments: 36,
  });
  bodyGeom.rotateX(-Math.PI / 2);

  const mesh = new THREE.Mesh(bodyGeom, meshMat);
  mesh.add(
    new THREE.LineSegments(new THREE.EdgesGeometry(bodyGeom, 25), edgeMat)
  );
  group.add(mesh);

  return group;
}

/**
 * Part 27940 — Technic, Axle and Pin Connector Hub with 2 Axles on Opposite Sides (Dark Bluish Gray).
 * 3 studs total length along X: a 1-stud center hub with a vertical (Y) pin hole,
 * flanked by two 1L cross-axles extending along -X and +X.
 */
export function createAxlePinConnectorHub2AxlesGroup(): THREE.Group {
  const group = new THREE.Group();
  group.name = "axle-pin-connector-hub-27940";
  group.userData.gridOffset = { x: 0, z: 0 };

  const palette = LEGO_COLORS.darkBluishGray;
  const meshMat = new THREE.MeshStandardMaterial({
    color: palette.fill,
    roughness: 0.45,
    metalness: 0.12,
  });
  const edgeMat = new THREE.LineBasicMaterial({
    color: palette.edge,
    transparent: true,
    opacity: 0.5,
  });

  const addPart = (geom: THREE.BufferGeometry, x = 0) => {
    const mesh = new THREE.Mesh(geom, meshMat);
    mesh.position.x = x;
    mesh.add(
      new THREE.LineSegments(new THREE.EdgesGeometry(geom, 25), edgeMat)
    );
    group.add(mesh);
  };

  const hubGeom = createExtrudedDiscGeometry({
    radius: 0.5,
    depth: 1,
    holes: [createPinHolePath(0, 0)],
    curveSegments: 24,
  });
  hubGeom.rotateX(-Math.PI / 2);
  addPart(hubGeom, 0);

  const axleGeom = new THREE.ExtrudeGeometry(createAxleShape(), {
    depth: 1,
    bevelEnabled: false,
    curveSegments: 1,
  });
  axleGeom.translate(0, 0, -0.5);
  axleGeom.rotateY(Math.PI / 2);

  addPart(axleGeom, -1);
  addPart(axleGeom, 1);

  return group;
}
