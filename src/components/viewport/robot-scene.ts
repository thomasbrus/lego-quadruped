import * as THREE from "three";

import {
  QUADRUPED_ASSEMBLY,
  buildChassisAssemblyGroup,
  type RobotAssembly,
} from "@/assembly";
import { createAxisArrowsGroup } from "@/components/parts/axis-arrows";
import type { HardwareHighlight } from "@/hubs";
import {
  LEG_IDS,
  type LegId,
  type RobotConfig,
  type RobotPoseSolution,
} from "@/robot";

import {
  CameraRig,
  parseCameraState,
  type CameraState,
  type CameraView,
  type ProjectionMode,
} from "./camera-controller";
import {
  GhostFadeController,
  createGhostDepthMaterial,
  createGhostSilhouetteMaterial,
} from "./ghost-rig";
import { HardwareHighlighter } from "./hardware-highlighter";
import {
  createLegVisuals,
  toThreeQuaternion,
  toThreeVec3,
  updateLegVisuals,
  type LegVisuals,
} from "./leg-visuals";

export type RobotCameraView = CameraView;
export type RobotProjectionMode = ProjectionMode;
export type RobotCameraState = CameraState;

export const parseRobotCameraState = parseCameraState;

export interface RobotSceneOptions {
  assembly?: RobotAssembly;
  showAxes?: boolean;
  initialCameraState?: RobotCameraState;
  onCameraChange?: (state: RobotCameraState) => void;
}

export class RobotScene {
  private static readonly PERSPECTIVE_FOV = 42;
  private readonly container: HTMLElement;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly cameraRig: CameraRig;
  private readonly assembly: RobotAssembly;
  private readonly centerPivotVerticalOffset: number;
  private readonly bodyGroup: THREE.Group;
  private readonly ghostBodyGroup: THREE.Group;
  private readonly ghostFade: GhostFadeController;
  private readonly highlighter = new HardwareHighlighter();
  private readonly axesGroup: THREE.Group;
  private readonly legVisuals: Record<LegId, LegVisuals>;
  private readonly ghostLegVisuals: Record<LegId, LegVisuals>;
  private readonly supportPolyLine: THREE.LineLoop;
  private readonly resizeObserver: ResizeObserver;
  private liveSolutionSampler: (() => RobotPoseSolution | null) | null = null;
  private lastFrameTime = performance.now();
  private animationFrameId = 0;
  private disposed = false;

  constructor(
    container: HTMLElement,
    config: RobotConfig,
    options: RobotSceneOptions = {}
  ) {
    this.container = container;
    this.assembly = options.assembly ?? QUADRUPED_ASSEMBLY;
    this.centerPivotVerticalOffset = config.leg.centerPivotVerticalOffset;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x141518);

