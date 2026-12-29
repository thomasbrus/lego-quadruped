import * as THREE from "three";

import {
  QUADRUPED_ASSEMBLY,
  buildChassisAssemblyGroup,
  type RobotAssembly,
} from "@/assembly";
import { createAxisArrowsGroup } from "@/components/parts/axis-arrows";
import type { HardwareHighlight } from "@/hubs";
import type { Vec3Tuple } from "@/lib/hmr-camera-state";
import { disposeObject3D } from "@/parts";
import {
  LEG_IDS,
  analyzeRobotStability,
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
import { StabilityOverlay } from "./stability-overlay";

export type RobotCameraView = CameraView;
export type RobotProjectionMode = ProjectionMode;
export type RobotCameraState = CameraState;

export const parseRobotCameraState = parseCameraState;

export interface RobotSceneOptions {
  assembly?: RobotAssembly;
  showAxes?: boolean;
  showStability?: boolean;
  inverted?: boolean;
  followRobot?: boolean;
  defaultTarget?: Vec3Tuple;
  defaultCameraPos?: Vec3Tuple;
  initialCameraState?: RobotCameraState;
  onCameraChange?: (state: RobotCameraState) => void;
}

interface GhostRig {
  readonly bodyGroup: THREE.Group;
  readonly legVisuals: Record<LegId, LegVisuals>;
  readonly fade: GhostFadeController;
}

export class RobotScene {
  private static readonly PERSPECTIVE_FOV = 42;
  private readonly container: HTMLElement;
  private readonly config: RobotConfig;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly cameraRig: CameraRig;
  private readonly assembly: RobotAssembly;
  private readonly centerPivotVerticalOffset: number;
  private readonly robotRoot: THREE.Group;
  private readonly bodyGroup: THREE.Group;
  private ghostRig: GhostRig | null = null;
  private readonly highlighter = new HardwareHighlighter();
  private readonly axesGroup: THREE.Group;
  private readonly legVisuals: Record<LegId, LegVisuals>;
  private readonly stabilityOverlay: StabilityOverlay;
  private showStability = false;
  private groundedFeetOverride: Record<LegId, boolean> | null = null;
  private followRobot = false;
  private lastFollowedBodyPos: { x: number; z: number } | null = null;
  private inverted = false;
  private lastBodyHeight = 0;
  private lastSolution: RobotPoseSolution | null = null;
  private lastGhostSolution: RobotPoseSolution | null = null;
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
    this.config = config;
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

    const defaultTarget = options.defaultTarget
      ? new THREE.Vector3(...options.defaultTarget)
      : new THREE.Vector3(0, 11, 0);
    const defaultCameraPos = options.defaultCameraPos
      ? new THREE.Vector3(...options.defaultCameraPos)
      : new THREE.Vector3(68, 42, -66);

    this.cameraRig = new CameraRig({
      domElement: this.renderer.domElement,
      fovDeg: RobotScene.PERSPECTIVE_FOV,
      near: 0.5,
      far: 500,
      orthoNear: -500,
      orthoFar: 500,
      aspect: width / height,
      defaultTarget,
      defaultCameraPos,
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

    this.robotRoot = new THREE.Group();
    this.robotRoot.name = "robot-root";
    this.scene.add(this.robotRoot);

    this.bodyGroup = new THREE.Group();
    this.bodyGroup.name = "robot-body";
    this.bodyGroup.add(buildChassisAssemblyGroup(this.assembly));
    this.robotRoot.add(this.bodyGroup);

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

    this.stabilityOverlay = new StabilityOverlay();
    this.showStability = options.showStability ?? false;
    this.stabilityOverlay.setVisible(this.showStability);
    this.scene.add(this.stabilityOverlay.group);
    this.followRobot = options.followRobot ?? false;

    this.legVisuals = {} as Record<LegId, LegVisuals>;
    for (const id of LEG_IDS) {
      const leg = createLegVisuals(id, config, this.assembly, this.bodyGroup);
      this.legVisuals[id] = leg;
      this.robotRoot.add(leg.linkageGroup);
    }

    if (options.inverted) {
      this.setInverted(true);
    }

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
    this.lastSolution = solution;
    this.lastBodyHeight = solution.bodyPose.position.z;
    if (this.inverted) {
      this.robotRoot.position.set(0, this.lastBodyHeight + 4, 0);
    }
    toThreeVec3(solution.bodyPose.position, this.bodyGroup.position);
    toThreeQuaternion(solution.bodyPose.orientation, this.bodyGroup.quaternion);
    this.syncGhostBodyTransform();

    if (this.followRobot && !this.inverted) {
      const nextX = this.bodyGroup.position.x;
      const nextZ = this.bodyGroup.position.z;
      if (this.lastFollowedBodyPos) {
        this.cameraRig.translateTarget(
          nextX - this.lastFollowedBodyPos.x,
          0,
          nextZ - this.lastFollowedBodyPos.z
        );
      }
      this.lastFollowedBodyPos = { x: nextX, z: nextZ };
    } else {
      this.lastFollowedBodyPos = {
        x: this.bodyGroup.position.x,
        z: this.bodyGroup.position.z,
      };
    }

    for (const id of LEG_IDS) {
      updateLegVisuals(
        this.legVisuals[id],
        solution.legs[id],
        this.assembly,
        this.centerPivotVerticalOffset
      );
    }

    if (this.showStability && !this.inverted) {
      const analysis = analyzeRobotStability(this.config, solution, {
        groundedFeet: this.groundedFeetOverride ?? undefined,
      });
      this.stabilityOverlay.update(solution, analysis);
    }
  }

  private ensureGhostRig(): GhostRig {
    if (this.ghostRig) return this.ghostRig;

    const bodyGroup = new THREE.Group();
    bodyGroup.name = "robot-ghost-body";
    bodyGroup.add(buildChassisAssemblyGroup(this.assembly));
    bodyGroup.visible = false;
    this.robotRoot.add(bodyGroup);

    const legVisuals = {} as Record<LegId, LegVisuals>;
    for (const id of LEG_IDS) {
      const ghostLeg = createLegVisuals(
        id,
        this.config,
        this.assembly,
        bodyGroup
      );
      ghostLeg.linkageGroup.visible = false;
      legVisuals[id] = ghostLeg;
    }
    const fade = new GhostFadeController(
      bodyGroup,
      createGhostDepthMaterial(),
      createGhostSilhouetteMaterial()
    );

    this.ghostRig = { bodyGroup, legVisuals, fade };
    return this.ghostRig;
  }

  private syncGhostBodyTransform() {
    if (!this.ghostRig || !this.lastGhostSolution) return;
    if (this.inverted) {
      this.ghostRig.bodyGroup.position.copy(this.bodyGroup.position);
      this.ghostRig.bodyGroup.quaternion.copy(this.bodyGroup.quaternion);
    } else {
      toThreeVec3(
        this.lastGhostSolution.bodyPose.position,
        this.ghostRig.bodyGroup.position
      );
      toThreeQuaternion(
        this.lastGhostSolution.bodyPose.orientation,
        this.ghostRig.bodyGroup.quaternion
      );
    }
  }

  public updateGhost(solution: RobotPoseSolution | null) {
    this.lastGhostSolution = solution;
    if (!solution) {
      this.ghostRig?.fade.hide();
      return;
    }

    const ghost = this.ensureGhostRig();
    ghost.fade.show(solution.feasible);
    this.syncGhostBodyTransform();

    for (const id of LEG_IDS) {
      updateLegVisuals(
        ghost.legVisuals[id],
        solution.legs[id],
        this.assembly,
        this.centerPivotVerticalOffset
      );
    }
  }

  public setAxesVisible(visible: boolean) {
    this.axesGroup.visible = visible;
  }

  public setStabilityVisible(visible: boolean) {
    this.showStability = visible;
    this.stabilityOverlay.setVisible(visible && !this.inverted);
    if (visible && !this.inverted && this.lastSolution) {
      const analysis = analyzeRobotStability(this.config, this.lastSolution, {
        groundedFeet: this.groundedFeetOverride ?? undefined,
      });
      this.stabilityOverlay.update(this.lastSolution, analysis);
    }
  }

  public setGroundedFeet(groundedFeet: Record<LegId, boolean> | null) {
    this.groundedFeetOverride = groundedFeet;
    if (this.showStability && !this.inverted && this.lastSolution) {
      const analysis = analyzeRobotStability(this.config, this.lastSolution, {
        groundedFeet: this.groundedFeetOverride ?? undefined,
      });
      this.stabilityOverlay.update(this.lastSolution, analysis);
    }
  }

  public setFollowRobot(follow: boolean) {
    this.followRobot = follow;
  }

  public setInverted(inverted: boolean) {
    if (this.inverted === inverted) return;
    this.inverted = inverted;
    if (inverted) {
      const bodyHeight =
        this.lastBodyHeight > 0
          ? this.lastBodyHeight
          : this.config.body.nominalHeight;
      this.robotRoot.rotation.set(Math.PI, 0, 0);
      this.robotRoot.position.set(0, bodyHeight + 4, 0);
      this.stabilityOverlay.setVisible(false);
    } else {
      this.robotRoot.rotation.set(0, 0, 0);
      this.robotRoot.position.set(0, 0, 0);
      this.stabilityOverlay.setVisible(this.showStability);
      if (this.showStability && this.lastSolution) {
        const analysis = analyzeRobotStability(this.config, this.lastSolution, {
          groundedFeet: this.groundedFeetOverride ?? undefined,
        });
        this.stabilityOverlay.update(this.lastSolution, analysis);
      }
    }
    this.syncGhostBodyTransform();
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
    this.ghostRig?.fade.step(dtSeconds);
    this.cameraRig.update();
    this.renderer.render(this.scene, this.cameraRig.activeCamera);
  };

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.animationFrameId);
    this.resizeObserver.disconnect();
    this.cameraRig.dispose();

    disposeObject3D(this.scene);

    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
