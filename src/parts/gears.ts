import * as THREE from "three";

import { SCHEMATIC_COLORS } from "./palette";
import { LEGO_GEAR_MODULE_STUDS, createAxleHolePath } from "./primitives";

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
 * Builds a simple schematic gear 2D profile with crisp rectangular teeth
 * and a shared center cross-axle cutout.
 */
function createSimpleGearShape(teeth: number): THREE.Shape {
  const m = LEGO_GEAR_MODULE_STUDS;
  const pitchRadius = (teeth * m) / 2;
  const outerRadius = pitchRadius + m * 0.85;
  const rootRadius = pitchRadius - m * 0.85;

  const step = (Math.PI * 2) / teeth;
  const shape = new THREE.Shape();

  for (let i = 0; i < teeth; i++) {
    const a0 = i * step;
    const a1 = a0 + step * 0.25;
    const a2 = a0 + step * 0.5;
    const a3 = a0 + step * 0.75;

    const x0 = Math.cos(a0) * rootRadius;
    const y0 = Math.sin(a0) * rootRadius;
    if (i === 0) {
      shape.moveTo(x0, y0);
    } else {
      shape.lineTo(x0, y0);
    }

    shape.lineTo(Math.cos(a1) * rootRadius, Math.sin(a1) * rootRadius);
    shape.lineTo(Math.cos(a1) * outerRadius, Math.sin(a1) * outerRadius);
    shape.lineTo(Math.cos(a2) * outerRadius, Math.sin(a2) * outerRadius);
    shape.lineTo(Math.cos(a2) * rootRadius, Math.sin(a2) * rootRadius);
    shape.lineTo(Math.cos(a3) * rootRadius, Math.sin(a3) * rootRadius);
  }
  shape.closePath();
  shape.holes.push(createAxleHolePath());

  return shape;
}

/**
 * Builds a schematic LEGO Technic flat spur gear centered at the origin,
 * with its rotation axis aligned to the Three.js Z axis.
 */
export function createSpurGearGroup(options: SpurGearOptions): THREE.Group {
  const { teeth, thickness = 1, color, edgeColor } = options;
  const group = new THREE.Group();
  group.name = `gear-${teeth}t`;

  const geom = new THREE.ExtrudeGeometry(createSimpleGearShape(teeth), {
    depth: thickness,
    bevelEnabled: false,
    curveSegments: 1,
  });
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
    color: SCHEMATIC_COLORS.sky500,
    edgeColor: SCHEMATIC_COLORS.sky300,
  });
}

/** Part 69778 — Technic, Gear 12 Tooth (1.5 studs pitch Ø, 1 stud thick). */
export function createGear12TGroup(): THREE.Group {
  return createSpurGearGroup({
    teeth: 12,
    thickness: 1,
    color: SCHEMATIC_COLORS.indigo500,
    edgeColor: SCHEMATIC_COLORS.indigo300,
  });
}
