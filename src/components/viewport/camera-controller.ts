import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";

import { isVec3Tuple, type Vec3Tuple } from "@/lib/hmr-camera-state";

import { SpacePanController } from "./space-pan-controller";

export type CameraView =
  "iso" | "front" | "back" | "left" | "right" | "top" | "bottom";

export type ProjectionMode = "perspective" | "orthographic";

export interface CameraState {
  projectionMode: ProjectionMode;
  view: CameraView;
  position: Vec3Tuple;
  target: Vec3Tuple;
  orthoZoom: number;
}

const VALID_CAMERA_VIEWS: ReadonlySet<string> = new Set<CameraView>([
  "iso",
  "front",
  "back",
  "left",
  "right",
  "top",
  "bottom",
]);

const VALID_PROJECTION_MODES: ReadonlySet<string> = new Set<ProjectionMode>([
  "perspective",
  "orthographic",
]);

export function parseCameraState(value: unknown): CameraState | null {
  if (!value || typeof value !== "object") return null;

  const candidate = value as Record<string, unknown>;
  if (
    typeof candidate.projectionMode !== "string" ||
    !VALID_PROJECTION_MODES.has(candidate.projectionMode) ||
    typeof candidate.view !== "string" ||
    !VALID_CAMERA_VIEWS.has(candidate.view) ||
    !isVec3Tuple(candidate.position) ||
    !isVec3Tuple(candidate.target) ||
    typeof candidate.orthoZoom !== "number" ||
    !Number.isFinite(candidate.orthoZoom) ||
    candidate.orthoZoom <= 0
  ) {
    return null;
  }

  return {
    projectionMode: candidate.projectionMode as ProjectionMode,
    view: candidate.view as CameraView,
    position: candidate.position,
    target: candidate.target,
    orthoZoom: candidate.orthoZoom,
  };
}

export interface CameraRigOptions {
  domElement: HTMLElement;
  fovDeg: number;
  near: number;
  far: number;
  orthoNear: number;
  orthoFar: number;
  aspect: number;
  defaultTarget: THREE.Vector3;
  defaultCameraPos: THREE.Vector3;
  minDistance: number;
  maxDistance: number;
  minZoom?: number;
  maxZoom?: number;
  zoomFactor?: number;
  enablePan?: boolean;
  enableZoom?: boolean;
  requireHoverForSpacePan?: boolean;
  onCameraChange?: (state: CameraState) => void;
  onControlsChange?: () => void;
  onViewReset?: () => void;
  onViewSelected?: (view: CameraView) => void;
}

export class CameraRig {
  public readonly perspectiveCamera: THREE.PerspectiveCamera;
  public readonly orthoCamera: THREE.OrthographicCamera;
  public activeCamera: THREE.PerspectiveCamera | THREE.OrthographicCamera;
  public readonly controls: OrbitControls;
  private readonly spacePanController: SpacePanController | null;
  private readonly defaultTarget: THREE.Vector3;
  private readonly defaultCameraPos: THREE.Vector3;
  private readonly defaultDistance: number;
  private readonly orthoHalfHeight: number;
  private readonly minDistance: number;
  private readonly maxDistance: number;
  private readonly minZoom: number;
  private readonly maxZoom: number;
  private readonly zoomFactor: number;
  private readonly onCameraChange?: (state: CameraState) => void;
  private readonly onControlsChange?: () => void;
  private readonly onViewReset?: () => void;
  private readonly onViewSelected?: (view: CameraView) => void;
  private projectionMode: ProjectionMode = "perspective";
  private currentView: CameraView = "iso";
  private cameraCustomized = false;

