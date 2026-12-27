import * as THREE from "three";

import {
  getActuatorChassisPartTarget,
  getHubChassisPartTarget,
  resolveChassisPartObject,
} from "@/assembly";
import {
  getHubMappings,
  isSameHardwareHighlight,
  type HardwareHighlight,
} from "@/hubs";

const HIGHLIGHT_EMISSIVE_COLOR = 0x38bdf8;
const HIGHLIGHT_PRIMARY_EMISSIVE_INTENSITY = 0.45;
const HIGHLIGHT_SECONDARY_EMISSIVE_INTENSITY = 0.2;
const HIGHLIGHT_DIMMED_OPACITY = 0.16;

interface SavedMaterialState {
  readonly transparent: boolean;
  readonly opacity: number;
  readonly depthWrite: boolean;
  readonly emissiveHex: number | null;
  readonly emissiveIntensity: number | null;
}

function collectObjectMaterials(
  roots: readonly THREE.Object3D[],
  target: Set<THREE.Material>
): void {
  for (const root of roots) {
    root.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh || obj instanceof THREE.Line)) return;
      if (Array.isArray(obj.material)) {
        for (const mat of obj.material) {
          target.add(mat);
        }
      } else {
        target.add(obj.material);
      }
    });
  }
}

export class HardwareHighlighter {
  private readonly originalMaterialStates = new Map<
    THREE.Material,
    SavedMaterialState
  >();
  private currentHighlight: HardwareHighlight | null = null;

  public apply(
    bodyGroup: THREE.Object3D,
    highlight: HardwareHighlight | null
  ): void {
    if (
      this.currentHighlight === highlight ||
      (highlight !== null &&
        isSameHardwareHighlight(this.currentHighlight, highlight))
    ) {
      return;
    }
    this.currentHighlight = highlight;

    const primaryRoots: THREE.Object3D[] = [];
    const secondaryRoots: THREE.Object3D[] = [];

    if (highlight) {
      const hubObject = resolveChassisPartObject(
        bodyGroup,
        getHubChassisPartTarget(highlight.hubId)
      );
      if (highlight.kind === "hub") {
        if (hubObject) primaryRoots.push(hubObject);
        for (const mapping of getHubMappings(highlight.hubId)) {
          const motorObject = resolveChassisPartObject(
            bodyGroup,
            getActuatorChassisPartTarget(mapping.legId, mapping.role)
          );
          if (motorObject) secondaryRoots.push(motorObject);
        }
      } else {
        const motorObject = resolveChassisPartObject(
          bodyGroup,
          getActuatorChassisPartTarget(highlight.legId, highlight.role)
        );
        if (motorObject) primaryRoots.push(motorObject);
        if (hubObject) secondaryRoots.push(hubObject);
      }
    }

    const primaryMaterials = new Set<THREE.Material>();
    const secondaryMaterials = new Set<THREE.Material>();
    collectObjectMaterials(primaryRoots, primaryMaterials);
    collectObjectMaterials(secondaryRoots, secondaryMaterials);

    const visitedMaterials = new Set<THREE.Material>();
    bodyGroup.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh || obj instanceof THREE.Line)) return;
      const materials = Array.isArray(obj.material)
        ? obj.material
        : [obj.material];
      for (const mat of materials) {
        if (visitedMaterials.has(mat)) continue;
        visitedMaterials.add(mat);

        const saved = this.getOrSaveMaterialState(mat);
        const prevTransparent = mat.transparent;
        if (!highlight) {
          this.restoreMaterialState(mat, saved);
        } else if (primaryMaterials.has(mat)) {
          this.restoreMaterialState(mat, saved);
          if (mat instanceof THREE.MeshStandardMaterial) {
            mat.emissive.setHex(HIGHLIGHT_EMISSIVE_COLOR);
            mat.emissiveIntensity = HIGHLIGHT_PRIMARY_EMISSIVE_INTENSITY;
          }
        } else if (secondaryMaterials.has(mat)) {
          this.restoreMaterialState(mat, saved);
          if (mat instanceof THREE.MeshStandardMaterial) {
            mat.emissive.setHex(HIGHLIGHT_EMISSIVE_COLOR);
            mat.emissiveIntensity = HIGHLIGHT_SECONDARY_EMISSIVE_INTENSITY;
          }
        } else {
          this.restoreMaterialState(mat, saved);
          mat.transparent = true;
          mat.opacity = Math.min(saved.opacity, HIGHLIGHT_DIMMED_OPACITY);
          mat.depthWrite = false;
        }
        if (mat.transparent !== prevTransparent) {
          mat.needsUpdate = true;
        }
      }
    });
  }

  private getOrSaveMaterialState(mat: THREE.Material): SavedMaterialState {
    const existing = this.originalMaterialStates.get(mat);
    if (existing) return existing;

    const isStandard = mat instanceof THREE.MeshStandardMaterial;
    const saved: SavedMaterialState = {
      transparent: mat.transparent,
      opacity: mat.opacity,
      depthWrite: mat.depthWrite,
      emissiveHex: isStandard ? mat.emissive.getHex() : null,
      emissiveIntensity: isStandard ? mat.emissiveIntensity : null,
    };
    this.originalMaterialStates.set(mat, saved);
    return saved;
  }

  private restoreMaterialState(
    mat: THREE.Material,
    saved: SavedMaterialState
  ): void {
    mat.transparent = saved.transparent;
    mat.opacity = saved.opacity;
    mat.depthWrite = saved.depthWrite;
    if (
      mat instanceof THREE.MeshStandardMaterial &&
      saved.emissiveHex !== null &&
      saved.emissiveIntensity !== null
    ) {
      mat.emissive.setHex(saved.emissiveHex);
      mat.emissiveIntensity = saved.emissiveIntensity;
    }
  }
}
