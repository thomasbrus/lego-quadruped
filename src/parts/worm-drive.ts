import * as THREE from "three";

import { LEGO_COLORS } from "./palette";
import {
  createAxleHolePath,
  createCircleHolePath,
  createExtrudedDiscGeometry,
  createPinHolePath,
} from "./primitives";

export const WORM_LENGTH_STUDS = 6;
export const WORM_SLIDER_THICKNESS_STUDS = 1;
const WORM_OUTER_RADIUS_STUDS = 1.0;
const WORM_ROOT_RADIUS_STUDS = 0.64;
const WORM_THREAD_STARTS = 4;
/**
 * 1.5 turns over 6 studs with 4 starts gives a 1-stud axial pitch and a ~38°
 * pitch helix angle, matching the 4-way symmetry of the cross-axle so multiple
 * 6L worm screws align end-to-end in any orientation.
 */
const WORM_TURNS = 1.5;
const WORM_AXIAL_SEGMENTS = 96;

interface ProfilePoint {
  radius: number;
  angle: number;
  /** Profile derivative d(radius)/ds along this smooth strip. */
  dr: number;
  /** Profile derivative d(angle)/ds along this smooth strip. */
  dAngle: number;
}

/**
 * Returns the 4-start trapezoidal worm profile split into smooth surface strips
 * (leading flank, outer crest, trailing flank, root valley) so each crease
 * renders crisply while curved and helical surfaces shade smoothly.
 */
function createWormProfileStrips(): ProfilePoint[][] {
  const sector = (Math.PI * 2) / WORM_THREAD_STARTS;
  const rootHalf = sector * 0.3;
  const crestHalf = sector * 0.15;
  const flankSegments = 3;
  const crestSegments = 4;
  const valleySegments = 5;

  const strips: ProfilePoint[][] = [];

  for (let start = 0; start < WORM_THREAD_STARTS; start++) {
    const base = start * sector;

    // 1. Leading flank (root -> crest)
    const leadDr = WORM_OUTER_RADIUS_STUDS - WORM_ROOT_RADIUS_STUDS;
    const leadDAlpha = rootHalf - crestHalf;
    const leadFlank: ProfilePoint[] = [];
    for (let i = 0; i <= flankSegments; i++) {
      const t = i / flankSegments;
      leadFlank.push({
        radius: WORM_ROOT_RADIUS_STUDS + t * leadDr,
        angle: base - rootHalf + t * leadDAlpha,
        dr: leadDr,
        dAngle: leadDAlpha,
      });
    }
    strips.push(leadFlank);

    // 2. Outer cylindrical crest arc
    const crestSpan = 2 * crestHalf;
    const crest: ProfilePoint[] = [];
    for (let i = 0; i <= crestSegments; i++) {
      const t = i / crestSegments;
      crest.push({
        radius: WORM_OUTER_RADIUS_STUDS,
        angle: base - crestHalf + t * crestSpan,
        dr: 0,
        dAngle: crestSpan,
      });
    }
    strips.push(crest);

    // 3. Trailing flank (crest -> root)
    const trailDr = WORM_ROOT_RADIUS_STUDS - WORM_OUTER_RADIUS_STUDS;
    const trailDAlpha = rootHalf - crestHalf;
    const trailFlank: ProfilePoint[] = [];
    for (let i = 0; i <= flankSegments; i++) {
      const t = i / flankSegments;
      trailFlank.push({
        radius: WORM_OUTER_RADIUS_STUDS + t * trailDr,
        angle: base + crestHalf + t * trailDAlpha,
        dr: trailDr,
        dAngle: trailDAlpha,
      });
    }
    strips.push(trailFlank);

    // 4. Cylindrical root valley arc to the next thread start
    const valleyStart = base + rootHalf;
    const valleySpan = sector - 2 * rootHalf;
    const valley: ProfilePoint[] = [];
    for (let i = 0; i <= valleySegments; i++) {
      const t = i / valleySegments;
      valley.push({
        radius: WORM_ROOT_RADIUS_STUDS,
        angle: valleyStart + t * valleySpan,
        dr: 0,
        dAngle: valleySpan,
      });
    }
    strips.push(valley);
  }

  return strips;
}

