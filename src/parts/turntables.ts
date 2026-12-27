import * as THREE from "three";

import { LEGO_COLORS } from "./palette";
import {
  createCircleHolePath,
  createExtrudedDiscGeometry,
  createSimpleGearShape,
  createTechnicBeamGeometry,
} from "./primitives";

/** Center through-hole radius of the 60-tooth turntable (3 studs diameter). */
const TURNTABLE_BORE_RADIUS_STUDS = 1.5;
/** Outer radius of the turntable base flange (6.75 studs diameter). */
const TURNTABLE_BASE_RADIUS_STUDS = 3.375;
/** Inner radius of the turntable top's underside recess (clears the base flange). */
const TURNTABLE_TOP_RECESS_RADIUS_STUDS = 3.4;
/** Depth of the underside recess and matching height of the base flange. */
const TURNTABLE_FLANGE_HEIGHT_STUDS = 0.3;
/** Thickness of the turntable top's upper web plate (sums with flange recess to 1 stud). */
const TURNTABLE_TOP_WEB_HEIGHT_STUDS = 0.7;

/**
 * Adds two parallel 3-hole Technic beam lugs along X at Z = ±2 studs,
 * reusing the shared createTechnicBeamGeometry primitive.
 */
function addTurntableMountingLugs(
  group: THREE.Group,
  yOffset: number,
  material: THREE.Material,
  edgeMaterial: THREE.LineBasicMaterial
) {
  const lugGeom = createTechnicBeamGeometry(3, 1);

  for (const side of [-1, 1] as const) {
    const lug = new THREE.Mesh(lugGeom, material);
    lug.position.set(0, yOffset, side * 2);
    lug.add(
      new THREE.LineSegments(new THREE.EdgesGeometry(lugGeom, 25), edgeMaterial)
    );
    group.add(lug);
  }
}

/**
 * Part 18938 — Technic Gear 60 Tooth Turntable Top.
 * 60-tooth gear ring (7.5 studs pitch Ø, 1 stud total rim height) with a
 * 3-stud center bore, a recessed underside cutout (6.8 studs Ø x 0.3 deep)
 * that accepts the turntable base flange, and two parallel 3-hole mounting lugs
 * on top (total height: 2 studs).
 */
export function createTurntable60TTopGroup(): THREE.Group {
  const group = new THREE.Group();
  group.name = "turntable-60t-top-18938";

  const mat = new THREE.MeshStandardMaterial({
    color: LEGO_COLORS.black.fill,
    roughness: 0.45,
    metalness: 0.15,
  });
  const edgeMat = new THREE.LineBasicMaterial({
    color: LEGO_COLORS.black.edge,
    transparent: true,
    opacity: 0.4,
  });

  // Upper web plate (y = -0.7 to 0.0) with 3-stud center bore
  const webGeom = new THREE.ExtrudeGeometry(
    createSimpleGearShape(60, [
      createCircleHolePath(TURNTABLE_BORE_RADIUS_STUDS),
    ]),
    {
      depth: TURNTABLE_TOP_WEB_HEIGHT_STUDS,
      bevelEnabled: false,
      curveSegments: 24,
    }
  );
  webGeom.translate(0, 0, -TURNTABLE_TOP_WEB_HEIGHT_STUDS / 2);
  webGeom.rotateX(-Math.PI / 2);

  const webMesh = new THREE.Mesh(webGeom, mat);
  webMesh.position.y = -TURNTABLE_TOP_WEB_HEIGHT_STUDS / 2;
  webMesh.add(
    new THREE.LineSegments(new THREE.EdgesGeometry(webGeom, 25), edgeMat)
  );
  group.add(webMesh);

  // Lower toothed skirt (y = -1.0 to -0.7) with 6.8-stud Ø underside cutout
  // so the 6.75-stud Ø turntable base flange nests cleanly inside
  const skirtGeom = new THREE.ExtrudeGeometry(
    createSimpleGearShape(60, [
      createCircleHolePath(TURNTABLE_TOP_RECESS_RADIUS_STUDS),
    ]),
    {
      depth: TURNTABLE_FLANGE_HEIGHT_STUDS,
      bevelEnabled: false,
      curveSegments: 36,
    }
  );
  skirtGeom.translate(0, 0, -TURNTABLE_FLANGE_HEIGHT_STUDS / 2);
  skirtGeom.rotateX(-Math.PI / 2);

  const skirtMesh = new THREE.Mesh(skirtGeom, mat);
  skirtMesh.position.y =
    -TURNTABLE_TOP_WEB_HEIGHT_STUDS - TURNTABLE_FLANGE_HEIGHT_STUDS / 2;
  skirtMesh.add(
    new THREE.LineSegments(new THREE.EdgesGeometry(skirtGeom, 25), edgeMat)
  );
  group.add(skirtMesh);

  // Two parallel 3-hole Technic mounting lugs on top (y = 0.0 to +1.0)
  addTurntableMountingLugs(group, 0.5, mat, edgeMat);

  return group;
}

/**
 * Part 18939 — Technic Gear 60 Tooth Turntable Base.
 * Smooth circular flange (6.75 studs outer Ø x 0.3 thick) that nests into
 * the turntable top's underside cutout, with a 3-stud center bore and two
 * parallel 3-hole Technic mounting lugs underneath (total height: 1.3 studs).
 */
export function createTurntable60TBaseGroup(): THREE.Group {
  const group = new THREE.Group();
  group.name = "turntable-60t-base-18939";

  const mat = new THREE.MeshStandardMaterial({
    color: LEGO_COLORS.lightBluishGray.fill,
    roughness: 0.45,
    metalness: 0.1,
  });
  const edgeMat = new THREE.LineBasicMaterial({
    color: LEGO_COLORS.lightBluishGray.edge,
    transparent: true,
    opacity: 0.45,
  });

  const flangeGeom = createExtrudedDiscGeometry({
    radius: TURNTABLE_BASE_RADIUS_STUDS,
    depth: TURNTABLE_FLANGE_HEIGHT_STUDS,
    holes: [createCircleHolePath(TURNTABLE_BORE_RADIUS_STUDS)],
    curveSegments: 48,
  });
  flangeGeom.rotateX(-Math.PI / 2);

  const flangeMesh = new THREE.Mesh(flangeGeom, mat);
  flangeMesh.position.y = TURNTABLE_FLANGE_HEIGHT_STUDS / 2;
  flangeMesh.add(
    new THREE.LineSegments(new THREE.EdgesGeometry(flangeGeom, 25), edgeMat)
  );
  group.add(flangeMesh);

  // Two parallel 3-hole Technic mounting lugs underneath (y = -1.0 to 0.0)
  addTurntableMountingLugs(group, -0.5, mat, edgeMat);

  return group;
}
