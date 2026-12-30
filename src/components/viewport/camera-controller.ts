import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";

import { SpacePanController } from "./space-pan-controller";

export type CameraView =
  "iso" | "front" | "back" | "left" | "right" | "top" | "bottom";

export interface CameraRigOptions {
  domElement: HTMLElement;
  fovDeg: number;
  near: number;
  far: number;
  aspect: number;
  minAspect?: number;
  defaultTarget: THREE.Vector3;
  defaultCameraPos: THREE.Vector3;
  minZoom?: number;
  maxZoom?: number;
  zoomFactor?: number;
  enablePan?: boolean;
  enableZoom?: boolean;
  requireHoverForSpacePan?: boolean;
  onControlsChange?: () => void;
  onViewReset?: () => void;
  onViewSelected?: (view: CameraView) => void;
}

export class CameraRig {
  public readonly camera: THREE.OrthographicCamera;
  public readonly controls: OrbitControls;
  private readonly spacePanController: SpacePanController | null;
  private readonly defaultTarget: THREE.Vector3;
  private readonly defaultOffset: THREE.Vector3;
  private readonly defaultDistance: number;
  private readonly frustumHalfHeight: number;
  private readonly minAspect: number;
  private readonly minZoom: number;
  private readonly maxZoom: number;
  private readonly zoomFactor: number;
  private readonly onControlsChange?: () => void;
  private readonly onViewReset?: () => void;
  private readonly onViewSelected?: (view: CameraView) => void;
  private currentView: CameraView = "iso";

  constructor(options: CameraRigOptions) {
    this.defaultTarget = options.defaultTarget.clone();
    this.defaultOffset = options.defaultCameraPos
      .clone()
      .sub(this.defaultTarget);
    this.defaultDistance = this.defaultOffset.length();
    this.frustumHalfHeight =
      this.defaultDistance *
      Math.tan(THREE.MathUtils.degToRad(options.fovDeg / 2));
    this.minAspect = options.minAspect ?? 0;
    this.minZoom = options.minZoom ?? 0.4;
    this.maxZoom = options.maxZoom ?? 4;
    this.zoomFactor = options.zoomFactor ?? 1.25;
    this.onControlsChange = options.onControlsChange;
    this.onViewReset = options.onViewReset;
    this.onViewSelected = options.onViewSelected;

    this.camera = new THREE.OrthographicCamera(
      -1,
      1,
      1,
      -1,
      options.near,
      options.far
    );
    this.setAspect(options.aspect);

    this.controls = new OrbitControls(this.camera, options.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.enablePan = options.enablePan ?? true;
    this.controls.enableZoom = options.enableZoom ?? true;
    this.controls.minZoom = this.minZoom;
    this.controls.maxZoom = this.maxZoom;
    this.controls.addEventListener("change", this.handleControlsChange);

    this.spacePanController = this.controls.enablePan
      ? new SpacePanController(
          this.controls,
          options.domElement,
          options.requireHoverForSpacePan ? { requireHover: true } : undefined
        )
      : null;
  }

  private handleControlsChange = () => {
    this.onControlsChange?.();
  };

  public getCurrentView(): CameraView {
    return this.currentView;
  }

  public setAspect(aspect: number): void {
    const safeAspect = Math.max(aspect, 1e-6);
    const halfHeight =
      this.minAspect > 0 && safeAspect < this.minAspect
        ? this.frustumHalfHeight * (this.minAspect / safeAspect)
        : this.frustumHalfHeight;
    const halfWidth = halfHeight * safeAspect;
    this.camera.left = -halfWidth;
    this.camera.right = halfWidth;
    this.camera.top = halfHeight;
    this.camera.bottom = -halfHeight;
    this.camera.updateProjectionMatrix();
  }

  private resolveTarget(focusXZ?: { x: number; z: number }): THREE.Vector3 {
    return new THREE.Vector3(
      focusXZ ? focusXZ.x : this.defaultTarget.x,
      this.defaultTarget.y,
      focusXZ ? focusXZ.z : this.defaultTarget.z
    );
  }

  public resetCamera(focusXZ?: { x: number; z: number }): void {
    const target = this.resolveTarget(focusXZ);
    this.currentView = "iso";
    this.camera.zoom = 1;
    this.camera.updateProjectionMatrix();
    this.camera.position.copy(target).add(this.defaultOffset);
    this.controls.target.copy(target);
    this.onViewReset?.();
    this.controls.update();
  }

  public setCameraView(
    view: CameraView,
    focusXZ?: { x: number; z: number }
  ): void {
    if (view === "iso") {
      this.resetCamera(focusXZ);
      return;
    }

    this.currentView = view;
    this.camera.zoom = 1;
    this.camera.updateProjectionMatrix();

    const d = this.defaultDistance;
    const t = this.resolveTarget(focusXZ);
    switch (view) {
      case "front":
        this.camera.position.set(t.x + d, t.y, t.z);
        break;
      case "back":
        this.camera.position.set(t.x - d, t.y, t.z);
        break;
      case "left":
        this.camera.position.set(t.x, t.y, t.z - d);
        break;
      case "right":
        this.camera.position.set(t.x, t.y, t.z + d);
        break;
      case "top":
        this.camera.position.set(t.x, t.y + d, t.z + 0.001);
        break;
      case "bottom":
        this.camera.position.set(t.x, t.y - d, t.z + 0.001);
        break;
    }

    this.controls.target.copy(t);
    this.onViewSelected?.(view);
    this.controls.update();
  }

  public zoomIn(): void {
    this.zoomBy(1 / this.zoomFactor);
  }

  public zoomOut(): void {
    this.zoomBy(this.zoomFactor);
  }

  private zoomBy(factor: number): void {
    this.camera.zoom = THREE.MathUtils.clamp(
      this.camera.zoom / factor,
      this.minZoom,
      this.maxZoom
    );
    this.camera.updateProjectionMatrix();
    this.controls.update();
  }

  public translateTarget(dx: number, dy: number, dz: number): void {
    if (Math.abs(dx) < 1e-6 && Math.abs(dy) < 1e-6 && Math.abs(dz) < 1e-6) {
      return;
    }
    this.controls.target.x += dx;
    this.controls.target.y += dy;
    this.controls.target.z += dz;
    this.camera.position.x += dx;
    this.camera.position.y += dy;
    this.camera.position.z += dz;
  }

  public centerTargetXZ(x: number, z: number): void {
    this.translateTarget(
      x - this.controls.target.x,
      0,
      z - this.controls.target.z
    );
  }

  public update(): boolean {
    return this.controls.update();
  }

  public dispose(): void {
    this.controls.removeEventListener("change", this.handleControlsChange);
    this.spacePanController?.dispose();
    this.controls.dispose();
  }
}