function createWormHelicalOuterGeometry(
  strips: readonly ProfilePoint[][]
): THREE.BufferGeometry {
  const halfLen = WORM_LENGTH_STUDS / 2;
  const totalTwist = WORM_TURNS * Math.PI * 2;
  const positions: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];

  for (const strip of strips) {
    const cols = strip.length;
    const baseVertex = positions.length / 3;

    for (let step = 0; step <= WORM_AXIAL_SEGMENTS; step++) {
      const t = step / WORM_AXIAL_SEGMENTS;
      const x = -halfLen + t * WORM_LENGTH_STUDS;
      const twist = t * totalTwist;

      for (const pt of strip) {
        const phi = pt.angle + twist;
        const sinPhi = Math.sin(phi);
        const cosPhi = Math.cos(phi);
        positions.push(x, pt.radius * sinPhi, -pt.radius * cosPhi);

        // Analytical helicoid normal (dP/ds x dP/dt) avoids diagonal facet banding
        const nx = pt.dr * pt.radius * totalTwist;
        const ny =
          (-pt.dr * cosPhi + pt.radius * pt.dAngle * sinPhi) *
          WORM_LENGTH_STUDS;
        const nz =
          -(pt.dr * sinPhi + pt.radius * pt.dAngle * cosPhi) *
          WORM_LENGTH_STUDS;
        const invLen = 1 / Math.hypot(nx, ny, nz);
        normals.push(nx * invLen, ny * invLen, nz * invLen);
      }
    }

    for (let step = 0; step < WORM_AXIAL_SEGMENTS; step++) {
      const row0 = baseVertex + step * cols;
      const row1 = baseVertex + (step + 1) * cols;

      for (let c = 0; c < cols - 1; c++) {
        const a0 = row0 + c;
        const b0 = row0 + c + 1;
        const a1 = row1 + c;
        const b1 = row1 + c + 1;
        indices.push(a0, b0, b1, a0, b1, a1);
      }
    }
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  geom.setIndex(indices);
  return geom;
}

function createWormEndCapGeometry(
  strips: readonly ProfilePoint[][],
  xPos: number,
  twist: number,
  flipWinding: boolean
): THREE.ShapeGeometry {
  const shape = new THREE.Shape();
  let started = false;

  for (const strip of strips) {
    for (let i = 0; i < strip.length - 1; i++) {
      const pt = strip[i]!;
      const a = pt.angle + twist;
      const sx = pt.radius * Math.cos(a);
      const sy = pt.radius * Math.sin(a);
      if (!started) {
        shape.moveTo(sx, sy);
        started = true;
      } else {
        shape.lineTo(sx, sy);
      }
    }
  }
  shape.closePath();
  shape.holes.push(createAxleHolePath());

  const geom = new THREE.ShapeGeometry(shape, 1);
  geom.rotateY(Math.PI / 2);
  geom.translate(xPos, 0, 0);

  if (flipWinding && geom.index) {
    const arr = geom.index.array;
    for (let i = 0; i < arr.length; i += 3) {
      const tmp = arr[i + 1]!;
      arr[i + 1] = arr[i + 2]!;
      arr[i + 2] = tmp;
    }
    geom.index.needsUpdate = true;
    geom.computeVertexNormals();
  }

  return geom;
}

function createAxleBoreTunnelGeometry(length: number): THREE.BufferGeometry {
  const halfLen = length / 2;
  const pts = createAxleHolePath().getPoints();
  const positions: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i < pts.length - 1; i++) {
    const p = pts[i]!;
    const q = pts[i + 1]!;
    const base = positions.length / 3;

    positions.push(
      -halfLen,
      p.y,
      -p.x,
      halfLen,
      p.y,
      -p.x,
      halfLen,
      q.y,
      -q.x,
      -halfLen,
      q.y,
      -q.x
    );
    indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geom.setIndex(indices);
  geom.computeVertexNormals();
  return geom;
}

/**
 * Part 73763 — Technic Gear Worm Screw 6L (Light Bluish Gray).
 * 6 studs long, 2 studs outer diameter, with a straight cross-axle through-hole
 * and a 4-start trapezoidal helical thread flush at both ends.
 */
