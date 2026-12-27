import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";

import { SpacePanController } from "@/components/viewport/space-pan-controller";
import { isVec3Tuple, type Vec3Tuple } from "@/lib/hmr-camera-state";
import { SCHEMATIC_COLORS } from "@/parts";

import { createAxisArrowsGroup, getAxisArrowMetrics } from "./axis-arrows";
import {
  getSharedPreviewRenderer,
  type PreviewRenderTarget,
} from "./shared-preview-renderer";

export type PreviewCameraView =
  "iso" | "front" | "back" | "left" | "right" | "top" | "bottom";

export type PreviewProjectionMode = "perspective" | "orthographic";

export type PreviewGridMode = "hole-centers" | "stud-edges";

export interface PreviewCameraState {
  projectionMode: PreviewProjectionMode;
  view: PreviewCameraView;
  position: Vec3Tuple;
  target: Vec3Tuple;
  orthoZoom: number;
}

const VALID_CAMERA_VIEWS: ReadonlySet<string> = new Set<PreviewCameraView>([
  "iso",
  "front",
  "back",
  "left",
  "right",
  "top",
  "bottom",
]);

const VALID_PROJECTION_MODES: ReadonlySet<string> =
  new Set<PreviewProjectionMode>(["perspective", "orthographic"]);

