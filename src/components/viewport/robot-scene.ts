import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";

import {
  QUADRUPED_ASSEMBLY,
  buildAssemblySubmodelInstance,
  buildChassisAssemblyGroup,
  type RobotAssembly,
} from "@/assembly";
import { isVec3Tuple, type Vec3Tuple } from "@/lib/hmr-camera-state";
import {
  LEG_IDS,
  eulerDegToMat3,
  type EulerDeg,
  type LegId,
  type RobotConfig,
  type RobotPoseSolution,
  type SolvedLegState,
  type Vec3,
} from "@/robot";

export type CameraPreset = "iso" | "front" | "side" | "top";

export interface RobotCameraState {
  position: Vec3Tuple;
  target: Vec3Tuple;
}

export interface RobotSceneOptions {
  assembly?: RobotAssembly;
  initialCameraState?: RobotCameraState;
  onCameraChange?: (state: RobotCameraState) => void;
}

export function parseRobotCameraState(value: unknown): RobotCameraState | null {
  if (!value || typeof value !== "object") return null;

  const candidate = value as Record<string, unknown>;
  if (!isVec3Tuple(candidate.position) || !isVec3Tuple(candidate.target)) {
    return null;
  }

  return {
    position: candidate.position,
    target: candidate.target,
  };
}

const UP_Y = new THREE.Vector3(0, 1, 0);
const DEG_TO_RAD = Math.PI / 180;

/** Converts robot Z-up coordinates (studs) to Three.js Y-up coordinates. */
function toThreeVec3(v: Vec3, target = new THREE.Vector3()): THREE.Vector3 {
  return target.set(v.x, v.z, -v.y);
}

/** Converts robot Z-up Euler degrees to a Three.js Y-up quaternion. */
function toThreeQuaternion(
  euler: EulerDeg,
  target = new THREE.Quaternion()
): THREE.Quaternion {
  const r = eulerDegToMat3(euler);
  const m = new THREE.Matrix4().set(
    r[0],
    r[2],
    -r[1],
    0,
    r[6],
    r[8],
    -r[7],
    0,
    -r[3],
    -r[5],
    r[4],
    0,
    0,
    0,
    0,
    1
  );
  return target.setFromRotationMatrix(m);
}

/** Aligns a Y-axis cylinder/box mesh between two 3D points. */
function placeSegment(
  mesh: THREE.Object3D,
  a: THREE.Vector3,
  b: THREE.Vector3
) {
  const dir = new THREE.Vector3().subVectors(b, a);
  const len = dir.length();
  mesh.position.copy(a).addScaledVector(dir, 0.5);
  if (len > 1e-6) {
    mesh.scale.set(1, len, 1);
    mesh.quaternion.setFromUnitVectors(UP_Y, dir.normalize());
  }
}

interface LegVisuals {
  /** Mounted inside `bodyGroup`, rotates around local +X by `hipRollDeg`. */
  hipRollGroup: THREE.Group;
  rearSliderGroup: THREE.Group;
  frontSliderGroup: THREE.Group;
  /** World-space parallel linkage meshes (pending LEGO leg submodels). */
  linkageGroup: THREE.Group;
  centerPivot: THREE.Mesh;
  rearLink: THREE.Mesh;
  frontLink: THREE.Mesh;
  coupler: THREE.Mesh;
  slidingBeam: THREE.Mesh;
  pinRear: THREE.Mesh;
  pinFront: THREE.Mesh;
  pinCouplerRear: THREE.Mesh;
  pinCouplerFront: THREE.Mesh;
  tire: THREE.Mesh;
  contactRing: THREE.Mesh;
  targetGhost: THREE.Mesh;
  linkMaterial: THREE.MeshStandardMaterial;
  couplerMaterial: THREE.MeshStandardMaterial;
}

export class RobotScene {
  private readonly container: HTMLElement;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly controls: OrbitControls;
  private readonly assembly: RobotAssembly;
  private readonly bodyGroup: THREE.Group;
  private readonly legVisuals: Record<LegId, LegVisuals>;
  private readonly supportPolyLine: THREE.LineLoop;
  private readonly resizeObserver: ResizeObserver;
  private readonly onCameraChange?: (state: RobotCameraState) => void;
  private cameraCustomized = false;
  private animationFrameId = 0;
  private disposed = false;

  constructor(
    container: HTMLElement,
    config: RobotConfig,
    options: RobotSceneOptions = {}
  ) {
    this.container = container;
    this.assembly = options.assembly ?? QUADRUPED_ASSEMBLY;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x141518);

    const width = Math.max(container.clientWidth, 1);
    const height = Math.max(container.clientHeight, 1);

