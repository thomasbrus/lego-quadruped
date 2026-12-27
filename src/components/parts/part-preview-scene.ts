import * as THREE from "three";

import {
  CameraRig,
  parseCameraState,
  type CameraState,
  type CameraView,
  type ProjectionMode,
} from "@/components/viewport/camera-controller";
import { SCHEMATIC_COLORS } from "@/parts";

import { createAxisArrowsGroup, getAxisArrowMetrics } from "./axis-arrows";
import {
  getSharedPreviewRenderer,
  type PreviewRenderTarget,
} from "./shared-preview-renderer";

export type PreviewCameraView = CameraView;
export type PreviewProjectionMode = ProjectionMode;
export type PreviewCameraState = CameraState;

export const parsePreviewCameraState = parseCameraState;

export type PreviewGridMode = "hole-centers" | "stud-edges";

export interface GridAxisOffsets {
  /** Horizontal (X and Z) grid line offset in studs. */
  xz: number;
  /** Vertical (Y) grid line offset in studs. */
  y: number;
}

/**
 * Returns the reference grid line offsets in studs for each alignment mode.
 * - "hole-centers": grid intersections sit on Technic axle/pin hole centers
 *   (integer X/Z, half-integer Y since parts rest on y = 0).
 * - "stud-edges": grid lines sit on 1-stud boundaries
 *   (half-integer X/Z, integer Y).
 */
export function getGridAxisOffsets(mode: PreviewGridMode): GridAxisOffsets {
  return mode === "stud-edges" ? { xz: 0.5, y: 0 } : { xz: 0, y: 0.5 };
}

export interface PartPreviewSceneOptions {
  showAxes?: boolean;
  gridMode?: PreviewGridMode;
  enableZoom?: boolean;
  enablePan?: boolean;
  initialCameraState?: PreviewCameraState;
  onCameraChange?: (state: PreviewCameraState) => void;
}

export interface StudGridOffset {
  x: number;
  z: number;
}

const ISO_CAMERA_OFFSET = new THREE.Vector3(0.78, 0.52, -0.82);
const ISO_CAMERA_DIRECTION = ISO_CAMERA_OFFSET.clone().normalize();
const MAX_VERTICAL_AXIS_NDC = 0.85;

/**
 * Computes the default isometric camera distance from the part center so both
 * the part's bounding sphere and the vertical Z-axis tip label fit comfortably in view.
 */
export function computePreviewCameraDistance(
  size: THREE.Vector3,
  radius: number,
  fovDeg: number
): number {
  const baseDistance = radius * 2.85 * ISO_CAMERA_OFFSET.length();
  const { overhang, labelOffset, labelScale } = getAxisArrowMetrics(radius);
  const zLabelTop = size.y / 2 + overhang + labelOffset + labelScale / 2;

  const sinElev = ISO_CAMERA_DIRECTION.y;
  const cosElev = Math.hypot(ISO_CAMERA_DIRECTION.x, ISO_CAMERA_DIRECTION.z);
  const tanHalfFov = Math.tan(THREE.MathUtils.degToRad(fovDeg / 2));
  const minDistanceForZLabel =
    zLabelTop * (sinElev + cosElev / (MAX_VERTICAL_AXIS_NDC * tanHalfFov));

  return Math.max(baseDistance, minDistanceForZLabel);
}

/**
 * Computes a horizontal translation that centers a model near 0 while keeping
 * its Technic hole grid (`gridOffset + Z`) aligned to integer grid lines.
 */
export function computeGridAlignedOffset(
  center: number,
  gridOffset = 0
): number {
  const normalizedOffset = ((gridOffset % 1) + 1) % 1;
  const shift = -(Math.round(center - normalizedOffset) + normalizedOffset);
  return Object.is(shift, -0) ? 0 : shift;
}

export class PartPreviewScene implements PreviewRenderTarget {
  private static readonly PERSPECTIVE_FOV = 38;
  private readonly container: HTMLElement;
  private readonly canvas: HTMLCanvasElement;
  public readonly context2d: CanvasRenderingContext2D;
  private readonly scene: THREE.Scene;
  private readonly cameraRig: CameraRig;
  private gridMode: PreviewGridMode;
  private readonly partGroup: THREE.Group;
  private readonly framedBounds: THREE.Box3;
  private readonly gridGroup: THREE.Group;
  private readonly gridCenterY: number;
  private readonly axesGroup: THREE.Group;
  private readonly resizeObserver: ResizeObserver;
  private readonly intersectionObserver: IntersectionObserver | null;
  private visible = true;
  private needsRender = true;
  private disposed = false;
  public pixelWidth = 1;
  public pixelHeight = 1;