export function createWormGear6LGroup(): THREE.Group {
  const group = new THREE.Group();
  group.name = "worm-gear-6l-73763";
  // 6L along X spans 6 stud centers at half-integers; axle runs along Z = 0.
  group.userData.gridOffset = { x: 0.5, z: 0 };

  const color = LEGO_COLORS.lightBluishGray;
  const mat = new THREE.MeshStandardMaterial({
    color: color.fill,
    roughness: 0.45,
    metalness: 0.15,
  });
  const edgeMat = new THREE.LineBasicMaterial({
    color: color.edge,
    transparent: true,
    opacity: 0.45,
  });

  const strips = createWormProfileStrips();
  const halfLen = WORM_LENGTH_STUDS / 2;
  const totalTwist = WORM_TURNS * Math.PI * 2;

  const geometries: THREE.BufferGeometry[] = [
    createWormHelicalOuterGeometry(strips),
    createWormEndCapGeometry(strips, -halfLen, 0, true),
    createWormEndCapGeometry(strips, halfLen, totalTwist, false),
    createAxleBoreTunnelGeometry(WORM_LENGTH_STUDS),
  ];

  for (const geom of geometries) {
    const mesh = new THREE.Mesh(geom, mat);
    mesh.add(
      new THREE.LineSegments(new THREE.EdgesGeometry(geom, 25), edgeMat)
    );
    group.add(mesh);
  }

  return group;
}

/**
 * Part 7660 — Technic Axle and Pin Connector Perpendicular Double with Hole
 * for Worm Screw 6L (White).
 *
 * Lies flat in the XZ plane with the central worm bore and outer pin holes along Y:
 * - Length (X): 5 studs (outer pin holes at x = ±2)
 * - Thickness (Y): 1 stud
 * - Depth (Z): 2.5 studs (2-stud Ø center collar + two 1-stud perpendicular axle bosses on +Z)
 */
export function createWormGearSliderGroup(): THREE.Group {
  const group = new THREE.Group();
  group.name = "worm-gear-slider-7660";

  const color = LEGO_COLORS.white;
  const mat = new THREE.MeshStandardMaterial({
    color: color.fill,
    roughness: 0.45,
    metalness: 0.08,
  });
  const edgeMat = new THREE.LineBasicMaterial({
    color: color.edge,
    transparent: true,
    opacity: 0.45,
  });

  // 1. Unified 5-stud body + 2-stud center collar with completely clear central bore
  const joinAngle = Math.PI / 6; // arcsin(0.5 / 1.0)
  const bodyShape = new THREE.Shape();
  bodyShape.absarc(-2, 0, 0.5, Math.PI / 2, (Math.PI * 3) / 2, false);
  bodyShape.absarc(
    0,
    0,
    1.0,
    Math.PI + joinAngle,
    Math.PI * 2 - joinAngle,
    false
  );
  bodyShape.absarc(2, 0, 0.5, -Math.PI / 2, Math.PI / 2, false);
  bodyShape.absarc(0, 0, 1.0, joinAngle, Math.PI - joinAngle, false);
  bodyShape.closePath();
  bodyShape.holes.push(
    createPinHolePath(-2, 0),
    createPinHolePath(2, 0),
    createCircleHolePath(0.82, 0, 0)
  );

  const bodyGeom = new THREE.ExtrudeGeometry(bodyShape, {
    depth: WORM_SLIDER_THICKNESS_STUDS,
    bevelEnabled: false,
    curveSegments: 32,
  });
  bodyGeom.translate(0, 0, -WORM_SLIDER_THICKNESS_STUDS / 2);
  bodyGeom.rotateX(-Math.PI / 2);

  const bodyMesh = new THREE.Mesh(bodyGeom, mat);
  bodyMesh.add(
    new THREE.LineSegments(new THREE.EdgesGeometry(bodyGeom, 25), edgeMat)
  );
  group.add(bodyMesh);

  // 2. Two perpendicular cross-axle bosses on +Z (axes parallel to X)
  const bossGeom = createExtrudedDiscGeometry({
    radius: 0.5,
    depth: 1,
    holes: [createAxleHolePath()],
    curveSegments: 24,
  });
  bossGeom.rotateY(Math.PI / 2);

  for (const bx of [-1.15, 1.15]) {
    const boss = new THREE.Mesh(bossGeom, mat);
    boss.position.set(bx, 0, 1.0);
    boss.add(
      new THREE.LineSegments(new THREE.EdgesGeometry(bossGeom, 25), edgeMat)
    );
    group.add(boss);
  }

  return group;
}