    this.camera = new THREE.PerspectiveCamera(42, width / height, 0.5, 500);
    this.camera.position.set(68, 42, 66);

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
    this.controls.target.set(0, 11, 0);
    this.controls.minDistance = 16;
    this.controls.maxDistance = 180;
    this.controls.maxPolarAngle = Math.PI * 0.495;
    this.onCameraChange = options.onCameraChange;
    this.controls.addEventListener("start", this.handleControlsStart);
    this.controls.addEventListener("end", this.handleControlsEnd);
    if (options.initialCameraState) {
      this.applyCameraState(options.initialCameraState);
      this.cameraCustomized = true;
    } else {
      this.controls.update();
    }

    this.addLights();
    this.addGround();

    // Body chassis built from real LEGO submodels defined in the assembly
    this.bodyGroup = new THREE.Group();
    this.bodyGroup.name = "robot-body";
    this.bodyGroup.add(buildChassisAssemblyGroup(this.assembly));
    this.scene.add(this.bodyGroup);

    // Support polygon on the ground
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

    // Build all 4 articulated leg assemblies
    this.legVisuals = {} as Record<LegId, LegVisuals>;
    for (const id of LEG_IDS) {
      const leg = this.createLegVisuals(id, config);
      this.legVisuals[id] = leg;
      this.scene.add(leg.linkageGroup);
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

    // 1-stud minor grid + 5-stud major grid
    const fineGrid = new THREE.GridHelper(100, 100, 0x2a2e38, 0x22252e);
    fineGrid.position.y = 0.0;
    this.scene.add(fineGrid);

    const majorGrid = new THREE.GridHelper(100, 20, 0x3d4352, 0x323745);
    majorGrid.position.y = 0.01;
    this.scene.add(majorGrid);

    // Small world origin axes triad (X = red forward, Y_robot = green left, Z_robot = blue up)
    const axisLen = 4;
    const makeAxis = (to: THREE.Vector3, color: number) => {
      const geom = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(0, 0.05, 0),
        to.clone().add(new THREE.Vector3(0, 0.05, 0)),
      ]);
      this.scene.add(
        new THREE.Line(geom, new THREE.LineBasicMaterial({ color }))
      );
    };
    makeAxis(new THREE.Vector3(axisLen, 0, 0), 0xef4444); // +X forward
    makeAxis(new THREE.Vector3(0, 0, -axisLen), 0x22c55e); // +Y left
    makeAxis(new THREE.Vector3(0, axisLen, 0), 0x3b82f6); // +Z up
  }

  private createLegVisuals(id: LegId, config: RobotConfig): LegVisuals {
    const mount = config.mounts[id];
    const legSpec = this.assembly.leg;

    // 1. Hip mount frame anchored in body space
    const mountGroup = new THREE.Group();
    mountGroup.name = `leg-mount-${id}`;
    toThreeVec3(mount.position, mountGroup.position);
    toThreeQuaternion(mount.orientation, mountGroup.quaternion);
    this.bodyGroup.add(mountGroup);

    // 2. Hip roll frame containing the LEGO hip submodel and both moving worm sliders
    const hipRollGroup = new THREE.Group();
    hipRollGroup.name = `leg-hip-roll-${id}`;
    mountGroup.add(hipRollGroup);

    const hipMesh = buildAssemblySubmodelInstance(
      legSpec.hipSubmodelId,
      `hip-${id}`
    );
    hipRollGroup.add(hipMesh);

    const rearSliderGroup = buildAssemblySubmodelInstance(
      legSpec.sliderSubmodelId,
      `rear-slider-${id}`
    );
    if (legSpec.rearSliderRotationDeg) {
      rearSliderGroup.rotation.set(
        legSpec.rearSliderRotationDeg[0] * DEG_TO_RAD,
        legSpec.rearSliderRotationDeg[1] * DEG_TO_RAD,
        legSpec.rearSliderRotationDeg[2] * DEG_TO_RAD
      );
    }
    hipRollGroup.add(rearSliderGroup);

    const frontSliderGroup = buildAssemblySubmodelInstance(
      legSpec.sliderSubmodelId,
      `front-slider-${id}`
    );
    if (legSpec.frontSliderRotationDeg) {
      frontSliderGroup.rotation.set(
        legSpec.frontSliderRotationDeg[0] * DEG_TO_RAD,
        legSpec.frontSliderRotationDeg[1] * DEG_TO_RAD,
        legSpec.frontSliderRotationDeg[2] * DEG_TO_RAD
      );
    }
    hipRollGroup.add(frontSliderGroup);

    // 3. Parallel linkage meshes below the sliders (replaced as leg submodels are added)
    const linkageGroup = new THREE.Group();
    linkageGroup.name = `leg-linkage-${id}`;
    const { leg } = config;

    const pivotMat = new THREE.MeshStandardMaterial({
      color: 0x4b5563,
      roughness: 0.45,
      metalness: 0.5,
    });
    const linkMaterial = new THREE.MeshStandardMaterial({
      color: 0xe5e7eb,
      roughness: 0.4,
      metalness: 0.25,
    });
    const couplerMaterial = new THREE.MeshStandardMaterial({
      color: 0xd1d5db,
      roughness: 0.4,
      metalness: 0.3,
    });
    const beamMat = new THREE.MeshStandardMaterial({
      color: 0x64748b,
      roughness: 0.35,
      metalness: 0.6,
    });
    const pinMat = new THREE.MeshStandardMaterial({
      color: 0x111827,
      roughness: 0.6,
      metalness: 0.2,
    });
    const tireMat = new THREE.MeshStandardMaterial({
      color: 0x1f232a,
      roughness: 0.85,
      metalness: 0.05,
    });

    const centerPivot = new THREE.Mesh(
      new THREE.CylinderGeometry(0.65, 0.65, 1.3, 14),
      pivotMat
    );
    linkageGroup.add(centerPivot);

    const linkGeom = new THREE.BoxGeometry(0.65, 1, 0.55);
    const rearLink = new THREE.Mesh(linkGeom, linkMaterial);
    const frontLink = new THREE.Mesh(linkGeom, linkMaterial);
    linkageGroup.add(rearLink, frontLink);

    const coupler = new THREE.Mesh(
      new THREE.BoxGeometry(0.75, 1, 0.85),
      couplerMaterial
    );
    linkageGroup.add(coupler);

    const slidingBeam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.28, 1, 10),
      beamMat
    );
    linkageGroup.add(slidingBeam);

    const pinGeom = new THREE.SphereGeometry(0.42, 12, 12);
    const pinRear = new THREE.Mesh(pinGeom, pinMat);
    const pinFront = new THREE.Mesh(pinGeom, pinMat);
    const pinCouplerRear = new THREE.Mesh(pinGeom, pinMat);
    const pinCouplerFront = new THREE.Mesh(pinGeom, pinMat);
    linkageGroup.add(pinRear, pinFront, pinCouplerRear, pinCouplerFront);

    // Sideways balloon tire (thick rounded cylinder)
    const tireGeom = new THREE.CylinderGeometry(
      leg.tireRadius,
      leg.tireRadius,
      leg.tireWidth,
      24
    );
    const tire = new THREE.Mesh(tireGeom, tireMat);
    linkageGroup.add(tire);

    // Ground contact ring
    const contactRing = new THREE.Mesh(
      new THREE.RingGeometry(0.45, 0.85, 20),
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.75,
      })
    );
    contactRing.rotation.x = -Math.PI / 2;
    linkageGroup.add(contactRing);

    // Target ghost sphere (only shown when target is unreachable / clamped)
    const targetGhost = new THREE.Mesh(
      new THREE.SphereGeometry(0.7, 14, 14),
      new THREE.MeshBasicMaterial({
        color: 0xef4444,
        wireframe: true,
      })
    );
    targetGhost.visible = false;
    linkageGroup.add(targetGhost);

    return {
      hipRollGroup,
      rearSliderGroup,
      frontSliderGroup,
      linkageGroup,
      centerPivot,
      rearLink,
      frontLink,
      coupler,
      slidingBeam,
      pinRear,
      pinFront,
      pinCouplerRear,
      pinCouplerFront,
      tire,
      contactRing,
      targetGhost,
      linkMaterial,
      couplerMaterial,
    };
  }

  public update(solution: RobotPoseSolution, selectedLeg: LegId | null = null) {
    // 1. Update body chassis transform
    toThreeVec3(solution.bodyPose.position, this.bodyGroup.position);
    toThreeQuaternion(solution.bodyPose.orientation, this.bodyGroup.quaternion);

    // 2. Update each leg's articulated submodels and parallel linkage
    for (const id of LEG_IDS) {
      this.updateLeg(
        this.legVisuals[id],
        solution.legs[id],
        selectedLeg === id
      );
    }

    // 3. Update support polygon on the ground (order: FL -> FR -> RR -> RL)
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

  private updateLeg(
    visuals: LegVisuals,
    leg: SolvedLegState,
    isSelected: boolean
  ) {
    const legSpec = this.assembly.leg;

    // 1. Drive hip roll and worm-slider submodels from solved joint coordinates
    visuals.hipRollGroup.rotation.x = leg.joints.hipRollDeg * DEG_TO_RAD;
    visuals.rearSliderGroup.position.set(
      leg.joints.rearSlider,
      legSpec.railVerticalOffset,
      -legSpec.railLateralOffset
    );
    visuals.frontSliderGroup.position.set(
      leg.joints.frontSlider,
      legSpec.railVerticalOffset,
      -legSpec.railLateralOffset
    );

    // 2. Update parallel linkage from solved world points
    const p = leg.pointsWorld;

    const railRear = toThreeVec3(p.railRearEnd);
    const railFront = toThreeVec3(p.railFrontEnd);
    const pivot = toThreeVec3(p.centerPivot);
    const rearS = toThreeVec3(p.rearSlider);
    const frontS = toThreeVec3(p.frontSlider);
    const cRear = toThreeVec3(p.couplerRearPin);
    const cFront = toThreeVec3(p.couplerFrontPin);
    const beamTop = toThreeVec3(p.beamTop);
    const tirePos = toThreeVec3(p.tireCenter);

    const railDir = new THREE.Vector3()
      .subVectors(railFront, railRear)
      .normalize();
    const beamDir = new THREE.Vector3().subVectors(tirePos, pivot).normalize();
    const lateralAxis = new THREE.Vector3()
      .crossVectors(railDir, beamDir)
      .normalize();
    const lateralQuat =
      lateralAxis.lengthSq() > 1e-6
        ? new THREE.Quaternion().setFromUnitVectors(UP_Y, lateralAxis)
        : new THREE.Quaternion();

    visuals.centerPivot.position.copy(pivot);
    visuals.centerPivot.quaternion.copy(lateralQuat);

    placeSegment(visuals.rearLink, rearS, cRear);
    placeSegment(visuals.frontLink, frontS, cFront);
    placeSegment(visuals.coupler, cRear, cFront);
    placeSegment(visuals.slidingBeam, beamTop, tirePos);

    visuals.pinRear.position.copy(rearS);
    visuals.pinFront.position.copy(frontS);
    visuals.pinCouplerRear.position.copy(cRear);
    visuals.pinCouplerFront.position.copy(cFront);

    visuals.tire.position.copy(tirePos);
    visuals.tire.quaternion.copy(lateralQuat);

    const contact = toThreeVec3(p.contactPoint);
    visuals.contactRing.position.set(contact.x, 0.04, contact.z);

    if (!leg.reachable) {
      visuals.linkMaterial.color.setHex(0xf87171);
      visuals.couplerMaterial.color.setHex(0xef4444);
      visuals.targetGhost.visible = true;
      toThreeVec3(leg.targetFootWorld, visuals.targetGhost.position);
    } else if (isSelected) {
      visuals.linkMaterial.color.setHex(0xfacc15);
      visuals.couplerMaterial.color.setHex(0xfde047);
      visuals.targetGhost.visible = false;
    } else {
      visuals.linkMaterial.color.setHex(0xe5e7eb);
      visuals.couplerMaterial.color.setHex(0xd1d5db);
      visuals.targetGhost.visible = false;
    }
  }

  private handleControlsStart = () => {
    this.cameraCustomized = true;
  };

  private handleControlsEnd = () => {
    this.cameraCustomized = true;
    this.onCameraChange?.(this.getCameraState());
  };

  public hasCustomCameraState(): boolean {
    return this.cameraCustomized;
  }

  public getCameraState(): RobotCameraState {
    const pos = this.camera.position;
    const target = this.controls.target;
    return {
      position: [pos.x, pos.y, pos.z],
      target: [target.x, target.y, target.z],
    };
  }

  public applyCameraState(state: RobotCameraState) {
    this.camera.position.set(
      state.position[0],
      state.position[1],
      state.position[2]
    );
    this.controls.target.set(state.target[0], state.target[1], state.target[2]);
    this.controls.update();
  }

  public setCameraPreset(preset: CameraPreset) {
    const target = new THREE.Vector3(0, 11, 0);
    switch (preset) {
      case "iso":
        this.camera.position.set(68, 42, 66);
        break;
      case "front":
        this.camera.position.set(82, 16, 0);
        break;
      case "side":
        this.camera.position.set(0, 16, 82);
        break;
      case "top":
        this.camera.position.set(0.01, 92, 0.01);
        break;
    }
    this.controls.target.copy(target);
    this.controls.update();
    this.cameraCustomized = preset !== "iso";
    if (this.cameraCustomized) {
      this.onCameraChange?.(this.getCameraState());
    }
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
    this.controls.removeEventListener("start", this.handleControlsStart);
    this.controls.removeEventListener("end", this.handleControlsEnd);
    this.controls.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
