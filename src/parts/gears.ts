import * as THREE from "three";

import { LEGO_COLORS } from "./palette";
import { createAxleHolePath, createSimpleGearShape } from "./primitives";

export interface SpurGearOptions {
  teeth: number;
  /** Gear thickness along its rotation axis in LEGO studs (1 stud = 8 mm). */
  thickness?: number;
  /** Primary Tailwind schematic color (hex). */
  color: number;
  /** Accent color for edge highlight (hex). */
  edgeColor: number;
}

/**
 * Builds a schematic LEGO Technic flat spur gear centered at the origin,
 * with its rotation axis aligned to the Three.js Z axis.
 */
export function createSpurGearGroup(options: SpurGearOptions): THREE.Group {
  const { teeth, thickness = 1, color, edgeColor } = options;
  const group = new THREE.Group();
  group.name = `gear-${teeth}t`;

  const geom = new THREE.ExtrudeGeometry(
    createSimpleGearShape(teeth, [createAxleHolePath()]),
    {
      depth: thickness,
      bevelEnabled: false,
      curveSegments: 1,
    }
  );
  geom.translate(0, 0, -thickness / 2);

  const gearMat = new THREE.MeshStandardMaterial({
    color,
    roughness: 0.45,
    metalness: 0.15,
  });
  const gearMesh = new THREE.Mesh(geom, gearMat);
  group.add(gearMesh);

  const edgesMesh = new THREE.LineSegments(
    new THREE.EdgesGeometry(geom, 25),
    new THREE.LineBasicMaterial({
      color: edgeColor,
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
    color: LEGO_COLORS.darkAzure.fill,
    edgeColor: LEGO_COLORS.darkAzure.edge,
  });
}

/** Part 69778 — Technic, Gear 12 Tooth (1.5 studs pitch Ø, 1 stud thick). */
export function createGear12TGroup(): THREE.Group {
  return createSpurGearGroup({
    teeth: 12,
    thickness: 1,
    color: LEGO_COLORS.blue.fill,
    edgeColor: LEGO_COLORS.blue.edge,
  });
}
