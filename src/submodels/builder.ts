import * as THREE from "three";

import { PARTS_CATALOG } from "@/parts";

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
  /** Center offset relative to the submodel origin, in LEGO studs [x, y, z]. */
  position: readonly [number, number, number];
  /** Optional Euler rotation in degrees [rx, ry, rz] (XYZ order). */
  rotationDeg?: readonly [number, number, number];
}

export interface SubmodelDefinition {
  id: string;
  getName: () => string;
  /** Modeled parts placed in the submodel. */
  parts: readonly SubmodelPartPlacement[];
  /** Named local attachment or joint reference points in LEGO studs. */
  anchors?: Readonly<Record<string, SubmodelAnchor>>;
  buildMesh: () => THREE.Group;
}

const DEG_TO_RAD = Math.PI / 180;

const PARTS_BY_ID = new Map(PARTS_CATALOG.map((part) => [part.id, part]));

export function createSubmodelGroup(
  name: string,
  parts: readonly SubmodelPartPlacement[]
): THREE.Group {
  const group = new THREE.Group();
  group.name = name;

  for (const placement of parts) {
    const partDef = PARTS_BY_ID.get(placement.partId);
    if (!partDef) {
      throw new Error(
        `Unknown partId "${placement.partId}" in submodel "${name}"`
      );
    }

    const partMesh = partDef.buildMesh();
    if (placement.label) {
      partMesh.name = placement.label;
    }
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
    buildMesh: () => createSubmodelGroup(config.id, config.parts),
  };
}
