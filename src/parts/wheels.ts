import * as THREE from "three";

import { LEGO_COLORS } from "./palette";
import {
  createAxleHolePath,
  createCircleHolePath,
  createExtrudedDiscGeometry,
} from "./primitives";

/** Width of both the 6579 tire and 6580 wheel in studs (28 mm / 8 mm). */
const WHEEL_43X28_WIDTH_STUDS = 3.5;
/** Outer radius of the 6579 balloon tire in studs (43.2 mm / 8 mm / 2). */
const TIRE_43X28_OUTER_RADIUS_STUDS = 2.7;
/** Outer bead-flange radius of the 6580 wheel rim in studs (30.4 mm / 8 mm / 2). */
const WHEEL_43X28_RIM_RADIUS_STUDS = 1.9;
/** Outer radius of the recessed rim barrel where the tire seats. */
const WHEEL_43X28_BARREL_OUTER_RADIUS_STUDS = 1.65;
/** Inner radius of the hollow rim barrel. */
const WHEEL_43X28_BARREL_INNER_RADIUS_STUDS = 1.45;
/** Axial thickness of each outer bead flange on the wheel rim. */
const WHEEL_43X28_FLANGE_THICKNESS_STUDS = 0.2;
/** Radial clearance between the tire inner seat and wheel rim to avoid z-fighting. */
const TIRE_RIM_CLEARANCE_STUDS = 0.02;

const RADIAL_SEGMENTS = 48;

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
 * Part 6580 — Wheel 43.2 x 28 Balloon Small (Yellow).
 * 3.8 studs outer rim diameter (30.4 mm) by 3.5 studs wide (28 mm), centered at
 * the origin lying flat in the XZ plane with the axle axis aligned to Y. Features
 * flanged bead lips, a recessed spoked web plate, and a central cross-axle hub.
 */
export function createWheel43x28Group(): THREE.Group {
  const group = new THREE.Group();
  group.name = "wheel-43x28-6580";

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

  const halfW = WHEEL_43X28_WIDTH_STUDS / 2;
  const flangeInnerZ = halfW - WHEEL_43X28_FLANGE_THICKNESS_STUDS;
  const rInner = WHEEL_43X28_BARREL_INNER_RADIUS_STUDS;
  const rBarrel = WHEEL_43X28_BARREL_OUTER_RADIUS_STUDS;
  const rRim = WHEEL_43X28_RIM_RADIUS_STUDS;

  const rimGeom = createRevolvedYGeometry([
    [rInner, -halfW],
    [rRim, -halfW],
    [rRim, -flangeInnerZ],
    [rBarrel, -flangeInnerZ],
    [rBarrel, flangeInnerZ],
    [rRim, flangeInnerZ],
    [rRim, halfW],
    [rInner, halfW],
    [rInner, -halfW],
  ]);
  addSchematicMesh(group, rimGeom, mat, edgeMat);

  const spokeHoleCount = 6;
  const spokeOrbitRadius = 0.95;
  const spokeHoleRadius = 0.22;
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
    radius: rInner + 0.03,
    depth: 0.45,
    holes: webHoles,
    curveSegments: 36,
  });
  webGeom.rotateX(-Math.PI / 2);
  addSchematicMesh(group, webGeom, mat, edgeMat);

  const hubGeom = createExtrudedDiscGeometry({
    radius: 0.55,
    depth: 3.0,
    holes: [createAxleHolePath()],
    curveSegments: 24,
  });
  hubGeom.rotateX(-Math.PI / 2);
  addSchematicMesh(group, hubGeom, mat, edgeMat);

  return group;
}

/**
 * Part 6579 — Tire 43.2 x 28 S Balloon Small (Black).
 * 5.4 studs outer diameter (43.2 mm) by 3.5 studs wide (28 mm), centered at the
 * origin lying flat in the XZ plane with the rotation axis aligned to Y. Models
 * a schematic balloon profile with rounded shoulders, a subtle center groove,
 * and an inner seat sized to nest cleanly over part 6580.
 */
export function createTire43x28Group(): THREE.Group {
  const group = new THREE.Group();
  group.name = "tire-43x28-6579";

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

  const halfW = WHEEL_43X28_WIDTH_STUDS / 2;
  const flangeInnerZ = halfW - WHEEL_43X28_FLANGE_THICKNESS_STUDS;
  const rRimSeat = WHEEL_43X28_RIM_RADIUS_STUDS + TIRE_RIM_CLEARANCE_STUDS;
  const rBarrelSeat =
    WHEEL_43X28_BARREL_OUTER_RADIUS_STUDS + TIRE_RIM_CLEARANCE_STUDS;
  const rOuter = TIRE_43X28_OUTER_RADIUS_STUDS;

  const tireGeom = createRevolvedYGeometry([
    // Outer balloon profile (bottom sidewall -> tread -> top sidewall)
    [rRimSeat, -halfW],
    [2.32, -halfW],
    [2.58, -1.55],
    [rOuter, -1.25],
    [rOuter, -0.16],
    [rOuter - 0.06, -0.07],
    [rOuter - 0.06, 0.07],
    [rOuter, 0.16],
    [rOuter, 1.25],
    [2.58, 1.55],
    [2.32, halfW],
    [rRimSeat, halfW],
    // Inner rim seat (clears the 6580 bead flanges and barrel)
    [rRimSeat, flangeInnerZ],
    [rBarrelSeat, flangeInnerZ],
    [rBarrelSeat, -flangeInnerZ],
    [rRimSeat, -flangeInnerZ],
    [rRimSeat, -halfW],
  ]);
  addSchematicMesh(group, tireGeom, mat, edgeMat, 20);

  return group;
}