  constructor(
    container: HTMLElement,
    buildMesh: () => THREE.Group,
    options: PartPreviewSceneOptions = {}
  ) {
    // Verify WebGL availability before mutating the container DOM.
    const sharedRenderer = getSharedPreviewRenderer();
    sharedRenderer.ensureRenderer();

    this.container = container;

    const canvas = document.createElement("canvas");
    canvas.style.display = "block";
    canvas.style.width = "100%";
    canvas.style.height = "100%";
    const context2d = canvas.getContext("2d", { alpha: false });
    if (!context2d) {
      throw new Error("2D canvas context unavailable");
    }

    this.canvas = canvas;
    this.context2d = context2d;
    container.appendChild(this.canvas);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x141518);
    this.gridMode = options.gridMode ?? "stud-edges";

    this.addLights();

    this.partGroup = buildMesh();
    const box = new THREE.Box3().setFromObject(this.partGroup);
    const center = box.getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3());
    const gridOffset = this.partGroup.userData.gridOffset as
      Partial<StudGridOffset> | undefined;

    this.partGroup.position.set(
      computeGridAlignedOffset(center.x, gridOffset?.x ?? 0),
      -box.min.y,
      computeGridAlignedOffset(center.z, gridOffset?.z ?? 0)
    );
    this.scene.add(this.partGroup);

    const framedBox = new THREE.Box3().setFromObject(this.partGroup);
    this.framedBounds = framedBox.clone();
    const sphere = framedBox.getBoundingSphere(new THREE.Sphere());
    const radius = Math.max(sphere.radius, 1);
    const defaultDistance = computePreviewCameraDistance(
      size,
      radius,
      PartPreviewScene.PERSPECTIVE_FOV
    );

    this.gridCenterY = Math.round(size.y / 2);
    this.gridGroup = this.createReferenceGrid(
      Math.max(size.x, size.y, size.z, 4)
    );
    this.scene.add(this.gridGroup);

    this.axesGroup = createAxisArrowsGroup(size, radius);
    this.axesGroup.position.copy(framedBox.getCenter(new THREE.Vector3()));
    this.axesGroup.visible = options.showAxes ?? true;
    this.scene.add(this.axesGroup);

    const defaultTarget = sphere.center.clone();
    const defaultCameraPos = defaultTarget
      .clone()
      .addScaledVector(ISO_CAMERA_DIRECTION, defaultDistance);

    const width = Math.max(container.clientWidth, 1);
    const height = Math.max(container.clientHeight, 1);

    this.cameraRig = new CameraRig({
      domElement: this.canvas,
      fovDeg: PartPreviewScene.PERSPECTIVE_FOV,
      near: 0.1,
      far: 200,
      orthoNear: -200,
      orthoFar: 200,
      aspect: width / height,
      defaultTarget,
      defaultCameraPos,
      minDistance: Math.max(defaultDistance * 0.35, 0.5),
      maxDistance: Math.min(defaultDistance * 2.5, 160),
      enablePan: options.enablePan ?? false,
      enableZoom: options.enableZoom ?? false,
      requireHoverForSpacePan: true,
      onCameraChange: options.onCameraChange,
      onControlsChange: () => {
        this.needsRender = true;
      },
      onViewReset: () => {
        this.alignGridToView("iso");
        this.needsRender = true;
      },
      onViewSelected: (view) => {
        this.alignGridToView(view);
        this.needsRender = true;
      },
    });

    this.syncCanvasSize();
    if (options.initialCameraState) {
      this.cameraRig.applyCameraState(options.initialCameraState);
    } else {
      this.cameraRig.resetCamera();
    }

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(container);

    if (typeof IntersectionObserver !== "undefined") {
      this.intersectionObserver = new IntersectionObserver(
        (entries) => {
          const entry = entries[entries.length - 1];
          if (!entry) return;
          this.visible = entry.isIntersecting;
          if (this.visible) {
            this.needsRender = true;
          }
        },
        { rootMargin: "200px" }
      );
      this.intersectionObserver.observe(container);
    } else {
      this.intersectionObserver = null;
    }

    sharedRenderer.register(this);
  }

  public get isVisible(): boolean {
    return this.visible && !this.disposed;
  }

  public markDirty() {
    this.needsRender = true;
  }

  public prepareFrame(): boolean {
    if (this.disposed) return false;
    const moved = this.cameraRig.update();
    if (!this.needsRender && !moved) {
      return false;
    }
    this.needsRender = false;
    return true;
  }

  public renderTo(renderer: THREE.WebGLRenderer) {
    renderer.render(this.scene, this.cameraRig.activeCamera);
  }

  public hasCustomCameraState(): boolean {
    return this.cameraRig.hasCustomCameraState();
  }

  public getCameraState(): PreviewCameraState {
    return this.cameraRig.getCameraState();
  }

  public applyCameraState(state: PreviewCameraState) {
    this.cameraRig.applyCameraState(state);
  }

  private addLights() {
    const ambient = new THREE.AmbientLight(0xffffff, 0.75);
    this.scene.add(ambient);

    const key = new THREE.DirectionalLight(0xffffff, 1.35);
    key.position.set(12, 20, 14);
    this.scene.add(key);

    const fill = new THREE.DirectionalLight(0x93c5fd, 0.5);
    fill.position.set(-14, 10, -10);
    this.scene.add(fill);

    const rim = new THREE.DirectionalLight(0xfef08a, 0.3);
    rim.position.set(0, 8, -18);
    this.scene.add(rim);
  }

  private createReferenceGrid(spanStuds: number): THREE.Group {
    const group = new THREE.Group();
    const gridSize = Math.max(8, Math.ceil(spanStuds / 2) * 2 + 6);

    const fineGrid = new THREE.GridHelper(
      gridSize,
      gridSize,
      SCHEMATIC_COLORS.gridMajor,
      SCHEMATIC_COLORS.gridMinor
    );
    group.add(fineGrid);

    return group;
  }

  private alignGridToView(view: PreviewCameraView) {
    const { xz, y } = getGridAxisOffsets(this.gridMode);

    switch (view) {
      case "iso":
      case "top":
        this.gridGroup.rotation.set(0, 0, 0);
        this.gridGroup.position.set(xz, this.framedBounds.min.y - 0.01, xz);
        break;
      case "bottom":
        this.gridGroup.rotation.set(0, 0, 0);
        this.gridGroup.position.set(xz, this.framedBounds.max.y + 0.01, xz);
        break;
      case "front":
        this.gridGroup.rotation.set(0, 0, Math.PI / 2);
        this.gridGroup.position.set(
          this.framedBounds.min.x - 0.01,
          this.gridCenterY + y,
          xz
        );
        break;
      case "back":
        this.gridGroup.rotation.set(0, 0, Math.PI / 2);
        this.gridGroup.position.set(
          this.framedBounds.max.x + 0.01,
          this.gridCenterY + y,
          xz
        );
        break;
      case "right":
        this.gridGroup.rotation.set(Math.PI / 2, 0, 0);
        this.gridGroup.position.set(
          xz,
          this.gridCenterY + y,
          this.framedBounds.min.z - 0.01
        );
        break;
      case "left":
        this.gridGroup.rotation.set(Math.PI / 2, 0, 0);
        this.gridGroup.position.set(
          xz,
          this.gridCenterY + y,
          this.framedBounds.max.z + 0.01
        );
        break;
    }
  }

  public setGridMode(mode: PreviewGridMode) {
    if (this.gridMode === mode) return;
    this.gridMode = mode;
    this.alignGridToView(this.cameraRig.getCurrentView());
    this.needsRender = true;
  }

  public setAxesVisible(visible: boolean) {
    this.axesGroup.visible = visible;
    this.needsRender = true;
  }

  public setProjectionMode(mode: PreviewProjectionMode) {
    if (this.cameraRig.setProjectionMode(mode)) {
      this.needsRender = true;
    }
  }

  public resetCamera() {
    this.cameraRig.resetCamera();
  }

  public setCameraView(view: PreviewCameraView) {
    this.cameraRig.setCameraView(view);
  }

  public zoomIn() {
    this.cameraRig.zoomIn();
    this.needsRender = true;
  }

  public zoomOut() {
    this.cameraRig.zoomOut();
    this.needsRender = true;
  }

  private syncCanvasSize() {
    const cssWidth = Math.max(this.container.clientWidth, 1);
    const cssHeight = Math.max(this.container.clientHeight, 1);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    this.pixelWidth = Math.max(Math.round(cssWidth * dpr), 1);
    this.pixelHeight = Math.max(Math.round(cssHeight * dpr), 1);

    if (
      this.canvas.width !== this.pixelWidth ||
      this.canvas.height !== this.pixelHeight
    ) {
      this.canvas.width = this.pixelWidth;
      this.canvas.height = this.pixelHeight;
    }

    this.cameraRig.setAspect(cssWidth / cssHeight);
  }

  private handleResize() {
    if (this.disposed) return;
    this.syncCanvasSize();
    this.needsRender = true;
  }

  public dispose() {
    this.disposed = true;
    getSharedPreviewRenderer().unregister(this);
    this.resizeObserver.disconnect();
    this.intersectionObserver?.disconnect();
    this.cameraRig.dispose();

    this.scene.traverse((obj) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.Line) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) {
          obj.material.forEach((mat) => mat.dispose());
        } else {
          obj.material.dispose();
        }
      } else if (obj instanceof THREE.Sprite) {
        obj.material.map?.dispose();
        obj.material.dispose();
      }
    });

    if (this.canvas.parentElement === this.container) {
      this.container.removeChild(this.canvas);
    }
  }
}
