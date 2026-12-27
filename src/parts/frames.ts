import * as THREE from "three";

import { LEGO_COLORS, type LegoColorName } from "./palette";
import { createPinHolePath } from "./primitives";

function createRectHolePath(
  halfWidth: number,
  halfHeight: number,
  cx = 0,
  cy = 0
): THREE.Path {
  const path = new THREE.Path();
  path.moveTo(cx - halfWidth, cy - halfHeight);
  path.lineTo(cx - halfWidth, cy + halfHeight);
  path.lineTo(cx + halfWidth, cy + halfHeight);
  path.lineTo(cx + halfWidth, cy - halfHeight);
  path.closePath();
  return path;
}

function buildExtrudedFrameGroup(
  name: string,
  color: LegoColorName,
  shape: THREE.Shape
): THREE.Group {
  const group = new THREE.Group();
  group.name = name;

  const palette = LEGO_COLORS[color];
  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: 1,
    bevelEnabled: false,
    curveSegments: 16,
  });
  geom.translate(0, 0, -0.5);
  geom.rotateX(-Math.PI / 2);

  const mesh = new THREE.Mesh(
    geom,
    new THREE.MeshStandardMaterial({
      color: palette.fill,
      roughness: 0.45,
      metalness: 0.12,
    })
  );
  mesh.add(
    new THREE.LineSegments(
      new THREE.EdgesGeometry(geom, 25),
      new THREE.LineBasicMaterial({
        color: palette.edge,
        transparent: true,
        opacity: 0.5,
      })
    )
  );
  group.add(mesh);

  return group;
}

/**
 * Part 64178 — Technic, Liftarm, Modified Frame Thick 5 x 11 Open Center (Light Bluish Gray).
 * H-shaped structural frame: 11 (X) x 1 (Y) x 5 (Z) studs with a 5 x 3 open center
 * between crossbars at x = ±3 and two-stud end extensions along the outer rails.
 */
export function createFrame5x11Group(): THREE.Group {
  const r = 0.5;
  const shape = new THREE.Shape();

  shape.absarc(-5, 2, r, Math.PI / 2, (Math.PI * 3) / 2, false);
  shape.lineTo(-3.5, 1.5);
  shape.lineTo(-3.5, -1.5);
  shape.lineTo(-5, -1.5);
  shape.absarc(-5, -2, r, Math.PI / 2, (Math.PI * 3) / 2, false);
  shape.lineTo(5, -2.5);
  shape.absarc(5, -2, r, -Math.PI / 2, Math.PI / 2, false);
  shape.lineTo(3.5, -1.5);
  shape.lineTo(3.5, 1.5);
  shape.lineTo(5, 1.5);
  shape.absarc(5, 2, r, -Math.PI / 2, Math.PI / 2, false);
  shape.closePath();

  shape.holes.push(createRectHolePath(2.5, 1.5));

  for (let x = -5; x <= 5; x++) {
    shape.holes.push(createPinHolePath(x, -2));
    shape.holes.push(createPinHolePath(x, 2));
  }
  for (let y = -1; y <= 1; y++) {
    shape.holes.push(createPinHolePath(-3, y));
    shape.holes.push(createPinHolePath(3, y));
  }

  return buildExtrudedFrameGroup("frame-5x11-64178", "lightBluishGray", shape);
}

/**
 * Part 39794 — Technic, Liftarm, Modified Frame Thick 7 x 11 Open Center (Black).
 * Closed rectangular structural frame: 11 (X) x 1 (Y) x 7 (Z) studs with a 9 x 5
 * open center and 32 perimeter Technic pin holes.
 */
export function createFrame7x11Group(): THREE.Group {
  const r = 0.5;
  const shape = new THREE.Shape();

  shape.absarc(-5, 3, r, Math.PI / 2, Math.PI, false);
  shape.absarc(-5, -3, r, Math.PI, (Math.PI * 3) / 2, false);
  shape.absarc(5, -3, r, (Math.PI * 3) / 2, Math.PI * 2, false);
  shape.absarc(5, 3, r, 0, Math.PI / 2, false);
  shape.closePath();

  shape.holes.push(createRectHolePath(4.5, 2.5));

  for (let x = -5; x <= 5; x++) {
    shape.holes.push(createPinHolePath(x, -3));
    shape.holes.push(createPinHolePath(x, 3));
  }
  for (let y = -2; y <= 2; y++) {
    shape.holes.push(createPinHolePath(-5, y));
    shape.holes.push(createPinHolePath(5, y));
  }

  return buildExtrudedFrameGroup("frame-7x11-39794", "black", shape);
}

/**
 * Part 67491 — Technic, Liftarm, Modified Frame Thick 3 x 19 Open Center (Dark Bluish Gray).
 * Closed rectangular structural frame: 19 (X) x 1 (Y) x 3 (Z) studs with three 5 x 1
 * open center bays separated by internal crossbars at x = ±3 and 42 Technic pin holes.
 */
export function createFrame3x19Group(): THREE.Group {
  const r = 0.5;
  const shape = new THREE.Shape();

  shape.absarc(-9, 1, r, Math.PI / 2, Math.PI, false);
  shape.absarc(-9, -1, r, Math.PI, (Math.PI * 3) / 2, false);
  shape.absarc(9, -1, r, (Math.PI * 3) / 2, Math.PI * 2, false);
  shape.absarc(9, 1, r, 0, Math.PI / 2, false);
  shape.closePath();

  shape.holes.push(createRectHolePath(2.5, 0.5, -6, 0));
  shape.holes.push(createRectHolePath(2.5, 0.5, 0, 0));
  shape.holes.push(createRectHolePath(2.5, 0.5, 6, 0));

  for (let x = -9; x <= 9; x++) {
    shape.holes.push(createPinHolePath(x, -1));
    shape.holes.push(createPinHolePath(x, 1));
  }
  for (const x of [-9, -3, 3, 9]) {
    shape.holes.push(createPinHolePath(x, 0));
  }

  return buildExtrudedFrameGroup("frame-3x19-67491", "darkBluishGray", shape);
}
