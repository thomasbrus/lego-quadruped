import * as THREE from "three";

import { LEGO_COLORS } from "./palette";
import {
  createAxleHolePath,
  createExtrudedDiscGeometry,
  createPinHolePath,
} from "./primitives";

export const MOTOR_CABLE_EXIT_NAME = "cable-exit";

export interface AngularMotorOptions {
  name: string;
  /** Box length along X in studs. */
  length: number;
  /** Box height along Y in studs (excluding 1-stud top output cylinder). */
  boxHeight: number;
  /** Box width along Z in studs. */
  width: number;
  /** Center X position of the 3-stud output cylinder. */
  hubX: number;
}

/**
 * Shared builder for schematic LEGO Powered Up Angular Motors:
 * a light-gray box with a dark-gray 3-stud output cylinder extruding 1 stud
 * from the top (+Y) face, reusing shared cross-axle and pin-hole cutouts.
 */
export function createAngularMotorGroup({
  name,
  length,
  boxHeight,
  width,
  hubX,
}: AngularMotorOptions): THREE.Group {
  const group = new THREE.Group();
  group.name = name;

  const boxMat = new THREE.MeshStandardMaterial({
    color: LEGO_COLORS.lightBluishGray.fill,
    roughness: 0.5,
    metalness: 0.1,
  });
  const cylinderMat = new THREE.MeshStandardMaterial({
    color: LEGO_COLORS.darkBluishGray.fill,
    roughness: 0.5,
    metalness: 0.15,
  });

  const boxGeom = new THREE.BoxGeometry(length, boxHeight, width);
  const boxMesh = new THREE.Mesh(boxGeom, boxMat);
  boxMesh.add(
    new THREE.LineSegments(
      new THREE.EdgesGeometry(boxGeom),
      new THREE.LineBasicMaterial({
        color: LEGO_COLORS.lightBluishGray.edge,
        transparent: true,
        opacity: 0.45,
      })
    )
  );
  group.add(boxMesh);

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
  cylinderMesh.position.set(hubX, boxHeight / 2 + 0.5, 0);
  cylinderMesh.add(
    new THREE.LineSegments(
      new THREE.EdgesGeometry(hubGeom, 25),
      new THREE.LineBasicMaterial({
        color: LEGO_COLORS.darkBluishGray.edge,
        transparent: true,
        opacity: 0.45,
      })
    )
  );
  group.add(cylinderMesh);

  const cableExit = new THREE.Object3D();
  cableExit.name = MOTOR_CABLE_EXIT_NAME;
  cableExit.position.set(-length / 2, 0, 0);
  group.add(cableExit);

  return group;
}

/**
 * Part 88017 — Powered Up Large Angular Motor.
 * Envelope: 9 (L) x 4 (H) x 5 (W) studs (9x3x5 box + 1-stud top output cylinder).
 */
export function createLargeAngularMotorGroup(): THREE.Group {
  return createAngularMotorGroup({
    name: "large-angular-motor-88017",
    length: 9,
    boxHeight: 3,
    width: 5,
    hubX: 2.0,
  });
}

/**
 * Part 88018 — Powered Up Medium Angular Motor.
 * Envelope: 7 (L) x 4 (H) x 3 (W) studs (7x3x3 box + 1-stud top output cylinder).
 */
export function createMediumAngularMotorGroup(): THREE.Group {
  return createAngularMotorGroup({
    name: "medium-angular-motor-88018",
    length: 7,
    boxHeight: 3,
    width: 3,
    hubX: 2.0,
  });
}
