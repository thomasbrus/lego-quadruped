import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";

import { SCHEMATIC_COLORS } from "@/parts";

import { createAxisArrowsGroup } from "./axis-arrows";
import {
  getSharedPreviewRenderer,
  type PreviewRenderTarget,
} from "./shared-preview-renderer";

export interface PartPreviewSceneOptions {
  showAxes?: boolean;
  showFrame?: boolean;
}

export class PartPreviewScene implements PreviewRenderTarget {
  private readonly container: HTMLElement;
  private readonly canvas: HTMLCanvasElement;
  public readonly context2d: CanvasRenderingContext2D;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly controls: OrbitControls;
  private readonly partGroup: THREE.Group;
  private readonly gridGroup: THREE.Group;
  private readonly axesGroup: THREE.Group;
  private static readonly ZOOM_FACTOR = 1.25;
  private readonly defaultCameraPos: THREE.Vector3;
  private readonly defaultTarget: THREE.Vector3;
  private readonly minDistance: number;
  private readonly maxDistance: number;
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

    const width = Math.max(container.clientWidth, 1);
    const height = Math.max(container.clientHeight, 1);

    this.camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 200);
    this.syncCanvasSize();

    this.controls = new OrbitControls(this.camera, this.canvas);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.enablePan = false;
    this.controls.enableZoom = false;
    this.controls.addEventListener("change", this.handleControlsChange);

    this.addLights();

    // Build and center part so its bottom rests cleanly on y = 0
    this.partGroup = buildMesh();
    const box = new THREE.Box3().setFromObject(this.partGroup);
    const center = box.getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3());

    this.partGroup.position.set(-center.x, -box.min.y, -center.z);
    this.setFrameVisible(options.showFrame ?? true);
    this.scene.add(this.partGroup);

    // 1-stud reference grid beneath the part
    this.gridGroup = this.createReferenceGrid(Math.max(size.x, size.z, 4));
    this.scene.add(this.gridGroup);

    // Auto-frame camera to bounding sphere
    const framedBox = new THREE.Box3().setFromObject(this.partGroup);
    const sphere = framedBox.getBoundingSphere(new THREE.Sphere());
    const radius = Math.max(sphere.radius, 1);
    const distance = radius * 2.85;

    // X/Y/Z axis arrows centered on the part
    this.axesGroup = createAxisArrowsGroup(size, radius);
    this.axesGroup.position.copy(framedBox.getCenter(new THREE.Vector3()));
    this.axesGroup.visible = options.showAxes ?? true;
    this.scene.add(this.axesGroup);

    this.defaultTarget = sphere.center.clone();
    this.defaultCameraPos = new THREE.Vector3(
      this.defaultTarget.x + distance * 0.78,
      this.defaultTarget.y + distance * 0.52,
      this.defaultTarget.z + distance * 0.82
    );

    const defaultDistance = this.defaultCameraPos.distanceTo(
      this.defaultTarget
    );
    this.minDistance = Math.max(defaultDistance * 0.35, 0.5);
    this.maxDistance = Math.min(defaultDistance * 2.5, 160);
    this.controls.minDistance = this.minDistance;
    this.controls.maxDistance = this.maxDistance;

    this.resetCamera();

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
    renderer.render(this.scene, this.camera);
  }

  private handleControlsChange = () => {
    this.needsRender = true;
  };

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
    const gridSize = Math.max(8, Math.ceil(spanStuds / 2) * 2 + 4);

    const fineGrid = new THREE.GridHelper(
      gridSize,
      gridSize,
      SCHEMATIC_COLORS.gridMajor,
      SCHEMATIC_COLORS.gridMinor
    );
    fineGrid.position.y = -0.01;
    group.add(fineGrid);

    return group;
  }

  public setAxesVisible(visible: boolean) {
    this.axesGroup.visible = visible;
    this.needsRender = true;
  }

  public setFrameVisible(visible: boolean) {
    this.partGroup.traverse((obj) => {
      if (obj.userData.isFrame) {
        obj.visible = visible;
      }
    });
    this.needsRender = true;
  }

  public resetCamera() {
    this.camera.position.copy(this.defaultCameraPos);
    this.controls.target.copy(this.defaultTarget);
    this.controls.update();
    this.needsRender = true;
  }

  public zoomIn() {
    this.zoomBy(1 / PartPreviewScene.ZOOM_FACTOR);
  }

  public zoomOut() {
    this.zoomBy(PartPreviewScene.ZOOM_FACTOR);
  }

  private zoomBy(factor: number) {
    const offset = this.camera.position.clone().sub(this.controls.target);
    const currentDistance = offset.length();
    if (currentDistance === 0) return;

    const nextDistance = THREE.MathUtils.clamp(
      currentDistance * factor,
      this.minDistance,
      this.maxDistance
    );
    offset.setLength(nextDistance);
    this.camera.position.copy(this.controls.target).add(offset);
    this.controls.update();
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

    this.camera.aspect = cssWidth / cssHeight;
    this.camera.updateProjectionMatrix();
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
    this.controls.removeEventListener("change", this.handleControlsChange);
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
