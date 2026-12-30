import * as THREE from "three";

import { LEGO_COLORS } from "./palette";
import {
  createAxleHolePath,
  createCircleHolePath,
  createExtrudedDiscGeometry,
} from "./primitives";

/** Width of the 3482 wheel in studs (8 mm / 8 mm). */
const WHEEL_17X8_WIDTH_STUDS = 1.0;
/** Outer bead-flange radius of the 3482 wheel rim in studs (17.6 mm / 8 mm / 2). */
const WHEEL_17X8_RIM_RADIUS_STUDS = 1.1;
/** Outer radius of the recessed central barrel between the wheel flanges. */
const WHEEL_17X8_BARREL_OUTER_RADIUS_STUDS = 0.88;
/** Inner radius of the hollow rim barrel. */
const WHEEL_17X8_BARREL_INNER_RADIUS_STUDS = 0.72;

/** Width of the 58090 solid tire in studs (14 mm / 8 mm). */
const TIRE_30X14_WIDTH_STUDS = 1.75;
/** Outer radius of the 58090 solid tire in studs (30.4 mm / 8 mm / 2). */
const TIRE_30X14_OUTER_RADIUS_STUDS = 1.9;
/** Radial clearance between the tire inner seat and wheel rim to avoid z-fighting. */
const TIRE_RIM_CLEARANCE_STUDS = 0.02;

const RADIAL_SEGMENTS = 48;
const TIRE_TREAD_COLUMNS = 24;
const TIRE_TREAD_LUG_WIDTH_STUDS = 0.34;

function addSchematicMesh(
  group: THREE.Group,
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
  edgeMaterial: THREE.LineBasicMaterial,
  edgeThresholdDeg = 25
) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.add(
    new THREE.LineSegments(
      new THREE.EdgesGeometry(geometry, edgeThresholdDeg),
      edgeMaterial
    )
  );
  group.add(mesh);
}

/**
 * Creates a closed LatheGeometry revolved around the Y axis from a 2D (radius, y)
 * profile traced counter-clockwise so surface normals face outward.
 */
function createRevolvedYGeometry(
  profile: readonly [radius: number, y: number][],
  segments = RADIAL_SEGMENTS
): THREE.LatheGeometry {
  const points = profile.map(([r, y]) => new THREE.Vector2(r, y));
  return new THREE.LatheGeometry(points, segments);
}

/**
 * Part 3482 — Wheel 17 x 8 with Split Axle Hole (Yellow).
 * 2.2 studs outer rim diameter (17.6 mm) by 1 stud wide (8 mm), centered at
 * the origin lying flat in the XZ plane with the axle axis aligned to Y.
 * Features flanged bead lips, a recessed spoked web plate, and a central
 * cross-axle hub.
 */
export function createWheel17x8Group(): THREE.Group {
  const group = new THREE.Group();
  group.name = "wheel-17x8-3482";

  const color = LEGO_COLORS.yellow;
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

  const halfW = WHEEL_17X8_WIDTH_STUDS / 2;
  const rInner = WHEEL_17X8_BARREL_INNER_RADIUS_STUDS;
  const rBarrel = WHEEL_17X8_BARREL_OUTER_RADIUS_STUDS;
  const rRim = WHEEL_17X8_RIM_RADIUS_STUDS;

  const rimGeom = createRevolvedYGeometry([
    [rInner, -halfW],
    [rRim, -halfW],
    [rRim, -0.36],
    [rBarrel, -0.36],
    [rBarrel, 0.36],
    [rRim, 0.36],
    [rRim, halfW],
    [rInner, halfW],
    [rInner, -halfW],
  ]);
  addSchematicMesh(group, rimGeom, mat, edgeMat);

  const spokeHoleCount = 6;
  const spokeOrbitRadius = 0.56;
  const spokeHoleRadius = 0.09;
  const webHoles: THREE.Path[] = [createAxleHolePath()];
  for (let i = 0; i < spokeHoleCount; i++) {
    const angle = (i * Math.PI * 2) / spokeHoleCount;
    webHoles.push(
      createCircleHolePath(
        spokeHoleRadius,
        Math.cos(angle) * spokeOrbitRadius,
        Math.sin(angle) * spokeOrbitRadius
      )
    );
  }

  const webGeom = createExtrudedDiscGeometry({
    radius: rInner + 0.02,
    depth: 0.32,
    holes: webHoles,
    curveSegments: 36,
  });
  webGeom.rotateX(-Math.PI / 2);
  addSchematicMesh(group, webGeom, mat, edgeMat);

  const hubGeom = createExtrudedDiscGeometry({
    radius: 0.4,
    depth: WHEEL_17X8_WIDTH_STUDS,
    holes: [createAxleHolePath()],
    curveSegments: 24,
  });
  hubGeom.rotateX(-Math.PI / 2);
  addSchematicMesh(group, hubGeom, mat, edgeMat);

  return group;
}

