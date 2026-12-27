import * as THREE from "three";

import { SCHEMATIC_COLORS } from "./palette";
import {
  createAxleHolePath,
  createExtrudedDiscGeometry,
  createPinHolePath,
} from "./primitives";

/**
 * Builds a schematic LEGO Powered Up Large Angular Motor (88017 / 54675)
 * as a light-gray box with a dark-gray output cylinder extruding from one side (top),
 * reusing shared cross-axle and pin-hole cutout primitives on the cylinder.
 *
 * Standard LEGO Technic dimensions (1 stud = 8 mm):
 * - Box:      9 studs (L, X) x 3 studs (H, Y) x 5 studs (W, Z)
 * - Cylinder: 3 studs diameter, extruding 1 stud from the top (+Y) face
 * - Envelope: 9 x 4 x 5 studs
 */
export function createLargeAngularMotorGroup(): THREE.Group {
  const group = new THREE.Group();
  group.name = "large-angular-motor-88017";

  const boxMat = new THREE.MeshStandardMaterial({
    color: SCHEMATIC_COLORS.slate400,
    roughness: 0.5,
    metalness: 0.1,
  });
  const cylinderMat = new THREE.MeshStandardMaterial({
    color: SCHEMATIC_COLORS.slate500,
    roughness: 0.5,
    metalness: 0.15,
  });

  // Main rectangular housing: 9 (X) x 3 (Y) x 5 (Z) studs
  const boxGeom = new THREE.BoxGeometry(9, 3, 5);
  const boxMesh = new THREE.Mesh(boxGeom, boxMat);
  boxMesh.add(
    new THREE.LineSegments(
      new THREE.EdgesGeometry(boxGeom),
      new THREE.LineBasicMaterial({
        color: SCHEMATIC_COLORS.slate600,
        transparent: true,
        opacity: 0.45,
      })
    )
  );
  group.add(boxMesh);

  // Dark-gray output cylinder extruding 1 stud from the top (+Y) face only,
  // with real shared center cross-axle and 4 radial pin-hole cutouts
  const hubX = 2.5;
  const hubGeom = createExtrudedDiscGeometry({
    radius: 1.5,
    depth: 1,
    holes: [
      createAxleHolePath(0, 0),
      createPinHolePath(1, 0),
      createPinHolePath(-1, 0),
      createPinHolePath(0, 1),
      createPinHolePath(0, -1),
    ],
    curveSegments: 36,
  });
  hubGeom.rotateX(-Math.PI / 2);

  const cylinderMesh = new THREE.Mesh(hubGeom, cylinderMat);
  cylinderMesh.position.set(hubX, 2.0, 0);
  cylinderMesh.add(
    new THREE.LineSegments(
      new THREE.EdgesGeometry(hubGeom, 25),
      new THREE.LineBasicMaterial({
        color: SCHEMATIC_COLORS.slate700,
        transparent: true,
        opacity: 0.45,
      })
    )
  );
  group.add(cylinderMesh);

  return group;
}
