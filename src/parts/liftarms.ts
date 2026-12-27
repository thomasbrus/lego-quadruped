import * as THREE from "three";

import { LEGO_COLORS, type LegoColorName } from "./palette";
import {
  createAxleHolePath,
  createPinHolePath,
  createTechnicBeamGeometry,
} from "./primitives";

export interface LiftarmOptions {
  /** Number of pin holes along the X axis (length in LEGO studs). */
  length: number;
  /** Official LEGO color name mapped to the schematic palette. */
  color?: LegoColorName;
  /** Optional Three.js group name. */
  name?: string;
}

/**
 * Parameterized base builder for straight thick LEGO Technic liftarms (1 stud thick).
 * Lies flat in the XZ plane with pin holes oriented vertically along Y.
 */
export function createLiftarmGroup({
  length,
  color = "darkBluishGray",
  name = `liftarm-1x${length}`,
}: LiftarmOptions): THREE.Group {
  const group = new THREE.Group();
  group.name = name;
  // Even-length liftarms have pin holes at half-integers along X; odd lengths center on 0.
  group.userData.gridOffset = {
    x: length % 2 === 0 ? 0.5 : 0,
    z: 0,
  };

  const palette = LEGO_COLORS[color];
  const geom = createTechnicBeamGeometry(length, 1);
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

/** Part 40490 — Technic, Liftarm Thick 1 x 9 (Dark Bluish Gray, 9 studs / 72 mm). */
export function createLiftarm1x9Group(): THREE.Group {
  return createLiftarmGroup({
    length: 9,
    color: "darkBluishGray",
    name: "liftarm-1x9-40490",
  });
}

/**
 * Part 11478 — Technic, Liftarm Thin 1 x 5 - Axle Holes (Black, 5 studs / 40 mm, 0.5 studs thick).
 * Lies flat in the XZ plane with holes vertical along Y: cross-axle holes at both ends
 * (x = -2, +2) and three circular pin holes in the middle (x = -1, 0, +1).
 */
export function createLiftarmThin1x5Group(): THREE.Group {
  const group = new THREE.Group();
  group.name = "liftarm-thin-1x5-11478";
  group.userData.gridOffset = { x: 0, z: 0 };

  const palette = LEGO_COLORS.black;
  const halfLen = 2;
  const r = 0.5;
  const thickness = 0.5;
  const shape = new THREE.Shape();
  shape.absarc(-halfLen, 0, r, Math.PI / 2, (Math.PI * 3) / 2, false);
  shape.absarc(halfLen, 0, r, -Math.PI / 2, Math.PI / 2, false);
  shape.closePath();

  shape.holes.push(
    createAxleHolePath(-2, 0),
    createPinHolePath(-1, 0),
    createPinHolePath(0, 0),
    createPinHolePath(1, 0),
    createAxleHolePath(2, 0)
  );

  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: false,
    curveSegments: 16,
  });
  geom.translate(0, 0, -thickness / 2);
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