    const width = Math.max(container.clientWidth, 1);
    const height = Math.max(container.clientHeight, 1);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: "high-performance",
    });
    this.renderer.domElement.style.display = "block";
    this.renderer.domElement.style.width = "100%";
    this.renderer.domElement.style.height = "100%";
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;
    container.appendChild(this.renderer.domElement);

    this.cameraRig = new CameraRig({
      domElement: this.renderer.domElement,
      fovDeg: RobotScene.PERSPECTIVE_FOV,
      near: 0.5,
      far: 500,
      orthoNear: -500,
      orthoFar: 500,
      aspect: width / height,
      defaultTarget: new THREE.Vector3(0, 11, 0),
      defaultCameraPos: new THREE.Vector3(68, 42, -66),
      minDistance: 16,
      maxDistance: 180,
      minZoom: 0.4,
      maxZoom: 4,
      onCameraChange: options.onCameraChange,
    });

    this.syncViewportSize();
    if (options.initialCameraState) {
      this.cameraRig.applyCameraState(options.initialCameraState);
    } else {
      this.cameraRig.resetCamera();
    }

    this.addLights();
    this.addGround();

    this.bodyGroup = new THREE.Group();
    this.bodyGroup.name = "robot-body";
    this.bodyGroup.add(buildChassisAssemblyGroup(this.assembly));
    this.scene.add(this.bodyGroup);

    const bodySize = new THREE.Box3()
      .setFromObject(this.bodyGroup)
      .getSize(new THREE.Vector3());
    const axesSize = new THREE.Vector3(
      bodySize.x,
      config.body.nominalHeight + bodySize.y / 2,
      bodySize.z
    );
    const axesRadius = Math.max(axesSize.length() / 2, 1);
    this.axesGroup = createAxisArrowsGroup(axesSize, axesRadius);
    this.axesGroup.position.set(0, axesSize.y / 2, 0);
    this.axesGroup.visible = options.showAxes ?? true;
    this.scene.add(this.axesGroup);

    const polyGeom = new THREE.BufferGeometry();
    polyGeom.setAttribute(
      "position",
      new THREE.BufferAttribute(new Float32Array(12), 3)
    );
    this.supportPolyLine = new THREE.LineLoop(
      polyGeom,
      new THREE.LineBasicMaterial({
        color: 0xfacc15,
        transparent: true,
        opacity: 0.45,
      })
    );
    this.scene.add(this.supportPolyLine);

    this.legVisuals = {} as Record<LegId, LegVisuals>;
    for (const id of LEG_IDS) {
      const leg = createLegVisuals(id, config, this.assembly, this.bodyGroup);
      this.legVisuals[id] = leg;
      this.scene.add(leg.linkageGroup);
    }

    this.ghostBodyGroup = new THREE.Group();
    this.ghostBodyGroup.name = "robot-ghost-body";
    this.ghostBodyGroup.add(buildChassisAssemblyGroup(this.assembly));
    this.ghostBodyGroup.visible = false;
    this.scene.add(this.ghostBodyGroup);

    this.ghostLegVisuals = {} as Record<LegId, LegVisuals>;
    for (const id of LEG_IDS) {
      const ghostLeg = createLegVisuals(
        id,
        config,
        this.assembly,
        this.ghostBodyGroup
      );
      ghostLeg.linkageGroup.visible = false;
      this.ghostLegVisuals[id] = ghostLeg;
    }
    this.ghostFade = new GhostFadeController(
      this.ghostBodyGroup,
      createGhostDepthMaterial(),
      createGhostSilhouetteMaterial()
    );

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(container);

    this.animate();
  }

  private addLights() {
    const ambient = new THREE.AmbientLight(0xffffff, 0.75);
    this.scene.add(ambient);

    const key = new THREE.DirectionalLight(0xffffff, 1.35);
    key.position.set(35, 60, 40);
    this.scene.add(key);

    const fill = new THREE.DirectionalLight(0x93c5fd, 0.45);
    fill.position.set(-35, 25, -30);
    this.scene.add(fill);

    const rim = new THREE.DirectionalLight(0xfef08a, 0.3);
    rim.position.set(0, 18, -45);
    this.scene.add(rim);
  }

  private addGround() {
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(180, 180),
      new THREE.MeshStandardMaterial({
        color: 0x181a1f,
        roughness: 0.95,
        metalness: 0.05,
      })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.02;
    this.scene.add(floor);

    const fineGrid = new THREE.GridHelper(100, 100, 0x2a2e38, 0x22252e);
    fineGrid.position.y = 0.0;
    this.scene.add(fineGrid);

    const majorGrid = new THREE.GridHelper(100, 20, 0x3d4352, 0x323745);
    majorGrid.position.y = 0.01;
    this.scene.add(majorGrid);
  }

  public setLiveSolutionSampler(
    sampler: (() => RobotPoseSolution | null) | null
  ) {
    this.liveSolutionSampler = sampler;
  }

  public setHardwareHighlight(highlight: HardwareHighlight | null) {
    this.highlighter.apply(this.bodyGroup, highlight);
  }

  public update(solution: RobotPoseSolution) {
    toThreeVec3(solution.bodyPose.position, this.bodyGroup.position);
    toThreeQuaternion(solution.bodyPose.orientation, this.bodyGroup.quaternion);

    for (const id of LEG_IDS) {
      updateLegVisuals(
        this.legVisuals[id],
        solution.legs[id],
        this.assembly,
        this.centerPivotVerticalOffset
      );
    }

    const order: readonly LegId[] = ["FL", "FR", "RR", "RL"];
    const attr = this.supportPolyLine.geometry.getAttribute(
      "position"
    ) as THREE.BufferAttribute;
    order.forEach((id, i) => {
      const c = solution.legs[id].pointsWorld.contactPoint;
      attr.setXYZ(i, c.x, Math.max(0.03, c.z + 0.03), -c.y);
    });
    attr.needsUpdate = true;
  }

  public updateGhost(solution: RobotPoseSolution | null) {
    if (!solution) {
      this.ghostFade.hide();
      return;
    }

    this.ghostFade.show(solution.feasible);
    toThreeVec3(solution.bodyPose.position, this.ghostBodyGroup.position);
    toThreeQuaternion(
      solution.bodyPose.orientation,
      this.ghostBodyGroup.quaternion
    );

    for (const id of LEG_IDS) {
      updateLegVisuals(
        this.ghostLegVisuals[id],
        solution.legs[id],
        this.assembly,
        this.centerPivotVerticalOffset
      );
    }
  }

  public setAxesVisible(visible: boolean) {
    this.axesGroup.visible = visible;
  }

  public hasCustomCameraState(): boolean {
    return this.cameraRig.hasCustomCameraState();
  }

  public getCameraState(): RobotCameraState {
    return this.cameraRig.getCameraState();
  }

  public applyCameraState(state: RobotCameraState) {
    this.cameraRig.applyCameraState(state);
  }

  public setProjectionMode(mode: RobotProjectionMode) {
    this.cameraRig.setProjectionMode(mode);
  }

  public resetCamera() {
    this.cameraRig.resetCamera();
  }

  public setCameraView(view: RobotCameraView) {
    this.cameraRig.setCameraView(view);
  }

  public zoomIn() {
    this.cameraRig.zoomIn();
  }

  public zoomOut() {
    this.cameraRig.zoomOut();
  }

  private syncViewportSize() {
    const width = Math.max(this.container.clientWidth, 1);
    const height = Math.max(this.container.clientHeight, 1);
    this.cameraRig.setAspect(width / height);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(width, height, false);
  }

  private handleResize() {
    if (this.disposed) return;
    this.syncViewportSize();
  }

  private animate = () => {
    if (this.disposed) return;
    this.animationFrameId = requestAnimationFrame(this.animate);
    const now = performance.now();
    const dtSeconds = Math.min((now - this.lastFrameTime) / 1000, 0.1);
    this.lastFrameTime = now;

    const liveSolution = this.liveSolutionSampler?.();
    if (liveSolution) {
      this.update(liveSolution);
    }
    this.ghostFade.step(dtSeconds);
    this.cameraRig.update();
    this.renderer.render(this.scene, this.cameraRig.activeCamera);
  };

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.animationFrameId);
    this.resizeObserver.disconnect();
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

    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
