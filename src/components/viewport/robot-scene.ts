import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";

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

interface LegMeshes {
  group: THREE.Group;
  railMain: THREE.Mesh;
  turntableRear: THREE.Mesh;
  turntableFront: THREE.Mesh;
  centerPivot: THREE.Mesh;
  rearSlider: THREE.Mesh;
  frontSlider: THREE.Mesh;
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
  private readonly bodyGroup: THREE.Group;
  private readonly bodyFrameMesh: THREE.LineSegments;
  private readonly bodyFillMesh: THREE.Mesh;
  private readonly frontArrowMesh: THREE.Mesh;
  private readonly hubFrontMesh: THREE.Mesh;
  private readonly hubRearMesh: THREE.Mesh;
  private readonly mountStruts: Record<LegId, THREE.Mesh>;
  private readonly legMeshes: Record<LegId, LegMeshes>;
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

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x141518);

    const width = Math.max(container.clientWidth, 1);
    const height = Math.max(container.clientHeight, 1);

    this.camera = new THREE.PerspectiveCamera(42, width / height, 0.5, 400);
    this.camera.position.set(46, 30, 44);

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
    this.controls.target.set(0, 9, 0);
    this.controls.minDistance = 12;
    this.controls.maxDistance = 120;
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

    // Body chassis group
    this.bodyGroup = new THREE.Group();
    this.scene.add(this.bodyGroup);

    const boxGeom = new THREE.BoxGeometry(
      config.body.length,
      config.body.height,
      config.body.width
    );
    const edgesGeom = new THREE.EdgesGeometry(boxGeom);

    this.bodyFillMesh = new THREE.Mesh(
      boxGeom,
      new THREE.MeshStandardMaterial({
        color: 0x262930,
        roughness: 0.7,
        metalness: 0.15,
        transparent: true,
        opacity: 0.65,
      })
    );
    this.bodyGroup.add(this.bodyFillMesh);

    this.bodyFrameMesh = new THREE.LineSegments(
      edgesGeom,
      new THREE.LineBasicMaterial({ color: 0x6b7280 })
    );
    this.bodyGroup.add(this.bodyFrameMesh);

    // Two stylized LEGO hubs seated inside the chassis
    const hubGeom = new THREE.BoxGeometry(8, 3.2, 7);
    const hubMat = new THREE.MeshStandardMaterial({
      color: 0xeab308,
      roughness: 0.4,
      metalness: 0.1,
    });
    this.hubFrontMesh = new THREE.Mesh(hubGeom, hubMat);
    this.hubFrontMesh.position.set(6.5, 0.6, 0);
    this.bodyGroup.add(this.hubFrontMesh);

    this.hubRearMesh = new THREE.Mesh(hubGeom, hubMat);
    this.hubRearMesh.position.set(-6.5, 0.6, 0);
    this.bodyGroup.add(this.hubRearMesh);

    // Front (+X) indicator cone on top of body
    const arrowGeom = new THREE.ConeGeometry(1.5, 3.5, 4);
    arrowGeom.rotateZ(-Math.PI / 2);
    this.frontArrowMesh = new THREE.Mesh(
      arrowGeom,
      new THREE.MeshStandardMaterial({
        color: 0xfacc15,
        roughness: 0.35,
        metalness: 0.15,
      })
    );
    this.frontArrowMesh.position.set(
      config.body.length / 2 - 2.5,
      config.body.height / 2 + 0.9,
      0
    );
    this.bodyGroup.add(this.frontArrowMesh);

    // Mount struts connecting body sides to each hip mount
    const strutGeom = new THREE.CylinderGeometry(0.45, 0.45, 1, 10);
    const strutMat = new THREE.MeshStandardMaterial({
      color: 0x525866,
      roughness: 0.5,
      metalness: 0.4,
    });
    this.mountStruts = {} as Record<LegId, THREE.Mesh>;
    for (const id of LEG_IDS) {
      const mesh = new THREE.Mesh(strutGeom, strutMat);
      const m = config.mounts[id];
      const inner = toThreeVec3({
        x: m.position.x,
        y: (m.side * config.body.width) / 2,
        z: m.position.z,
      });
      const outer = toThreeVec3(m.position);
      placeSegment(mesh, inner, outer);
      this.bodyGroup.add(mesh);
      this.mountStruts[id] = mesh;
    }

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

    // Build all 4 legs
    this.legMeshes = {} as Record<LegId, LegMeshes>;
    for (const id of LEG_IDS) {
      const leg = this.createLegMeshes(config);
      this.legMeshes[id] = leg;
      this.scene.add(leg.group);
    }

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(container);

    this.animate();
  }

  private addLights() {
    const ambient = new THREE.AmbientLight(0xffffff, 0.7);
    this.scene.add(ambient);

    const key = new THREE.DirectionalLight(0xffffff, 1.3);
    key.position.set(30, 50, 35);
    this.scene.add(key);

    const fill = new THREE.DirectionalLight(0x93c5fd, 0.45);
    fill.position.set(-30, 20, -25);
    this.scene.add(fill);

    const rim = new THREE.DirectionalLight(0xfef08a, 0.3);
    rim.position.set(0, 15, -40);
    this.scene.add(rim);
  }

  private addGround() {
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(140, 140),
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
    const fineGrid = new THREE.GridHelper(80, 80, 0x2a2e38, 0x22252e);
    fineGrid.position.y = 0.0;
    this.scene.add(fineGrid);

    const majorGrid = new THREE.GridHelper(80, 16, 0x3d4352, 0x323745);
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

  private createLegMeshes(config: RobotConfig): LegMeshes {
    const group = new THREE.Group();
    const { leg } = config;

    const railMat = new THREE.MeshStandardMaterial({
      color: 0x9ca3af,
      roughness: 0.35,
      metalness: 0.65,
    });
    const turntableMat = new THREE.MeshStandardMaterial({
      color: 0x4b5563,
      roughness: 0.45,
      metalness: 0.5,
    });
    const rearSliderMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      roughness: 0.35,
      metalness: 0.2,
    });
    const frontSliderMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      roughness: 0.35,
      metalness: 0.2,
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

    const railMain = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.32, 1, 12),
      railMat
    );
    group.add(railMain);

    const ttGeom = new THREE.CylinderGeometry(
      leg.turntableRadius,
      leg.turntableRadius,
      0.85,
      20
    );
    const turntableRear = new THREE.Mesh(ttGeom, turntableMat);
    const turntableFront = new THREE.Mesh(ttGeom, turntableMat);
    group.add(turntableRear, turntableFront);

    const centerPivot = new THREE.Mesh(
      new THREE.CylinderGeometry(0.65, 0.65, 1.3, 14),
      turntableMat
    );
    group.add(centerPivot);

    const sliderGeom = new THREE.BoxGeometry(1.5, 1.35, 1.35);
    const rearSlider = new THREE.Mesh(sliderGeom, rearSliderMat);
    const frontSlider = new THREE.Mesh(sliderGeom, frontSliderMat);
    group.add(rearSlider, frontSlider);

    const linkGeom = new THREE.BoxGeometry(0.65, 1, 0.55);
    const rearLink = new THREE.Mesh(linkGeom, linkMaterial);
    const frontLink = new THREE.Mesh(linkGeom, linkMaterial);
    group.add(rearLink, frontLink);

    const coupler = new THREE.Mesh(
      new THREE.BoxGeometry(0.75, 1, 0.85),
      couplerMaterial
    );
    group.add(coupler);

    const slidingBeam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.28, 1, 10),
      beamMat
    );
    group.add(slidingBeam);

    const pinGeom = new THREE.SphereGeometry(0.42, 12, 12);
    const pinRear = new THREE.Mesh(pinGeom, pinMat);
    const pinFront = new THREE.Mesh(pinGeom, pinMat);
    const pinCouplerRear = new THREE.Mesh(pinGeom, pinMat);
    const pinCouplerFront = new THREE.Mesh(pinGeom, pinMat);
    group.add(pinRear, pinFront, pinCouplerRear, pinCouplerFront);

    // Sideways balloon tire (thick rounded cylinder)
    const tireGeom = new THREE.CylinderGeometry(
      leg.tireRadius,
      leg.tireRadius,
      leg.tireWidth,
      24
    );
    const tire = new THREE.Mesh(tireGeom, tireMat);
    group.add(tire);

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
    group.add(contactRing);

    // Target ghost sphere (only shown when target is unreachable / clamped)
    const targetGhost = new THREE.Mesh(
      new THREE.SphereGeometry(0.7, 14, 14),
      new THREE.MeshBasicMaterial({
        color: 0xef4444,
        wireframe: true,
      })
    );
    targetGhost.visible = false;
    group.add(targetGhost);

    return {
      group,
      railMain,
      turntableRear,
      turntableFront,
      centerPivot,
      rearSlider,
      frontSlider,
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

    // 2. Update each leg from solved world points
    for (const id of LEG_IDS) {
      this.updateLeg(this.legMeshes[id], solution.legs[id], selectedLeg === id);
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
    meshes: LegMeshes,
    leg: SolvedLegState,
    isSelected: boolean
  ) {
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

    // Rail axis unit vector
    const railDir = new THREE.Vector3()
      .subVectors(railFront, railRear)
      .normalize();
    const railQuat = new THREE.Quaternion().setFromUnitVectors(UP_Y, railDir);

    // Leg plane normal (lateral axis of the rolled leg)
    const beamDir = new THREE.Vector3().subVectors(tirePos, pivot).normalize();
    const lateralAxis = new THREE.Vector3()
      .crossVectors(railDir, beamDir)
      .normalize();
    const lateralQuat =
      lateralAxis.lengthSq() > 1e-6
        ? new THREE.Quaternion().setFromUnitVectors(UP_Y, lateralAxis)
        : new THREE.Quaternion();

    placeSegment(meshes.railMain, railRear, railFront);

    meshes.turntableRear.position.copy(railRear);
    meshes.turntableRear.quaternion.copy(railQuat);

    meshes.turntableFront.position.copy(railFront);
    meshes.turntableFront.quaternion.copy(railQuat);

    meshes.centerPivot.position.copy(pivot);
    meshes.centerPivot.quaternion.copy(lateralQuat);

    // Sliders aligned with rail
    const sliderQuat = new THREE.Quaternion().setFromUnitVectors(
      new THREE.Vector3(1, 0, 0),
      railDir
    );
    meshes.rearSlider.position.copy(rearS);
    meshes.rearSlider.quaternion.copy(sliderQuat);

    meshes.frontSlider.position.copy(frontS);
    meshes.frontSlider.quaternion.copy(sliderQuat);

    // Links, coupler, and sliding beam
    placeSegment(meshes.rearLink, rearS, cRear);
    placeSegment(meshes.frontLink, frontS, cFront);
    placeSegment(meshes.coupler, cRear, cFront);
    placeSegment(meshes.slidingBeam, beamTop, tirePos);

    meshes.pinRear.position.copy(rearS);
    meshes.pinFront.position.copy(frontS);
    meshes.pinCouplerRear.position.copy(cRear);
    meshes.pinCouplerFront.position.copy(cFront);

    // Balloon tire mounted sideways (axle along lateralAxis)
    meshes.tire.position.copy(tirePos);
    meshes.tire.quaternion.copy(lateralQuat);

    // Ground contact indicator ring
    const contact = toThreeVec3(p.contactPoint);
    meshes.contactRing.position.set(contact.x, 0.04, contact.z);

    // Highlight or warning tint
    if (!leg.reachable) {
      meshes.linkMaterial.color.setHex(0xf87171);
      meshes.couplerMaterial.color.setHex(0xef4444);
      meshes.targetGhost.visible = true;
      toThreeVec3(leg.targetFootWorld, meshes.targetGhost.position);
    } else if (isSelected) {
      meshes.linkMaterial.color.setHex(0xfacc15);
      meshes.couplerMaterial.color.setHex(0xfde047);
      meshes.targetGhost.visible = false;
    } else {
      meshes.linkMaterial.color.setHex(0xe5e7eb);
      meshes.couplerMaterial.color.setHex(0xd1d5db);
      meshes.targetGhost.visible = false;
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
    const target = new THREE.Vector3(0, 9, 0);
    switch (preset) {
      case "iso":
        this.camera.position.set(46, 30, 44);
        break;
      case "front":
        this.camera.position.set(56, 12, 0);
        break;
      case "side":
        this.camera.position.set(0, 12, 56);
        break;
      case "top":
        this.camera.position.set(0.01, 62, 0.01);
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
