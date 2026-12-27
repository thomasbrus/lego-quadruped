import * as THREE from "three";

import { LEGO_COLORS, type LegoColorName } from "./palette";
import { createAxleShape, createExtrudedDiscGeometry } from "./primitives";

const AXLE_STOP_RADIUS_STUDS = 0.36;
const AXLE_STOP_THICKNESS_STUDS = 0.12;

export interface AxleOptions {
  /** Axle length along the X axis in LEGO studs (1 stud = 8 mm). */
  length: number;
  /** Official LEGO color name mapped to the schematic palette. */
  color?: LegoColorName;
  /** Optional Three.js group name. */
  name?: string;
}

/**
 * Parameterized base builder for schematic LEGO Technic cross-axles.
 * Centered at the origin and extruded along the X axis. Not listed in
 * PARTS_CATALOG directly; concrete lengths wrap this builder.
 */
export function createAxleGroup({
  length,
  color = "black",
  name = `axle-${length}l`,
}: AxleOptions): THREE.Group {
  const group = new THREE.Group();
  group.name = name;
  // Even-length axles span stud centers at half-integers along X; odd lengths center on 0.
  group.userData.gridOffset = {
    x: length % 2 === 0 ? 0.5 : 0,
    z: 0,
  };

  const palette = LEGO_COLORS[color];
  const geom = new THREE.ExtrudeGeometry(createAxleShape(), {
    depth: length,
    bevelEnabled: false,
    curveSegments: 1,
  });
  geom.translate(0, 0, -length / 2);
  geom.rotateY(Math.PI / 2);

  const mesh = new THREE.Mesh(
    geom,
    new THREE.MeshStandardMaterial({
      color: palette.fill,
      roughness: 0.45,
      metalness: 0.15,
    })
  );
  mesh.add(
    new THREE.LineSegments(
      new THREE.EdgesGeometry(geom, 25),
      new THREE.LineBasicMaterial({
        color: palette.edge,
        transparent: true,
        opacity: 0.55,
      })
    )
  );
  group.add(mesh);

  return group;
}

/** Part 3705 — Technic Axle 4L (Black, 4 studs / 32 mm). */
export function createAxle4LGroup(): THREE.Group {
  return createAxleGroup({
    length: 4,
    color: "black",
    name: "axle-4l-3705",
  });
}

/** Part 4519 — Technic Axle 3L (Yellow, 3 studs / 24 mm). */
export function createAxle3LGroup(): THREE.Group {
  return createAxleGroup({
    length: 3,
    color: "yellow",
    name: "axle-3l-4519",
  });
}

/**
 * Part 55013 — Technic, Axle 8L with Stop (Dark Bluish Gray, 8 studs / 64 mm).
 * Centered at the origin along X with the circular stop cap at the -X end
 * so rotating +90 deg around Z points the shaft straight upwards (+Y).
 */
export function createAxle8LWithStopGroup(): THREE.Group {
  const length = 8;
  const group = new THREE.Group();
  group.name = "axle-8l-stop-55013";
  group.userData.gridOffset = { x: 0.5, z: 0 };

  const palette = LEGO_COLORS.darkBluishGray;
  const meshMat = new THREE.MeshStandardMaterial({
    color: palette.fill,
    roughness: 0.45,
    metalness: 0.15,
  });
  const edgeMat = new THREE.LineBasicMaterial({
    color: palette.edge,
    transparent: true,
    opacity: 0.55,
  });

  const shaftLength = length - AXLE_STOP_THICKNESS_STUDS;
  const shaftGeom = new THREE.ExtrudeGeometry(createAxleShape(), {
    depth: shaftLength,
    bevelEnabled: false,
    curveSegments: 1,
  });
  shaftGeom.translate(0, 0, -shaftLength / 2);
  shaftGeom.rotateY(Math.PI / 2);

  const shaftMesh = new THREE.Mesh(shaftGeom, meshMat);
  shaftMesh.position.x = AXLE_STOP_THICKNESS_STUDS / 2;
  shaftMesh.add(
    new THREE.LineSegments(new THREE.EdgesGeometry(shaftGeom, 25), edgeMat)
  );
  group.add(shaftMesh);

  const stopGeom = createExtrudedDiscGeometry({
    radius: AXLE_STOP_RADIUS_STUDS,
    depth: AXLE_STOP_THICKNESS_STUDS,
    curveSegments: 24,
  });
  stopGeom.rotateY(Math.PI / 2);

  const stopMesh = new THREE.Mesh(stopGeom, meshMat);
  stopMesh.position.x = -length / 2 + AXLE_STOP_THICKNESS_STUDS / 2;
  stopMesh.add(
    new THREE.LineSegments(new THREE.EdgesGeometry(stopGeom, 25), edgeMat)
  );
  group.add(stopMesh);

  return group;
}
