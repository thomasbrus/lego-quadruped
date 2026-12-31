import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { OutlinePass } from "three/examples/jsm/postprocessing/OutlinePass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";

import {
  QUADRUPED_ASSEMBLY,
  buildChassisAssemblyGroup,
  type RobotAssembly,
  type Vec3Tuple,
} from "@/assembly";
import { createAxisArrowsGroup } from "@/components/parts/axis-arrows";
import type { HardwareHighlight } from "@/hubs";
import { disposeObject3D } from "@/parts";
import {
  LEG_IDS,
  analyzeRobotStability,
  type ImuTiltDeg,
  type LegId,
  type RobotConfig,
  type RobotPoseSolution,
} from "@/robot";

import { CameraRig, type CameraView } from "./camera-controller";
import {
  GhostFadeController,
  createGhostDepthMaterial,
  createGhostSilhouetteMaterial,
} from "./ghost-rig";
import { HardwareHighlighter } from "./hardware-highlighter";
import { updateHubVisuals, type HubIndicatorsById } from "./hub-visuals";
import { InfiniteGrid } from "./infinite-grid";
import {
  createLegVisuals,
  toThreeQuaternion,
  toThreeVec3,
  updateLegVisuals,
  type LegVisuals,
} from "./leg-visuals";
import { StabilityOverlay } from "./stability-overlay";

export type RobotCameraView = CameraView;

export interface RobotSceneOptions {
  assembly?: RobotAssembly;
  showAxes?: boolean;
  showStability?: boolean;
  inverted?: boolean;
  followRobot?: boolean;
  defaultTarget?: Vec3Tuple;
  defaultCameraPos?: Vec3Tuple;
  minAspect?: number;
  autoRender?: boolean;
  pixelRatio?: number;
}

interface GhostRig {
  readonly bodyGroup: THREE.Group;
  readonly legVisuals: Record<LegId, LegVisuals>;
  readonly fade: GhostFadeController;
}

const INVERTED_REST_HEIGHT_STUDS = 4;
const SUPPORT_PLATFORM_ELEVATION_STUDS = 3.5;
const SURFACE_TILT_SMOOTHING_HZ = 5;
const INVERTED_BASE_QUAT = new THREE.Quaternion().setFromAxisAngle(
  new THREE.Vector3(1, 0, 0),
  Math.PI
);
const TMP_INV_BODY_QUAT = new THREE.Quaternion();
const TMP_ROOT_POS = new THREE.Vector3();

