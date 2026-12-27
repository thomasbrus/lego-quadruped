import * as THREE from "three";

import { LEGO_COLORS, type LegoColorName } from "./palette";
import { createAxleHolePath, createSimpleGearShape } from "./primitives";

export interface SpurGearOptions {
  teeth: number;
  /** Gear thickness along its rotation axis in LEGO studs (1 stud = 8 mm). */
  thickness?: number;
  /** Official LEGO color name mapped to the schematic palette. */
  color: LegoColorName;
  /** Optional Three.js group name. */
  name?: string;
}

/**
 * Parameterized base builder for schematic LEGO Technic flat spur gears
 * centered at the origin, lying flat in the XZ plane with the rotation axis
 * aligned to the Three.js Y axis.
 */
export function createSpurGearGroup({
  teeth,
  thickness = 1,
  color,
  name = `gear-${teeth}t`,
}: SpurGearOptions): THREE.Group {
  const group = new THREE.Group();
  group.name = name;

  const palette = LEGO_COLORS[color];
  const geom = new THREE.ExtrudeGeometry(
    createSimpleGearShape(teeth, [createAxleHolePath()]),
    {
      depth: thickness,
      bevelEnabled: false,
      curveSegments: 1,
    }
  );
  geom.translate(0, 0, -thickness / 2);
  geom.rotateX(-Math.PI / 2);

  const gearMat = new THREE.MeshStandardMaterial({
    color: palette.fill,
    roughness: 0.45,
    metalness: 0.15,
  });
  const gearMesh = new THREE.Mesh(geom, gearMat);
  group.add(gearMesh);

  const edgesMesh = new THREE.LineSegments(
    new THREE.EdgesGeometry(geom, 25),
    new THREE.LineBasicMaterial({
      color: palette.edge,
      transparent: true,
      opacity: 0.45,
    })
  );
  group.add(edgesMesh);

  return group;
}

/** Part 69779 — Technic, Gear 20 Tooth (2.5 studs pitch Ø, 1 stud thick). */
export function createGear20TGroup(): THREE.Group {
  return createSpurGearGroup({
    teeth: 20,
    thickness: 1,
    color: "darkAzure",
    name: "gear-20t-69779",
  });
}

/** Part 69778 — Technic, Gear 12 Tooth (1.5 studs pitch Ø, 1 stud thick). */
export function createGear12TGroup(): THREE.Group {
  return createSpurGearGroup({
    teeth: 12,
    thickness: 1,
    color: "blue",
    name: "gear-12t-69778",
  });
}