  constructor(options: CameraRigOptions) {
    this.defaultTarget = options.defaultTarget.clone();
    this.defaultCameraPos = options.defaultCameraPos.clone();
    this.defaultDistance = this.defaultCameraPos.distanceTo(this.defaultTarget);
    this.orthoHalfHeight =
      this.defaultDistance *
      Math.tan(THREE.MathUtils.degToRad(options.fovDeg / 2));
    this.minDistance = options.minDistance;
    this.maxDistance = options.maxDistance;
    this.minZoom = options.minZoom ?? 0.4;
    this.maxZoom = options.maxZoom ?? 4;
    this.zoomFactor = options.zoomFactor ?? 1.25;
    this.onCameraChange = options.onCameraChange;
    this.onControlsChange = options.onControlsChange;
    this.onViewReset = options.onViewReset;
    this.onViewSelected = options.onViewSelected;

    this.perspectiveCamera = new THREE.PerspectiveCamera(
      options.fovDeg,
      options.aspect,
      options.near,
      options.far
    );
    this.orthoCamera = new THREE.OrthographicCamera(
      -1,
      1,
      1,
      -1,
      options.orthoNear,
      options.orthoFar
    );
    this.activeCamera = this.perspectiveCamera;

    this.controls = new OrbitControls(this.activeCamera, options.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.enablePan = options.enablePan ?? true;
    this.controls.enableZoom = options.enableZoom ?? true;
    this.controls.minDistance = this.minDistance;
    this.controls.maxDistance = this.maxDistance;
    this.controls.minZoom = this.minZoom;
    this.controls.maxZoom = this.maxZoom;
    this.controls.addEventListener("start", this.handleControlsStart);
    this.controls.addEventListener("change", this.handleControlsChange);
    this.controls.addEventListener("end", this.handleControlsEnd);

    this.spacePanController = this.controls.enablePan
      ? new SpacePanController(
          this.controls,
          options.domElement,
          options.requireHoverForSpacePan ? { requireHover: true } : undefined
        )
      : null;
  }

  private handleControlsStart = () => {
    this.cameraCustomized = true;
  };

  private handleControlsChange = () => {
    this.onControlsChange?.();
  };

  private handleControlsEnd = () => {
    this.cameraCustomized = true;
    this.emitCameraState();
  };

  public emitCameraState(): void {
    this.onCameraChange?.(this.getCameraState());
  }

  public getCurrentView(): CameraView {
    return this.currentView;
  }

  public hasCustomCameraState(): boolean {
    return this.cameraCustomized;
  }

  public markCustomized(): void {
    this.cameraCustomized = true;
  }

  public setAspect(aspect: number): void {
    this.perspectiveCamera.aspect = aspect;
    this.perspectiveCamera.updateProjectionMatrix();

    const halfWidth = this.orthoHalfHeight * aspect;
    this.orthoCamera.left = -halfWidth;
    this.orthoCamera.right = halfWidth;
    this.orthoCamera.top = this.orthoHalfHeight;
    this.orthoCamera.bottom = -this.orthoHalfHeight;
    this.orthoCamera.updateProjectionMatrix();
  }

  public getCameraState(): CameraState {
    const pos = this.activeCamera.position;
    const target = this.controls.target;
    return {
      projectionMode: this.projectionMode,
      view: this.currentView,
      position: [pos.x, pos.y, pos.z],
      target: [target.x, target.y, target.z],
      orthoZoom: this.orthoCamera.zoom,
    };
  }

  public applyCameraState(state: CameraState): void {
    this.projectionMode = state.projectionMode;
    this.currentView = state.view;
    this.activeCamera =
      state.projectionMode === "orthographic"
        ? this.orthoCamera
        : this.perspectiveCamera;
    this.controls.object = this.activeCamera;
    this.orthoCamera.zoom = THREE.MathUtils.clamp(
      state.orthoZoom,
      this.minZoom,
      this.maxZoom
    );
    this.orthoCamera.updateProjectionMatrix();
    this.activeCamera.position.set(
      state.position[0],
      state.position[1],
      state.position[2]
    );
    this.controls.target.set(state.target[0], state.target[1], state.target[2]);
    this.controls.update();
    this.onViewSelected?.(state.view);
    this.cameraCustomized = true;
  }

  public setProjectionMode(mode: ProjectionMode): boolean {
    if (this.projectionMode === mode) return false;

    const target = this.controls.target;
    if (mode === "orthographic") {
      const offset = this.perspectiveCamera.position.clone().sub(target);
      const currentDistance = offset.length() || this.defaultDistance;
      this.orthoCamera.position.copy(this.perspectiveCamera.position);
      this.orthoCamera.zoom = THREE.MathUtils.clamp(
        this.defaultDistance / currentDistance,
        this.minZoom,
        this.maxZoom
      );
      this.orthoCamera.updateProjectionMatrix();
      this.activeCamera = this.orthoCamera;
    } else {
      const offset = this.orthoCamera.position.clone().sub(target);
      const nextDistance = THREE.MathUtils.clamp(
        this.defaultDistance / this.orthoCamera.zoom,
        this.minDistance,
        this.maxDistance
      );
      if (offset.lengthSq() > 0) {
        offset.setLength(nextDistance);
      } else {
        offset.copy(this.defaultCameraPos).sub(this.defaultTarget);
      }
      this.perspectiveCamera.position.copy(target).add(offset);
      this.activeCamera = this.perspectiveCamera;
    }

    this.projectionMode = mode;
    this.controls.object = this.activeCamera;
    this.controls.update();
    this.cameraCustomized = true;
    this.emitCameraState();
    return true;
  }

  public resetCamera(): void {
    this.projectionMode = "perspective";
    this.currentView = "iso";
    this.activeCamera = this.perspectiveCamera;
    this.controls.object = this.perspectiveCamera;
    this.orthoCamera.zoom = 1;
    this.orthoCamera.updateProjectionMatrix();
    this.perspectiveCamera.position.copy(this.defaultCameraPos);
    this.controls.target.copy(this.defaultTarget);
    this.onViewReset?.();
    this.controls.update();
    this.cameraCustomized = false;
  }

  public setCameraView(view: CameraView): void {
    if (view === "iso") {
      this.resetCamera();
      return;
    }

    this.projectionMode = "orthographic";
    this.currentView = view;
    this.activeCamera = this.orthoCamera;
    this.controls.object = this.orthoCamera;
    this.orthoCamera.zoom = 1;
    this.orthoCamera.updateProjectionMatrix();

    const d = this.defaultDistance;
    const t = this.defaultTarget;
    switch (view) {
      case "front":
        this.orthoCamera.position.set(t.x + d, t.y, t.z);
        break;
      case "back":
        this.orthoCamera.position.set(t.x - d, t.y, t.z);
        break;
      case "left":
        this.orthoCamera.position.set(t.x, t.y, t.z - d);
        break;
      case "right":
        this.orthoCamera.position.set(t.x, t.y, t.z + d);
        break;
      case "top":
        this.orthoCamera.position.set(t.x, t.y + d, t.z + 0.001);
        break;
      case "bottom":
        this.orthoCamera.position.set(t.x, t.y - d, t.z + 0.001);
        break;
    }

    this.controls.target.copy(t);
    this.onViewSelected?.(view);
    this.controls.update();
    this.cameraCustomized = true;
    this.emitCameraState();
  }

  public zoomIn(): void {
    this.zoomBy(1 / this.zoomFactor);
  }

  public zoomOut(): void {
    this.zoomBy(this.zoomFactor);
  }

  private zoomBy(factor: number): void {
    if (this.projectionMode === "orthographic") {
      this.orthoCamera.zoom = THREE.MathUtils.clamp(
        this.orthoCamera.zoom / factor,
        this.minZoom,
        this.maxZoom
      );
      this.orthoCamera.updateProjectionMatrix();
      this.controls.update();
      this.cameraCustomized = true;
      this.emitCameraState();
      return;
    }

    const offset = this.perspectiveCamera.position
      .clone()
      .sub(this.controls.target);
    const currentDistance = offset.length();
    if (currentDistance === 0) return;

    const nextDistance = THREE.MathUtils.clamp(
      currentDistance * factor,
      this.minDistance,
      this.maxDistance
    );
    offset.setLength(nextDistance);
    this.perspectiveCamera.position.copy(this.controls.target).add(offset);
    this.controls.update();
    this.cameraCustomized = true;
    this.emitCameraState();
  }

  public translateTarget(dx: number, dy: number, dz: number): void {
    if (Math.abs(dx) < 1e-6 && Math.abs(dy) < 1e-6 && Math.abs(dz) < 1e-6) {
      return;
    }
    this.controls.target.x += dx;
    this.controls.target.y += dy;
    this.controls.target.z += dz;
    this.perspectiveCamera.position.x += dx;
    this.perspectiveCamera.position.y += dy;
    this.perspectiveCamera.position.z += dz;
    this.orthoCamera.position.x += dx;
    this.orthoCamera.position.y += dy;
    this.orthoCamera.position.z += dz;
  }

  public update(): boolean {
    return this.controls.update();
  }

  public dispose(): void {
    this.controls.removeEventListener("start", this.handleControlsStart);
    this.controls.removeEventListener("change", this.handleControlsChange);
    this.controls.removeEventListener("end", this.handleControlsEnd);
    this.spacePanController?.dispose();
    this.controls.dispose();
  }
}