export class RobotScene {
  private static readonly CAMERA_FOV_DEG = 34;
  private readonly container: HTMLElement;
  private readonly config: RobotConfig;
  private readonly pixelRatioOverride: number | null;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly cameraRig: CameraRig;
  private readonly assembly: RobotAssembly;
  private readonly centerPivotVerticalOffset: number;
  private readonly surfaceGroup: THREE.Group;
  private readonly supportPlatform: THREE.Group;
  private readonly robotRoot: THREE.Group;
  private readonly bodyGroup: THREE.Group;
  private ghostRig: GhostRig | null = null;
  private readonly highlighter = new HardwareHighlighter();
  private composer: EffectComposer | null = null;
  private outlinePass: OutlinePass | null = null;
  private readonly axesGroup: THREE.Group;
  private readonly legVisuals: Record<LegId, LegVisuals>;
  private readonly groundGrid: InfiniteGrid;
  private readonly stabilityOverlay: StabilityOverlay;
  private showStability = false;
  private surfaceTilt: ImuTiltDeg | null = null;
  private readonly targetSurfaceQuat = new THREE.Quaternion();
  private targetSurfaceY = 0;
  private groundedFeetOverride: Record<LegId, boolean> | null = null;
  private followRobot = false;
  private lastFollowedBodyPos: { x: number; z: number } | null = null;
  private inverted = false;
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
    this.pixelRatioOverride = options.pixelRatio ?? null;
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
    this.renderer.setPixelRatio(
      this.pixelRatioOverride ?? Math.min(window.devicePixelRatio || 1, 2)
    );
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
      fovDeg: RobotScene.CAMERA_FOV_DEG,
      near: -500,
      far: 500,
      aspect: width / height,
      minAspect: options.minAspect,
      defaultTarget,
      defaultCameraPos,
      minZoom: 0.4,
      maxZoom: 4,
    });

    this.syncViewportSize();
    this.cameraRig.resetCamera();

    this.addLights();
    this.groundGrid = new InfiniteGrid();
    this.scene.add(this.groundGrid.mesh);

    this.surfaceGroup = new THREE.Group();
    this.surfaceGroup.name = "support-surface";
    this.scene.add(this.surfaceGroup);

    this.supportPlatform = this.createSupportPlatform();
    this.supportPlatform.visible = false;
    this.surfaceGroup.add(this.supportPlatform);

    this.robotRoot = new THREE.Group();
    this.robotRoot.name = "robot-root";
    this.surfaceGroup.add(this.robotRoot);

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
    this.surfaceGroup.add(this.stabilityOverlay.group);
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

    if (options.autoRender !== false) {
      this.animate();
    }
  }

  private createSupportPlatform(): THREE.Group {
    const group = new THREE.Group();
    group.name = "support-platform";

    const thickness = 0.8;
    const geometry = new THREE.BoxGeometry(58, thickness, 38);
    const material = new THREE.MeshStandardMaterial({
      color: 0x22262f,
      roughness: 0.78,
      metalness: 0.08,
      transparent: true,
      opacity: 0.9,
    });
    const slab = new THREE.Mesh(geometry, material);
    slab.position.set(0, -thickness / 2, 0);
    group.add(slab);

    const edges = new THREE.LineSegments(
      new THREE.EdgesGeometry(geometry),
      new THREE.LineBasicMaterial({
        color: 0x525b6e,
        transparent: true,
        opacity: 0.7,
      })
    );
    edges.position.copy(slab.position);
    group.add(edges);

    return group;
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

  public setLiveSolutionSampler(
    sampler: (() => RobotPoseSolution | null) | null
  ) {
    this.liveSolutionSampler = sampler;
  }

  private ensureOutlineComposer(): OutlinePass {
    if (this.outlinePass && this.composer) {
      return this.outlinePass;
    }
    const width = Math.max(this.container.clientWidth, 1);
    const height = Math.max(this.container.clientHeight, 1);
    const pixelRatio =
      this.pixelRatioOverride ?? Math.min(window.devicePixelRatio || 1, 2);

    const renderTarget = new THREE.WebGLRenderTarget(
      Math.max(1, Math.round(width * pixelRatio)),
      Math.max(1, Math.round(height * pixelRatio)),
      { samples: 4 }
    );
    const composer = new EffectComposer(this.renderer, renderTarget);
    composer.setPixelRatio(pixelRatio);
    composer.setSize(width, height);

    const renderPass = new RenderPass(this.scene, this.cameraRig.camera);
    const outlinePass = new OutlinePass(
      new THREE.Vector2(width, height),
      this.scene,
      this.cameraRig.camera
    );
    outlinePass.visibleEdgeColor.set(0x3b82f6);
    outlinePass.hiddenEdgeColor.set(0x2563eb);
    outlinePass.edgeStrength = 8;
    outlinePass.edgeGlow = 0.45;
    outlinePass.edgeThickness = 2.8;
    outlinePass.pulsePeriod = 0;

    composer.addPass(renderPass);
    composer.addPass(outlinePass);
    composer.addPass(new OutputPass());

    this.composer = composer;
    this.outlinePass = outlinePass;
    return outlinePass;
  }

  public setHardwareHighlight(highlight: HardwareHighlight | null) {
    const selectedObjects = this.highlighter.apply(this.bodyGroup, highlight);
    if (selectedObjects.length > 0) {
      const outlinePass = this.ensureOutlineComposer();
      outlinePass.selectedObjects = selectedObjects;
    } else if (this.outlinePass) {
      this.outlinePass.selectedObjects = [];
    }
  }

  public setHubIndicators(indicators: HubIndicatorsById | null) {
    updateHubVisuals(this.bodyGroup, indicators);
  }

  public update(solution: RobotPoseSolution) {
    this.lastSolution = solution;
    toThreeVec3(solution.bodyPose.position, this.bodyGroup.position);
    toThreeQuaternion(solution.bodyPose.orientation, this.bodyGroup.quaternion);
    this.syncInvertedRootTransform();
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
        imu: this.surfaceTilt,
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
        imu: this.surfaceTilt,
      });
      this.stabilityOverlay.update(this.lastSolution, analysis);
    }
  }

  public setGroundedFeet(groundedFeet: Record<LegId, boolean> | null) {
    this.groundedFeetOverride = groundedFeet;
    if (this.showStability && !this.inverted && this.lastSolution) {
      const analysis = analyzeRobotStability(this.config, this.lastSolution, {
        groundedFeet: this.groundedFeetOverride ?? undefined,
        imu: this.surfaceTilt,
      });
      this.stabilityOverlay.update(this.lastSolution, analysis);
    }
  }

  public setSurfaceTilt(tilt: ImuTiltDeg | null) {
    this.surfaceTilt = tilt;
    this.syncSurfaceTiltTargets();
    if (this.showStability && !this.inverted && this.lastSolution) {
      const analysis = analyzeRobotStability(this.config, this.lastSolution, {
        groundedFeet: this.groundedFeetOverride ?? undefined,
        imu: this.surfaceTilt,
      });
      this.stabilityOverlay.update(this.lastSolution, analysis);
    }
  }

  private syncSurfaceTiltTargets() {
    if (this.surfaceTilt && !this.inverted) {
      toThreeQuaternion(
        {
          roll: this.surfaceTilt.rollDeg,
          pitch: this.surfaceTilt.pitchDeg,
          yaw: 0,
        },
        this.targetSurfaceQuat
      );
      this.targetSurfaceY = SUPPORT_PLATFORM_ELEVATION_STUDS;
      this.supportPlatform.visible = true;
    } else {
      this.targetSurfaceQuat.identity();
      this.targetSurfaceY = 0;
      this.supportPlatform.visible = false;
      this.surfaceGroup.quaternion.identity();
      this.surfaceGroup.position.y = 0;
    }
  }

  public setFollowRobot(follow: boolean) {
    this.followRobot = follow;
  }

  private syncInvertedRootTransform() {
    if (!this.inverted) {
      this.robotRoot.quaternion.identity();
      this.robotRoot.position.set(0, 0, 0);
      return;
    }

    // Cancel bodyGroup's pose so the chassis lies stationary on its back at
    // y = INVERTED_REST_HEIGHT_STUDS while all legs stay attached and move freely.
    TMP_INV_BODY_QUAT.copy(this.bodyGroup.quaternion).invert();
    this.robotRoot.quaternion
      .copy(INVERTED_BASE_QUAT)
      .multiply(TMP_INV_BODY_QUAT);
    TMP_ROOT_POS.copy(this.bodyGroup.position)
      .applyQuaternion(this.robotRoot.quaternion)
      .negate();
    TMP_ROOT_POS.y += INVERTED_REST_HEIGHT_STUDS;
    this.robotRoot.position.copy(TMP_ROOT_POS);
  }

  public setInverted(inverted: boolean) {
    if (this.inverted === inverted) return;
    this.inverted = inverted;
    if (inverted) {
      if (!this.lastSolution) {
        this.bodyGroup.position.set(0, this.config.body.nominalHeight, 0);
        this.bodyGroup.quaternion.identity();
      }
      this.syncInvertedRootTransform();
      this.cameraRig.centerTargetXZ(0, 0);
      this.stabilityOverlay.setVisible(false);
    } else {
      this.syncInvertedRootTransform();
      this.cameraRig.centerTargetXZ(
        this.bodyGroup.position.x,
        this.bodyGroup.position.z
      );
      this.lastFollowedBodyPos = {
        x: this.bodyGroup.position.x,
        z: this.bodyGroup.position.z,
      };
      this.stabilityOverlay.setVisible(this.showStability);
      if (this.showStability && this.lastSolution) {
        const analysis = analyzeRobotStability(this.config, this.lastSolution, {
          groundedFeet: this.groundedFeetOverride ?? undefined,
          imu: this.surfaceTilt,
        });
        this.stabilityOverlay.update(this.lastSolution, analysis);
      }
    }
    this.syncSurfaceTiltTargets();
    this.syncGhostBodyTransform();
  }

  private getRobotFocusXZ(): { x: number; z: number } {
    if (this.inverted) {
      return { x: 0, z: 0 };
    }
    return {
      x: this.bodyGroup.position.x,
      z: this.bodyGroup.position.z,
    };
  }

  public resetCamera() {
    this.cameraRig.resetCamera(this.getRobotFocusXZ());
  }

  public setCameraView(view: RobotCameraView) {
    this.cameraRig.setCameraView(view, this.getRobotFocusXZ());
  }

  public zoomIn() {
    this.cameraRig.zoomIn();
  }

  public zoomOut() {
    this.cameraRig.zoomOut();
  }

  public setCameraPose(position: Vec3Tuple, target: Vec3Tuple, zoom?: number) {
    this.cameraRig.camera.position.set(position[0], position[1], position[2]);
    this.cameraRig.controls.target.set(target[0], target[1], target[2]);
    if (zoom !== undefined) {
      this.cameraRig.camera.zoom = zoom;
      this.cameraRig.camera.updateProjectionMatrix();
    }
    this.cameraRig.camera.lookAt(this.cameraRig.controls.target);
  }

  public renderNow() {
    if (this.disposed) return;
    this.syncViewportSize();
    this.surfaceGroup.quaternion.copy(this.targetSurfaceQuat);
    this.surfaceGroup.position.y = this.targetSurfaceY;
    this.groundGrid.update(
      this.cameraRig.controls.target.x,
      this.cameraRig.controls.target.z,
      this.cameraRig.camera.zoom
    );
    if (
      this.composer &&
      this.outlinePass &&
      this.outlinePass.selectedObjects.length > 0
    ) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.cameraRig.camera);
    }
  }

  private syncViewportSize() {
    const width = Math.max(this.container.clientWidth, 1);
    const height = Math.max(this.container.clientHeight, 1);
    const pixelRatio =
      this.pixelRatioOverride ?? Math.min(window.devicePixelRatio || 1, 2);
    this.cameraRig.setAspect(width / height);
    this.renderer.setPixelRatio(pixelRatio);
    this.renderer.setSize(width, height, false);
    if (this.composer && this.outlinePass) {
      this.composer.setPixelRatio(pixelRatio);
      this.composer.setSize(width, height);
      this.outlinePass.resolution.set(width, height);
    }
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
    if (this.supportPlatform.visible) {
      const alpha = 1 - Math.exp(-SURFACE_TILT_SMOOTHING_HZ * dtSeconds);
      this.surfaceGroup.quaternion.slerp(this.targetSurfaceQuat, alpha);
      this.surfaceGroup.position.y +=
        (this.targetSurfaceY - this.surfaceGroup.position.y) * alpha;
    }
    this.ghostRig?.fade.step(dtSeconds);
    this.cameraRig.update();
    this.groundGrid.update(
      this.cameraRig.controls.target.x,
      this.cameraRig.controls.target.z,
      this.cameraRig.camera.zoom
    );
    if (
      this.composer &&
      this.outlinePass &&
      this.outlinePass.selectedObjects.length > 0
    ) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.cameraRig.camera);
    }
  };

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.animationFrameId);
    this.resizeObserver.disconnect();
    this.cameraRig.dispose();
    this.outlinePass?.dispose();
    this.composer?.dispose();

    disposeObject3D(this.scene);

    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
