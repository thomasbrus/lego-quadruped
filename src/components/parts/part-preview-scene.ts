import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";

import { SCHEMATIC_COLORS } from "@/parts";

export interface PartPreviewSceneOptions {
  autoRotate?: boolean;
  showGrid?: boolean;
}

export class PartPreviewScene {
  private readonly container: HTMLElement;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly controls: OrbitControls;
  private readonly partGroup: THREE.Group;
  private readonly gridGroup: THREE.Group;
  private readonly defaultCameraPos: THREE.Vector3;
  private readonly defaultTarget: THREE.Vector3;
  private readonly resizeObserver: ResizeObserver;
  private animationFrameId = 0;
  private disposed = false;

  constructor(
    container: HTMLElement,
    buildMesh: () => THREE.Group,
    options: PartPreviewSceneOptions = {}
  ) {
    this.container = container;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x141518);

    const width = Math.max(container.clientWidth, 1);
    const height = Math.max(container.clientHeight, 1);

    this.camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 200);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: "high-performance",
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(width, height);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;
    container.appendChild(this.renderer.domElement);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.enablePan = false;
    this.controls.autoRotate = options.autoRotate ?? true;
    this.controls.autoRotateSpeed = 1.4;

    this.addLights();

    // Build and center part so its bottom rests cleanly on y = 0
    this.partGroup = buildMesh();
    const box = new THREE.Box3().setFromObject(this.partGroup);
    const center = box.getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3());

    this.partGroup.position.set(-center.x, -box.min.y, -center.z);
    this.scene.add(this.partGroup);

    // 1-stud reference grid beneath the part
    this.gridGroup = this.createReferenceGrid(Math.max(size.x, size.z, 4));
    this.gridGroup.visible = options.showGrid ?? true;
    this.scene.add(this.gridGroup);

    // Auto-frame camera to bounding sphere
    const framedBox = new THREE.Box3().setFromObject(this.partGroup);
    const sphere = framedBox.getBoundingSphere(new THREE.Sphere());
    const radius = Math.max(sphere.radius, 1);
    const distance = radius * 2.85;

    this.defaultTarget = sphere.center.clone();
    this.defaultCameraPos = new THREE.Vector3(
      this.defaultTarget.x + distance * 0.78,
      this.defaultTarget.y + distance * 0.52,
      this.defaultTarget.z + distance * 0.82
    );

    this.controls.minDistance = radius * 1.3;
    this.controls.maxDistance = radius * 8;
    this.resetCamera();

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(container);

    this.animate();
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

  public setAutoRotate(enabled: boolean) {
    this.controls.autoRotate = enabled;
  }

  public setGridVisible(visible: boolean) {
    this.gridGroup.visible = visible;
  }

  public resetCamera() {
    this.camera.position.copy(this.defaultCameraPos);
    this.controls.target.copy(this.defaultTarget);
    this.controls.update();
  }

  private handleResize() {
    if (this.disposed) return;
    const width = Math.max(this.container.clientWidth, 1);
    const height = Math.max(this.container.clientHeight, 1);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  }

  private animate = () => {
    if (this.disposed) return;
    this.animationFrameId = requestAnimationFrame(this.animate);
    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  };

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.animationFrameId);
    this.resizeObserver.disconnect();
    this.controls.dispose();

    this.scene.traverse((obj) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.Line) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) {
          obj.material.forEach((mat) => mat.dispose());
        } else {
          obj.material.dispose();
        }
      }
    });

    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