export function parsePreviewCameraState(
  value: unknown
): PreviewCameraState | null {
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
    projectionMode: candidate.projectionMode as PreviewProjectionMode,
    view: candidate.view as PreviewCameraView,
    position: candidate.position,
    target: candidate.target,
    orthoZoom: candidate.orthoZoom,
  };
}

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
  private readonly container: HTMLElement;
  private readonly canvas: HTMLCanvasElement;
  public readonly context2d: CanvasRenderingContext2D;
  private readonly scene: THREE.Scene;
  private readonly perspectiveCamera: THREE.PerspectiveCamera;
  private readonly orthoCamera: THREE.OrthographicCamera;
  private activeCamera: THREE.PerspectiveCamera | THREE.OrthographicCamera;
  private projectionMode: PreviewProjectionMode = "perspective";
  private currentView: PreviewCameraView = "iso";
  private gridMode: PreviewGridMode;
  private readonly controls: OrbitControls;
  private readonly spacePanController: SpacePanController | null;
  private readonly partGroup: THREE.Group;
  private readonly framedBounds: THREE.Box3;
  private readonly gridGroup: THREE.Group;
  private readonly gridCenterY: number;
  private readonly axesGroup: THREE.Group;
  private static readonly PERSPECTIVE_FOV = 38;
  private static readonly ZOOM_FACTOR = 1.25;
  private readonly defaultCameraPos: THREE.Vector3;
  private readonly defaultTarget: THREE.Vector3;
  private readonly defaultDistance: number;
  private readonly orthoHalfHeight: number;
  private readonly minDistance: number;
  private readonly maxDistance: number;
  private readonly minZoom = 0.4;
  private readonly maxZoom = 4;
  private readonly resizeObserver: ResizeObserver;
  private readonly intersectionObserver: IntersectionObserver | null;
  private readonly onCameraChange?: (state: PreviewCameraState) => void;
  private cameraCustomized = false;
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

    const width = Math.max(container.clientWidth, 1);
    const height = Math.max(container.clientHeight, 1);

    this.perspectiveCamera = new THREE.PerspectiveCamera(
      PartPreviewScene.PERSPECTIVE_FOV,
      width / height,
      0.1,
      200
    );
    this.orthoCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, -200, 200);
    this.activeCamera = this.perspectiveCamera;

    this.controls = new OrbitControls(this.activeCamera, this.canvas);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.enablePan = options.enablePan ?? false;
    this.controls.enableZoom = options.enableZoom ?? false;
    this.controls.minZoom = this.minZoom;
    this.controls.maxZoom = this.maxZoom;
    this.onCameraChange = options.onCameraChange;
    this.controls.addEventListener("start", this.handleControlsStart);
    this.controls.addEventListener("change", this.handleControlsChange);
    this.controls.addEventListener("end", this.handleControlsEnd);
    this.spacePanController = this.controls.enablePan
      ? new SpacePanController(this.controls, this.canvas, {
          requireHover: true,
        })
      : null;

    this.addLights();

    // Build and center part so its bottom rests cleanly on y = 0 and its
    // Technic axle/pin hole grid aligns with integer grid intersections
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

    // Auto-frame camera to bounding sphere and axis tip labels
    const framedBox = new THREE.Box3().setFromObject(this.partGroup);
    this.framedBounds = framedBox.clone();
    const sphere = framedBox.getBoundingSphere(new THREE.Sphere());
    const radius = Math.max(sphere.radius, 1);
    const defaultDistance = computePreviewCameraDistance(
      size,
      radius,
      PartPreviewScene.PERSPECTIVE_FOV
    );

    // 1-stud reference grid aligned to the active viewing plane
    this.gridCenterY = Math.round(size.y / 2);
    this.gridGroup = this.createReferenceGrid(
      Math.max(size.x, size.y, size.z, 4)
    );
    this.scene.add(this.gridGroup);

    // X/Y/Z axis arrows centered on the part
    this.axesGroup = createAxisArrowsGroup(size, radius);
    this.axesGroup.position.copy(framedBox.getCenter(new THREE.Vector3()));
    this.axesGroup.visible = options.showAxes ?? true;
    this.scene.add(this.axesGroup);

    this.defaultTarget = sphere.center.clone();
    this.defaultCameraPos = this.defaultTarget
      .clone()
      .addScaledVector(ISO_CAMERA_DIRECTION, defaultDistance);

    this.defaultDistance = defaultDistance;
    this.orthoHalfHeight =
      this.defaultDistance *
      Math.tan(THREE.MathUtils.degToRad(PartPreviewScene.PERSPECTIVE_FOV / 2));
    this.minDistance = Math.max(this.defaultDistance * 0.35, 0.5);
    this.maxDistance = Math.min(this.defaultDistance * 2.5, 160);
    this.controls.minDistance = this.minDistance;
    this.controls.maxDistance = this.maxDistance;

    this.syncCanvasSize();
    if (options.initialCameraState) {
      this.applyCameraState(options.initialCameraState);
      this.cameraCustomized = true;
    } else {
      this.resetCamera();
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
    const moved = this.controls.update();
    if (!this.needsRender && !moved) {
      return false;
    }
    this.needsRender = false;
    return true;
  }

  public renderTo(renderer: THREE.WebGLRenderer) {
    renderer.render(this.scene, this.activeCamera);
  }

  private handleControlsStart = () => {
    this.cameraCustomized = true;
  };

  private handleControlsChange = () => {
    this.needsRender = true;
  };

  private handleControlsEnd = () => {
    this.cameraCustomized = true;
    this.emitCameraState();
  };

  private emitCameraState() {
    this.onCameraChange?.(this.getCameraState());
  }

  public hasCustomCameraState(): boolean {
    return this.cameraCustomized;
  }

  public getCameraState(): PreviewCameraState {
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

  public applyCameraState(state: PreviewCameraState) {
    this.projectionMode = state.projectionMode;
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
    this.alignGridToView(state.view);
    this.controls.update();
    this.needsRender = true;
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
    this.currentView = view;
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
    this.alignGridToView(this.currentView);
    this.needsRender = true;
  }

  public setAxesVisible(visible: boolean) {
    this.axesGroup.visible = visible;
    this.needsRender = true;
  }

  public setProjectionMode(mode: PreviewProjectionMode) {
    if (this.projectionMode === mode) return;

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
    this.needsRender = true;
    this.cameraCustomized = true;
    this.emitCameraState();
  }

  public resetCamera() {
    this.projectionMode = "perspective";
    this.activeCamera = this.perspectiveCamera;
    this.controls.object = this.perspectiveCamera;
    this.orthoCamera.zoom = 1;
    this.orthoCamera.updateProjectionMatrix();
    this.perspectiveCamera.position.copy(this.defaultCameraPos);
    this.controls.target.copy(this.defaultTarget);
    this.alignGridToView("iso");
    this.controls.update();
    this.cameraCustomized = false;
    this.needsRender = true;
  }

  public setCameraView(view: PreviewCameraView) {
    if (view === "iso") {
      this.resetCamera();
      return;
    }

    this.projectionMode = "orthographic";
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
    this.alignGridToView(view);
    this.controls.update();
    this.needsRender = true;
    this.cameraCustomized = true;
    this.emitCameraState();
  }

  public zoomIn() {
    this.zoomBy(1 / PartPreviewScene.ZOOM_FACTOR);
  }

  public zoomOut() {
    this.zoomBy(PartPreviewScene.ZOOM_FACTOR);
  }

  private zoomBy(factor: number) {
    if (this.projectionMode === "orthographic") {
      this.orthoCamera.zoom = THREE.MathUtils.clamp(
        this.orthoCamera.zoom / factor,
        this.minZoom,
        this.maxZoom
      );
      this.orthoCamera.updateProjectionMatrix();
      this.controls.update();
      this.needsRender = true;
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
    this.needsRender = true;
    this.cameraCustomized = true;
    this.emitCameraState();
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

    const aspect = cssWidth / cssHeight;
    this.perspectiveCamera.aspect = aspect;
    this.perspectiveCamera.updateProjectionMatrix();

    const halfWidth = this.orthoHalfHeight * aspect;
    this.orthoCamera.left = -halfWidth;
    this.orthoCamera.right = halfWidth;
    this.orthoCamera.top = this.orthoHalfHeight;
    this.orthoCamera.bottom = -this.orthoHalfHeight;
    this.orthoCamera.updateProjectionMatrix();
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
    this.controls.removeEventListener("start", this.handleControlsStart);
    this.controls.removeEventListener("change", this.handleControlsChange);
    this.controls.removeEventListener("end", this.handleControlsEnd);
    this.spacePanController?.dispose();
    this.controls.dispose();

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
