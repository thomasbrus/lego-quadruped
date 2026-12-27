import * as THREE from "three";

const SHARED_GEOMETRY_FLAG = "sharedGeometry";

export function isSharedGeometry(geometry: THREE.BufferGeometry): boolean {
  return geometry.userData[SHARED_GEOMETRY_FLAG] === true;
}

function markSharedGeometries(root: THREE.Object3D): void {
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh || obj instanceof THREE.Line) {
      obj.geometry.userData[SHARED_GEOMETRY_FLAG] = true;
    }
  });
}

function cloneMaterialsForInstance(root: THREE.Object3D): void {
  const clonedMaterials = new Map<THREE.Material, THREE.Material>();

  const cloneMaterial = (mat: THREE.Material): THREE.Material => {
    let cloned = clonedMaterials.get(mat);
    if (!cloned) {
      cloned = mat.clone();
      clonedMaterials.set(mat, cloned);
    }
    return cloned;
  };

  root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh || obj instanceof THREE.Line)) return;
    if (Array.isArray(obj.material)) {
      obj.material = obj.material.map(cloneMaterial);
    } else {
      obj.material = cloneMaterial(obj.material);
    }
  });
}

/**
 * Wraps a part mesh builder so its geometries are constructed once and shared
 * across all instances, while materials are cloned per instance so per-part
 * highlighting and scene disposal remain independent.
 */
export function createCachedPartMeshBuilder(
  buildMesh: () => THREE.Group
): () => THREE.Group {
  let template: THREE.Group | null = null;

  return () => {
    if (!template) {
      template = buildMesh();
      markSharedGeometries(template);
    }
    const instance = template.clone(true);
    cloneMaterialsForInstance(instance);
    return instance;
  };
}

/**
 * Disposes all materials, sprite textures, and non-shared geometries in a
 * Three.js object subtree while keeping cached part geometries intact.
 */
export function disposeObject3D(root: THREE.Object3D): void {
  const disposedGeometries = new Set<THREE.BufferGeometry>();
  const disposedMaterials = new Set<THREE.Material>();

  const disposeMaterial = (mat: THREE.Material) => {
    if (disposedMaterials.has(mat)) return;
    disposedMaterials.add(mat);
    mat.dispose();
  };

  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh || obj instanceof THREE.Line) {
      if (
        !isSharedGeometry(obj.geometry) &&
        !disposedGeometries.has(obj.geometry)
      ) {
        disposedGeometries.add(obj.geometry);
        obj.geometry.dispose();
      }
      if (Array.isArray(obj.material)) {
        obj.material.forEach(disposeMaterial);
      } else {
        disposeMaterial(obj.material);
      }
    } else if (obj instanceof THREE.Sprite) {
      obj.material.map?.dispose();
      disposeMaterial(obj.material);
    }
  });
}
