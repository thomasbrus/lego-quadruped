import * as THREE from "three";

import { LEGO_COLORS } from "./palette";
import {
  createAxleHolePath,
  createCircleHolePath,
  createExtrudedDiscGeometry,
  createPinHolePath,
} from "./primitives";

class HelixCurve extends THREE.Curve<THREE.Vector3> {
  private readonly radius: number;
  private readonly length: number;
  private readonly turns: number;
  private readonly phase: number;

  constructor(radius: number, length: number, turns: number, phase = 0) {
    super();
    this.radius = radius;
    this.length = length;
    this.turns = turns;
    this.phase = phase;
  }

  override getPoint(t: number, target = new THREE.Vector3()): THREE.Vector3 {
    const x = (t - 0.5) * this.length;
    const angle = t * this.turns * Math.PI * 2 + this.phase;
    return target.set(
      x,
      Math.cos(angle) * this.radius,
      Math.sin(angle) * this.radius
    );
  }
}

/**
 * Part 73763 — Technic Gear Worm Screw 6L (Light Bluish Gray).
 * 6 studs long, 2 studs outer diameter, with a shared center cross-axle through-hole
 * and a coarse double-start helical thread.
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
    opacity: 0.4,
  });

  // Core shaft (6 studs long along X) with shared cross-axle cutout
  const coreGeom = createExtrudedDiscGeometry({
    radius: 0.62,
    depth: 6,
    holes: [createAxleHolePath()],
    curveSegments: 24,
  });
  coreGeom.rotateY(Math.PI / 2);

  const coreMesh = new THREE.Mesh(coreGeom, mat);
  coreMesh.add(
    new THREE.LineSegments(new THREE.EdgesGeometry(coreGeom, 30), edgeMat)
  );
  group.add(coreMesh);

  // Double-start coarse helical thread ridges (outer radius = 0.78 + 0.22 = 1.0 stud -> 2 studs Ø)
  const threadLength = 5.56;
  const helixRadius = 0.78;
  const tubeRadius = 0.22;
  const turns = 2.25;

  for (const phase of [0, Math.PI]) {
    const curve = new HelixCurve(helixRadius, threadLength, turns, phase);
    const tubeGeom = new THREE.TubeGeometry(curve, 64, tubeRadius, 10, false);
    const tubeMesh = new THREE.Mesh(tubeGeom, mat);
    group.add(tubeMesh);
  }

  return group;
}

/**
 * Part 7660 — Technic Axle and Pin Connector Perpendicular Double with Hole
 * for Worm Screw 6L (White).
 *
 * Standard LEGO Technic dimensions:
 * - Length (X): 5 studs (outer pin holes at x = ±2)
 * - Thickness (Z): 1 stud
 * - Height (Y): 2.5 studs (2-stud Ø center collar + two 1-stud perpendicular axle bosses on top)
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
    depth: 1,
    bevelEnabled: false,
    curveSegments: 32,
  });
  bodyGeom.translate(0, 0, -0.5);

  const bodyMesh = new THREE.Mesh(bodyGeom, mat);
  bodyMesh.add(
    new THREE.LineSegments(new THREE.EdgesGeometry(bodyGeom, 25), edgeMat)
  );
  group.add(bodyMesh);

  // 2. Two perpendicular cross-axle bosses on top (axes parallel to X)
  const bossGeom = createExtrudedDiscGeometry({
    radius: 0.5,
    depth: 1,
    holes: [createAxleHolePath()],
    curveSegments: 24,
  });
  bossGeom.rotateY(Math.PI / 2);

  for (const bx of [-1.15, 1.15]) {
    const boss = new THREE.Mesh(bossGeom, mat);
    boss.position.set(bx, 1.0, 0);
    boss.add(
      new THREE.LineSegments(new THREE.EdgesGeometry(bossGeom, 25), edgeMat)
    );
    group.add(boss);
  }

  return group;
}
