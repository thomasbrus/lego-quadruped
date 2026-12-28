import * as THREE from "three";

/** Standard LEGO Technic gear module in studs (1 mm / 8 mm per stud). */
export const LEGO_GEAR_MODULE_STUDS = 1 / 8;

/** Standard LEGO Technic pin hole radius in studs (4.8 mm / 8 mm / 2). */
export const PIN_HOLE_RADIUS_STUDS = 0.3;

/** Standard LEGO cross-axle dimensions in studs (4.8 mm / 8 mm). */
export const AXLE_SPAN_STUDS = 0.6;
export const AXLE_ARM_THICKNESS_STUDS = 0.22;

function traceCrossAxleProfile(target: THREE.Path, cx = 0, cy = 0): THREE.Path {
  const r = AXLE_SPAN_STUDS / 2;
  const t = AXLE_ARM_THICKNESS_STUDS / 2;
  target.moveTo(cx - t, cy - r);
  target.lineTo(cx + t, cy - r);
  target.lineTo(cx + t, cy - t);
  target.lineTo(cx + r, cy - t);
  target.lineTo(cx + r, cy + t);
  target.lineTo(cx + t, cy + t);
  target.lineTo(cx + t, cy + r);
  target.lineTo(cx - t, cy + r);
  target.lineTo(cx - t, cy + t);
  target.lineTo(cx - r, cy + t);
  target.lineTo(cx - r, cy - t);
  target.lineTo(cx - t, cy - t);
  target.closePath();
  return target;
}

/**
 * Shared 2D cross-axle cutout path centered at (cx, cy) in LEGO studs.
 * Reusable across gears, motor hubs, beams, and connectors.
 */
export function createAxleHolePath(cx = 0, cy = 0): THREE.Path {
  return traceCrossAxleProfile(new THREE.Path(), cx, cy);
}

/**
 * Shared 2D solid cross-axle profile centered at (cx, cy) in LEGO studs.
 * Uses the exact same dimensions as createAxleHolePath.
 */
export function createAxleShape(cx = 0, cy = 0): THREE.Shape {
  return traceCrossAxleProfile(new THREE.Shape(), cx, cy) as THREE.Shape;
}

/**
 * Shared 2D circular cutout path centered at (cx, cy) with an arbitrary radius in studs.
 */
export function createCircleHolePath(
  radius: number,
  cx = 0,
  cy = 0
): THREE.Path {
  const path = new THREE.Path();
  path.absarc(cx, cy, radius, 0, Math.PI * 2, true);
  return path;
}

/**
 * Shared 2D circular Technic pin-hole cutout path centered at (cx, cy) in LEGO studs.
 * Reusable across motor hubs, liftarms, frames, and turntables.
 */
export function createPinHolePath(cx = 0, cy = 0): THREE.Path {
  return createCircleHolePath(PIN_HOLE_RADIUS_STUDS, cx, cy);
}

/**
 * Shared 2D simple spur gear outer profile with tapered LEGO-style teeth.
 */
export function createSimpleGearShape(
  teeth: number,
  holes: readonly THREE.Path[] = []
): THREE.Shape {
  const m = LEGO_GEAR_MODULE_STUDS;
  const pitchRadius = (teeth * m) / 2;
  const outerRadius = pitchRadius + m * 1.0;
  const rootRadius = pitchRadius - m * 1.2;

  const step = (Math.PI * 2) / teeth;
  const rootHalfAngle = step * 0.27;
  const tipHalfAngle = step * 0.07;
  const shape = new THREE.Shape();

  for (let i = 0; i < teeth; i++) {
    const valleyCenter = i * step;
    const toothCenter = (i + 0.5) * step;
    const rootLeft = toothCenter - rootHalfAngle;
    const tipLeft = toothCenter - tipHalfAngle;
    const tipRight = toothCenter + tipHalfAngle;
    const rootRight = toothCenter + rootHalfAngle;

    const x0 = Math.cos(valleyCenter) * rootRadius;
    const y0 = Math.sin(valleyCenter) * rootRadius;
    if (i === 0) {
      shape.moveTo(x0, y0);
    } else {
      shape.lineTo(x0, y0);
    }

    shape.lineTo(
      Math.cos(rootLeft) * rootRadius,
      Math.sin(rootLeft) * rootRadius
    );
    shape.lineTo(
      Math.cos(tipLeft) * outerRadius,
      Math.sin(tipLeft) * outerRadius
    );
    shape.lineTo(
      Math.cos(tipRight) * outerRadius,
      Math.sin(tipRight) * outerRadius
    );
    shape.lineTo(
      Math.cos(rootRight) * rootRadius,
      Math.sin(rootRight) * rootRadius
    );
  }
  shape.closePath();

  for (const hole of holes) {
    shape.holes.push(hole);
  }

  return shape;
}

export interface ExtrudedDiscOptions {
  radius: number;
  depth: number;
  holes?: readonly THREE.Path[];
  curveSegments?: number;
}

/**
 * Creates a centered circular ExtrudeGeometry along the Z axis with optional
 * shared cutout paths (axle holes, pin holes, center bores, etc.).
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

/**
 * Creates a centered straight Technic beam segment along X with `holeCount`
 * shared pin-hole cutouts spaced 1 stud apart (1 stud tall in Y, 1 stud thick in Z).
 */
export function createTechnicBeamGeometry(
  holeCount: number,
  thickness = 1
): THREE.ExtrudeGeometry {
  const halfLen = (holeCount - 1) / 2;
  const r = 0.5;
  const shape = new THREE.Shape();

  shape.absarc(-halfLen, 0, r, Math.PI / 2, (Math.PI * 3) / 2, false);
  shape.absarc(halfLen, 0, r, -Math.PI / 2, Math.PI / 2, false);
  shape.closePath();

  for (let i = 0; i < holeCount; i++) {
    shape.holes.push(createPinHolePath(-halfLen + i, 0));
  }

  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: false,
    curveSegments: 16,
  });
  geom.translate(0, 0, -thickness / 2);
  return geom;
}
