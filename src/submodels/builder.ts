import * as THREE from "three";

import { PARTS_CATALOG, SCHEMATIC_COLORS } from "@/parts";

export interface SubmodelDimensions {
  /** Length along X in LEGO studs. */
  x: number;
  /** Height along Y in LEGO studs. */
  y: number;
  /** Width along Z in LEGO studs. */
  z: number;
}

export interface SubmodelAnchor {
  /** Local position relative to the submodel center, in LEGO studs [x, y, z]. */
  position: readonly [number, number, number];
  /** Optional local Euler rotation in degrees [rx, ry, rz] (XYZ order). */
  rotationDeg?: readonly [number, number, number];
}

export interface SubmodelPartPlacement {
  /** Part ID matching an entry in PARTS_CATALOG (e.g. "45601", "88017"). */
  partId: string;
  /** Optional label for distinguishing multiple instances of the same part. */
  label?: string;
  /** Center offset relative to the submodel frame center, in LEGO studs [x, y, z]. */
  position: readonly [number, number, number];
  /** Optional Euler rotation in degrees [rx, ry, rz] (XYZ order). */
  rotationDeg?: readonly [number, number, number];
}

export interface SubmodelDefinition {
  id: string;
  getName: () => string;
  /** Outer frame dimensions in LEGO studs, representing unmodeled support structure. */
  dimensions: SubmodelDimensions;
  /** Modeled parts placed inside the submodel frame. */
  parts: readonly SubmodelPartPlacement[];
  /** Named local attachment or joint reference points in LEGO studs. */
  anchors?: Readonly<Record<string, SubmodelAnchor>>;
  buildMesh: () => THREE.Group;
}

const DEG_TO_RAD = Math.PI / 180;

function createFrameGroup(dimensions: SubmodelDimensions): THREE.Group {
  const frame = new THREE.Group();
  frame.name = "submodel-frame";
  frame.userData.isFrame = true;

  const boxGeom = new THREE.BoxGeometry(
    dimensions.x,
    dimensions.y,
    dimensions.z
  );

  const fillMesh = new THREE.Mesh(
    boxGeom,
    new THREE.MeshStandardMaterial({
      color: SCHEMATIC_COLORS.sky400,
      transparent: true,
      opacity: 0.1,
      roughness: 0.3,
      metalness: 0.0,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  fillMesh.renderOrder = 2;
  frame.add(fillMesh);

  const edges = new THREE.LineSegments(
    new THREE.EdgesGeometry(boxGeom),
    new THREE.LineBasicMaterial({
      color: SCHEMATIC_COLORS.sky300,
      transparent: true,
      opacity: 0.6,
    })
  );
  edges.renderOrder = 3;
  frame.add(edges);

  return frame;
}

const PARTS_BY_ID = new Map(PARTS_CATALOG.map((part) => [part.id, part]));

export function createSubmodelGroup(
  name: string,
  dimensions: SubmodelDimensions,
  parts: readonly SubmodelPartPlacement[]
): THREE.Group {
  const group = new THREE.Group();
  group.name = name;
  group.userData.gridOffset = {
    x: dimensions.x % 2 === 0 ? 0.5 : 0,
    z: dimensions.z % 2 === 0 ? 0.5 : 0,
  };

  group.add(createFrameGroup(dimensions));

  for (const placement of parts) {
    const partDef = PARTS_BY_ID.get(placement.partId);
    if (!partDef) {
      throw new Error(
        `Unknown partId "${placement.partId}" in submodel "${name}"`
      );
    }

    const partMesh = partDef.buildMesh();
    partMesh.position.set(
      placement.position[0],
      placement.position[1],
      placement.position[2]
    );

    if (placement.rotationDeg) {
      partMesh.rotation.set(
        placement.rotationDeg[0] * DEG_TO_RAD,
        placement.rotationDeg[1] * DEG_TO_RAD,
        placement.rotationDeg[2] * DEG_TO_RAD
      );
    }

    group.add(partMesh);
  }

  return group;
}

export function defineSubmodel(
  config: Omit<SubmodelDefinition, "buildMesh">
): SubmodelDefinition {
  return {
    ...config,
    buildMesh: () =>
      createSubmodelGroup(config.id, config.dimensions, config.parts),
  };
}
