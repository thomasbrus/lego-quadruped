import * as THREE from "three";

/** Standard LEGO Technic gear module in studs (1 mm / 8 mm per stud). */
export const LEGO_GEAR_MODULE_STUDS = 1 / 8;

/** Standard LEGO Technic pin hole radius in studs (4.8 mm / 8 mm / 2). */
export const PIN_HOLE_RADIUS_STUDS = 0.3;

/** Standard LEGO cross-axle dimensions in studs (4.8 mm / 8 mm). */
export const AXLE_SPAN_STUDS = 0.6;
export const AXLE_ARM_THICKNESS_STUDS = 0.22;

/**
 * Shared 2D cross-axle cutout path centered at (cx, cy) in LEGO studs.
 * Reusable across gears, motor hubs, beams, and connectors.
 */
export function createAxleHolePath(cx = 0, cy = 0): THREE.Path {
  const r = AXLE_SPAN_STUDS / 2;
  const t = AXLE_ARM_THICKNESS_STUDS / 2;
  const path = new THREE.Path();
  path.moveTo(cx - t, cy - r);
  path.lineTo(cx + t, cy - r);
  path.lineTo(cx + t, cy - t);
  path.lineTo(cx + r, cy - t);
  path.lineTo(cx + r, cy + t);
  path.lineTo(cx + t, cy + t);
  path.lineTo(cx + t, cy + r);
  path.lineTo(cx - t, cy + r);
  path.lineTo(cx - t, cy + t);
  path.lineTo(cx - r, cy + t);
  path.lineTo(cx - r, cy - t);
  path.lineTo(cx - t, cy - t);
  path.closePath();
  return path;
}

/**
 * Shared 2D circular Technic pin-hole cutout path centered at (cx, cy) in LEGO studs.
 * Reusable across motor hubs, liftarms, frames, and turntables.
 */
export function createPinHolePath(cx = 0, cy = 0): THREE.Path {
  const path = new THREE.Path();
  path.absarc(cx, cy, PIN_HOLE_RADIUS_STUDS, 0, Math.PI * 2, true);
  return path;
}

export interface ExtrudedDiscOptions {
  radius: number;
  depth: number;
  holes?: readonly THREE.Path[];
  curveSegments?: number;
}

/**
 * Creates a centered circular ExtrudeGeometry along the Z axis with optional
 * shared cutout paths (axle holes, pin holes, etc.).
 */
export function createExtrudedDiscGeometry({
  radius,
  depth,
  holes = [],
  curveSegments = 36,
}: ExtrudedDiscOptions): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.absarc(0, 0, radius, 0, Math.PI * 2, false);
  for (const hole of holes) {
    shape.holes.push(hole);
  }

  const geom = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: false,
    curveSegments,
  });
  geom.translate(0, 0, -depth / 2);
  return geom;
}