function createTireTreadColumnGeometry(): THREE.ExtrudeGeometry {
  const rOuter = TIRE_30X14_OUTER_RADIUS_STUDS;
  const shapes: THREE.Shape[] = [];

  for (const sign of [-1, 1] as const) {
    const lug = new THREE.Shape();
    lug.moveTo(1.74, sign * 0.08);
    lug.lineTo(rOuter, sign * 0.08);
    lug.lineTo(rOuter - 0.04, sign * 0.68);
    lug.lineTo(1.74, sign * 0.68);
    lug.closePath();
    shapes.push(lug);
  }

  const geom = new THREE.ExtrudeGeometry(shapes, {
    depth: TIRE_TREAD_LUG_WIDTH_STUDS,
    bevelEnabled: false,
    curveSegments: 1,
  });
  geom.translate(0, 0, -TIRE_TREAD_LUG_WIDTH_STUDS / 2);
  return geom;
}

/**
 * Part 58090 — Tire 30.4 x 14 Solid (Black).
 * 3.8 studs outer diameter (30.4 mm) by 1.75 studs wide (14 mm), centered at
 * the origin lying flat in the XZ plane with the rotation axis aligned to Y.
 * Models a compact solid tire profile with dual-row tread lugs and an inner
 * seat sized to nest cleanly over part 3482.
 */
export function createTire30x14Group(): THREE.Group {
  const group = new THREE.Group();
  group.name = "tire-30x14-58090";

  const color = LEGO_COLORS.black;
  const mat = new THREE.MeshStandardMaterial({
    color: color.fill,
    roughness: 0.85,
    metalness: 0.05,
  });
  const edgeMat = new THREE.LineBasicMaterial({
    color: color.edge,
    transparent: true,
    opacity: 0.45,
  });

  const halfW = TIRE_30X14_WIDTH_STUDS / 2;
  const rRimSeat = WHEEL_17X8_RIM_RADIUS_STUDS + TIRE_RIM_CLEARANCE_STUDS;

  const tireGeom = createRevolvedYGeometry([
    [rRimSeat, -halfW],
    [1.62, -halfW],
    [1.76, -0.72],
    [1.82, 0],
    [1.76, 0.72],
    [1.62, halfW],
    [rRimSeat, halfW],
    [rRimSeat, -halfW],
  ]);
  addSchematicMesh(group, tireGeom, mat, edgeMat, 20);

  const treadGeom = createTireTreadColumnGeometry();
  const treadEdges = new THREE.EdgesGeometry(treadGeom, 25);
  for (let i = 0; i < TIRE_TREAD_COLUMNS; i++) {
    const lugMesh = new THREE.Mesh(treadGeom, mat);
    lugMesh.rotation.y = (i * Math.PI * 2) / TIRE_TREAD_COLUMNS;
    lugMesh.add(new THREE.LineSegments(treadEdges, edgeMat));
    group.add(lugMesh);
  }

  return group;
}
