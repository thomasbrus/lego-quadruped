import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";

import {
  QUADRUPED_ASSEMBLY,
  buildAssemblySubmodelInstance,
  buildChassisAssemblyGroup,
  getActuatorChassisPartTarget,
  getHubChassisPartTarget,
  getSubmodelAnchor,
  resolveChassisPartObject,
  type RobotAssembly,
} from "@/assembly";
import { createAxisArrowsGroup } from "@/components/parts/axis-arrows";
import {
  parsePreviewCameraState,
  type PreviewCameraState,
  type PreviewCameraView,
  type PreviewProjectionMode,
} from "@/components/parts/part-preview-scene";
import { getHubMappings, type HardwareHighlight } from "@/hubs";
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
import { getSubmodelById } from "@/submodels";

import { SpacePanController } from "./space-pan-controller";

export type RobotCameraView = PreviewCameraView;
export type RobotProjectionMode = PreviewProjectionMode;
export type RobotCameraState = PreviewCameraState;

export const parseRobotCameraState = parsePreviewCameraState;

export interface RobotSceneOptions {
  assembly?: RobotAssembly;
  showAxes?: boolean;
  initialCameraState?: RobotCameraState;
  onCameraChange?: (state: RobotCameraState) => void;
}

const GHOST_DEPTH_RENDER_ORDER = 10;
const GHOST_SURFACE_RENDER_ORDER = 11;
const GHOST_FADE_OUT_SECONDS = 0.28;

const GHOST_FEASIBLE_COLOR = 0x38bdf8;
const GHOST_FEASIBLE_RIM_COLOR = 0xbae6fd;
const GHOST_LIMITED_COLOR = 0xf87171;
const GHOST_LIMITED_RIM_COLOR = 0xfecaca;

const HIGHLIGHT_EMISSIVE_COLOR = 0x38bdf8;
const HIGHLIGHT_PRIMARY_EMISSIVE_INTENSITY = 0.45;
const HIGHLIGHT_SECONDARY_EMISSIVE_INTENSITY = 0.2;
const HIGHLIGHT_DIMMED_OPACITY = 0.16;

interface SavedMaterialState {
  readonly transparent: boolean;
  readonly opacity: number;
  readonly depthWrite: boolean;
  readonly emissiveHex: number | null;
  readonly emissiveIntensity: number | null;
}

function collectObjectMaterials(
  roots: readonly THREE.Object3D[],
  target: Set<THREE.Material>
): void {
  for (const root of roots) {
    root.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh || obj instanceof THREE.Line)) return;
      if (Array.isArray(obj.material)) {
        for (const mat of obj.material) {
          target.add(mat);
        }
      } else {
        target.add(obj.material);
      }
    });
  }
}

const GHOST_VERTEX_SHADER = /* glsl */ `
varying vec3 vNormalView;
varying vec3 vViewDir;

void main() {
  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
  vNormalView = normalize(normalMatrix * normal);
  vViewDir = projectionMatrix[3][3] > 0.5
    ? vec3(0.0, 0.0, 1.0)
    : normalize(-mvPosition.xyz);
  gl_Position = projectionMatrix * mvPosition;
}
`;

const GHOST_FRAGMENT_SHADER = /* glsl */ `
uniform vec3 uColor;
uniform vec3 uRimColor;
uniform float uBaseOpacity;
uniform float uRimOpacity;
uniform float uFresnelPower;
uniform float uOpacityScale;

varying vec3 vNormalView;
varying vec3 vViewDir;

void main() {
  vec3 normal = normalize(vNormalView);
  vec3 viewDir = normalize(vViewDir);
  float ndotv = abs(dot(normal, viewDir));
  float fresnel = pow(1.0 - clamp(ndotv, 0.0, 1.0), uFresnelPower);
  float shade = 0.85 + 0.15 * (0.5 + 0.5 * normal.y);
  vec3 color = mix(uColor, uRimColor, fresnel) * shade;
  float alpha = mix(uBaseOpacity, uRimOpacity, fresnel) * uOpacityScale;
  gl_FragColor = vec4(color, alpha);
}
`;

interface GhostSilhouetteUniforms {
  [uniform: string]: THREE.IUniform<unknown>;
  uColor: THREE.IUniform<THREE.Color>;
  uRimColor: THREE.IUniform<THREE.Color>;
  uBaseOpacity: THREE.IUniform<number>;
  uRimOpacity: THREE.IUniform<number>;
  uFresnelPower: THREE.IUniform<number>;
  uOpacityScale: THREE.IUniform<number>;
}

function createGhostDepthMaterial(): THREE.MeshBasicMaterial {
  // Runs in the transparent queue after opaque geometry so the ghost never
  // occludes the real robot, while priming depth to eliminate internal overlap.
  return new THREE.MeshBasicMaterial({
    colorWrite: false,
    depthWrite: true,
    depthTest: true,
    transparent: true,
  });
}

function createGhostSilhouetteMaterial(): THREE.ShaderMaterial {
  const uniforms: GhostSilhouetteUniforms = {
    uColor: { value: new THREE.Color(GHOST_FEASIBLE_COLOR) },
    uRimColor: { value: new THREE.Color(GHOST_FEASIBLE_RIM_COLOR) },
    uBaseOpacity: { value: 0.15 },
    uRimOpacity: { value: 0.68 },
    uFresnelPower: { value: 2.0 },
    uOpacityScale: { value: 0 },
  };
  return new THREE.ShaderMaterial({
    uniforms,
    vertexShader: GHOST_VERTEX_SHADER,
    fragmentShader: GHOST_FRAGMENT_SHADER,
    transparent: true,
    depthWrite: false,
    depthTest: true,
    depthFunc: THREE.LessEqualDepth,
  });
}

function applyGhostMaterials(
  root: THREE.Object3D,
  depthMaterial: THREE.Material,
  surfaceMaterial: THREE.Material
): void {
  const meshes: THREE.Mesh[] = [];
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      meshes.push(obj);
    }
  });

  for (const mesh of meshes) {
    if (Array.isArray(mesh.material)) {
      mesh.material.forEach((m) => m.dispose());
    } else {
      mesh.material.dispose();
    }
    mesh.material = surfaceMaterial;
    mesh.renderOrder = GHOST_SURFACE_RENDER_ORDER;

    const depthMesh = new THREE.Mesh(mesh.geometry, depthMaterial);
    depthMesh.renderOrder = GHOST_DEPTH_RENDER_ORDER;
    mesh.add(depthMesh);
  }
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
  sliderGuideGroup?: THREE.Group;
  rearLinkGroup?: THREE.Group;
  frontLinkGroup?: THREE.Group;
  footGroup?: THREE.Group;
  /** World-space contact marker, target ghost, and optional schematic fallbacks. */
  linkageGroup: THREE.Group;
  centerPivot?: THREE.Mesh;
  rearLink?: THREE.Mesh;
  frontLink?: THREE.Mesh;
  coupler?: THREE.Mesh;
  slidingBeam?: THREE.Mesh;
  pinRear?: THREE.Mesh;
  pinFront?: THREE.Mesh;
  pinCouplerRear?: THREE.Mesh;
  pinCouplerFront?: THREE.Mesh;
  tire?: THREE.Mesh;
  contactRing: THREE.Mesh;
  targetGhost: THREE.Mesh;
  linkMaterial?: THREE.MeshStandardMaterial;
  couplerMaterial?: THREE.MeshStandardMaterial;
}

export class RobotScene {
  private static readonly PERSPECTIVE_FOV = 42;
  private static readonly ZOOM_FACTOR = 1.25;
  private readonly container: HTMLElement;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly perspectiveCamera: THREE.PerspectiveCamera;
  private readonly orthoCamera: THREE.OrthographicCamera;
  private activeCamera: THREE.PerspectiveCamera | THREE.OrthographicCamera;
  private projectionMode: RobotProjectionMode = "perspective";
  private currentView: RobotCameraView = "iso";
  private readonly controls: OrbitControls;
  private readonly spacePanController: SpacePanController;
  private readonly defaultTarget = new THREE.Vector3(0, 11, 0);
  private readonly defaultCameraPos = new THREE.Vector3(68, 42, -66);
  private readonly defaultDistance: number;
  private readonly orthoHalfHeight: number;
  private readonly minDistance = 16;
  private readonly maxDistance = 180;
  private readonly minZoom = 0.4;
  private readonly maxZoom = 4;
  private readonly assembly: RobotAssembly;
  private readonly centerPivotVerticalOffset: number;
  private readonly bodyGroup: THREE.Group;
  private readonly ghostBodyGroup: THREE.Group;
  private readonly ghostDepthMaterial: THREE.MeshBasicMaterial;
  private readonly ghostSurfaceMaterial: THREE.ShaderMaterial;
  private readonly axesGroup: THREE.Group;
  private readonly legVisuals: Record<LegId, LegVisuals>;
  private readonly ghostLegVisuals: Record<LegId, LegVisuals>;
  private readonly supportPolyLine: THREE.LineLoop;
  private readonly resizeObserver: ResizeObserver;
  private readonly onCameraChange?: (state: RobotCameraState) => void;
  private readonly originalMaterialStates = new Map<
    THREE.Material,
    SavedMaterialState
  >();
  private liveSolutionSampler: (() => RobotPoseSolution | null) | null = null;
  private ghostOpacity = 0;
  private ghostTargetOpacity = 0;
  private lastFrameTime = performance.now();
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
    this.centerPivotVerticalOffset = config.leg.centerPivotVerticalOffset;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x141518);

    const width = Math.max(container.clientWidth, 1);
    const height = Math.max(container.clientHeight, 1);

    this.defaultDistance = this.defaultCameraPos.distanceTo(this.defaultTarget);
    this.orthoHalfHeight =
      this.defaultDistance *
      Math.tan(THREE.MathUtils.degToRad(RobotScene.PERSPECTIVE_FOV / 2));

    this.perspectiveCamera = new THREE.PerspectiveCamera(
      RobotScene.PERSPECTIVE_FOV,
      width / height,
      0.5,
      500
    );
    this.orthoCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, -500, 500);
    this.activeCamera = this.perspectiveCamera;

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

    this.controls = new OrbitControls(
      this.activeCamera,
      this.renderer.domElement
    );
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.minDistance = this.minDistance;
    this.controls.maxDistance = this.maxDistance;
    this.controls.minZoom = this.minZoom;
    this.controls.maxZoom = this.maxZoom;
    this.onCameraChange = options.onCameraChange;
    this.controls.addEventListener("start", this.handleControlsStart);
    this.controls.addEventListener("end", this.handleControlsEnd);
    this.spacePanController = new SpacePanController(
      this.controls,
      this.renderer.domElement
    );

    this.syncViewportSize();
    if (options.initialCameraState) {
      this.applyCameraState(options.initialCameraState);
      this.cameraCustomized = true;
    } else {
      this.resetCamera();
    }

    this.addLights();
    this.addGround();

    // Body chassis built from real LEGO submodels defined in the assembly
    this.bodyGroup = new THREE.Group();
    this.bodyGroup.name = "robot-body";
    this.bodyGroup.add(buildChassisAssemblyGroup(this.assembly));
    this.scene.add(this.bodyGroup);

    // 3D X/Y/Z axis arrows with floating labels matching the part/submodel views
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
      const leg = this.createLegVisuals(id, config, this.bodyGroup);
      this.legVisuals[id] = leg;
      this.scene.add(leg.linkageGroup);
    }

    // Depth-prepass silhouette ghost rig (shown when staged or target pose differs from telemetry)
    this.ghostDepthMaterial = createGhostDepthMaterial();
    this.ghostSurfaceMaterial = createGhostSilhouetteMaterial();
    this.ghostBodyGroup = new THREE.Group();
    this.ghostBodyGroup.name = "robot-ghost-body";
    this.ghostBodyGroup.add(buildChassisAssemblyGroup(this.assembly));
    this.ghostBodyGroup.visible = false;
    this.scene.add(this.ghostBodyGroup);

    this.ghostLegVisuals = {} as Record<LegId, LegVisuals>;
    for (const id of LEG_IDS) {
      const ghostLeg = this.createLegVisuals(id, config, this.ghostBodyGroup);
      ghostLeg.linkageGroup.visible = false;
      this.ghostLegVisuals[id] = ghostLeg;
    }
    applyGhostMaterials(
      this.ghostBodyGroup,
      this.ghostDepthMaterial,
      this.ghostSurfaceMaterial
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

    // 1-stud minor grid + 5-stud major grid
    const fineGrid = new THREE.GridHelper(100, 100, 0x2a2e38, 0x22252e);
    fineGrid.position.y = 0.0;
    this.scene.add(fineGrid);

    const majorGrid = new THREE.GridHelper(100, 20, 0x3d4352, 0x323745);
    majorGrid.position.y = 0.01;
    this.scene.add(majorGrid);
  }

  private createLegVisuals(
    id: LegId,
    config: RobotConfig,
    parentBodyGroup: THREE.Group
  ): LegVisuals {
    const mount = config.mounts[id];
    const legSpec = this.assembly.leg;

    // 1. Hip mount frame anchored in body space
    const mountGroup = new THREE.Group();
    mountGroup.name = `leg-mount-${id}`;
    toThreeVec3(mount.position, mountGroup.position);
    toThreeQuaternion(mount.orientation, mountGroup.quaternion);
    parentBodyGroup.add(mountGroup);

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

    // 2b. Optional articulated LEGO submodels mounted in hipRollGroup
    let sliderGuideGroup: THREE.Group | undefined;
    if (legSpec.sliderGuideSubmodelId) {
      sliderGuideGroup = new THREE.Group();
      sliderGuideGroup.name = `slider-guide-pivot-${id}`;
      const guideMesh = buildAssemblySubmodelInstance(
        legSpec.sliderGuideSubmodelId,
        `slider-guide-${id}`
      );
      if (legSpec.sliderGuideRotationDeg) {
        guideMesh.rotation.set(
          legSpec.sliderGuideRotationDeg[0] * DEG_TO_RAD,
          legSpec.sliderGuideRotationDeg[1] * DEG_TO_RAD,
          legSpec.sliderGuideRotationDeg[2] * DEG_TO_RAD
        );
      }
      if (legSpec.sliderGuidePivotAnchor) {
        const guideDef = getSubmodelById(legSpec.sliderGuideSubmodelId);
        if (guideDef) {
          const anchor = getSubmodelAnchor(
            guideDef,
            legSpec.sliderGuidePivotAnchor
          );
          const anchorOffset = new THREE.Vector3(
            anchor.position[0],
            anchor.position[1],
            anchor.position[2]
          ).applyEuler(guideMesh.rotation);
          guideMesh.position.copy(anchorOffset.negate());
        }
      }
      sliderGuideGroup.add(guideMesh);
      hipRollGroup.add(sliderGuideGroup);
    }

    let rearLinkGroup: THREE.Group | undefined;
    if (legSpec.rearLinkSubmodelId) {
      rearLinkGroup = buildAssemblySubmodelInstance(
        legSpec.rearLinkSubmodelId,
        `rear-link-${id}`
      );
      hipRollGroup.add(rearLinkGroup);
    }

    let frontLinkGroup: THREE.Group | undefined;
    if (legSpec.frontLinkSubmodelId) {
      frontLinkGroup = buildAssemblySubmodelInstance(
        legSpec.frontLinkSubmodelId,
        `front-link-${id}`
      );
      hipRollGroup.add(frontLinkGroup);
    }

    let footGroup: THREE.Group | undefined;
    if (legSpec.footSubmodelId) {
      footGroup = new THREE.Group();
      footGroup.name = `foot-pivot-${id}`;
      const footMesh = buildAssemblySubmodelInstance(
        legSpec.footSubmodelId,
        `foot-${id}`
      );
      if (legSpec.footRotationDeg) {
        footMesh.rotation.set(
          legSpec.footRotationDeg[0] * DEG_TO_RAD,
          legSpec.footRotationDeg[1] * DEG_TO_RAD,
          legSpec.footRotationDeg[2] * DEG_TO_RAD
        );
      }
      if (legSpec.footCouplerAnchor) {
        const footDef = getSubmodelById(legSpec.footSubmodelId);
        if (footDef) {
          const anchor = getSubmodelAnchor(footDef, legSpec.footCouplerAnchor);
          const anchorOffset = new THREE.Vector3(
            anchor.position[0],
            anchor.position[1],
            anchor.position[2]
          ).applyEuler(footMesh.rotation);
          footMesh.position.copy(anchorOffset.negate());
        }
      }
      footGroup.add(footMesh);
      hipRollGroup.add(footGroup);
    }

    // 3. World-space markers and fallback schematic meshes (only when submodels are omitted)
    const linkageGroup = new THREE.Group();
    linkageGroup.name = `leg-linkage-${id}`;
    const { leg } = config;

    let centerPivot: THREE.Mesh | undefined;
    if (!sliderGuideGroup) {
      centerPivot = new THREE.Mesh(
        new THREE.CylinderGeometry(0.65, 0.65, 1.3, 14),
        new THREE.MeshStandardMaterial({
          color: 0x4b5563,
          roughness: 0.45,
          metalness: 0.5,
        })
      );
      linkageGroup.add(centerPivot);
    }

    let rearLink: THREE.Mesh | undefined;
    let frontLink: THREE.Mesh | undefined;
    let linkMaterial: THREE.MeshStandardMaterial | undefined;
    if (!rearLinkGroup || !frontLinkGroup) {
      linkMaterial = new THREE.MeshStandardMaterial({
        color: 0xe5e7eb,
        roughness: 0.4,
        metalness: 0.25,
      });
      const linkGeom = new THREE.BoxGeometry(0.65, 1, 0.55);
      if (!rearLinkGroup) {
        rearLink = new THREE.Mesh(linkGeom, linkMaterial);
        linkageGroup.add(rearLink);
      }
      if (!frontLinkGroup) {
        frontLink = new THREE.Mesh(linkGeom, linkMaterial);
        linkageGroup.add(frontLink);
      }
    }

    let coupler: THREE.Mesh | undefined;
    let slidingBeam: THREE.Mesh | undefined;
    let tire: THREE.Mesh | undefined;
    let couplerMaterial: THREE.MeshStandardMaterial | undefined;
    if (!footGroup) {
      couplerMaterial = new THREE.MeshStandardMaterial({
        color: 0xd1d5db,
        roughness: 0.4,
        metalness: 0.3,
      });
      coupler = new THREE.Mesh(
        new THREE.BoxGeometry(0.75, 1, 0.85),
        couplerMaterial
      );
      slidingBeam = new THREE.Mesh(
        new THREE.CylinderGeometry(0.28, 0.28, 1, 10),
        new THREE.MeshStandardMaterial({
          color: 0x64748b,
          roughness: 0.35,
          metalness: 0.6,
        })
      );
      tire = new THREE.Mesh(
        new THREE.CylinderGeometry(
          leg.tireRadius,
          leg.tireRadius,
          leg.tireWidth,
          24
        ),
        new THREE.MeshStandardMaterial({
          color: 0x1f232a,
          roughness: 0.85,
          metalness: 0.05,
        })
      );
      linkageGroup.add(coupler, slidingBeam, tire);
    }

    let pinRear: THREE.Mesh | undefined;
    let pinFront: THREE.Mesh | undefined;
    let pinCouplerRear: THREE.Mesh | undefined;
    let pinCouplerFront: THREE.Mesh | undefined;
    if (!rearLinkGroup || !frontLinkGroup || !footGroup) {
      const pinMat = new THREE.MeshStandardMaterial({
        color: 0x111827,
        roughness: 0.6,
        metalness: 0.2,
      });
      const pinGeom = new THREE.SphereGeometry(0.42, 12, 12);
      pinRear = new THREE.Mesh(pinGeom, pinMat);
      pinFront = new THREE.Mesh(pinGeom, pinMat);
      pinCouplerRear = new THREE.Mesh(pinGeom, pinMat);
      pinCouplerFront = new THREE.Mesh(pinGeom, pinMat);
      linkageGroup.add(pinRear, pinFront, pinCouplerRear, pinCouplerFront);
    }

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
      sliderGuideGroup,
      rearLinkGroup,
      frontLinkGroup,
      footGroup,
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

  public setLiveSolutionSampler(
    sampler: (() => RobotPoseSolution | null) | null
  ) {
    this.liveSolutionSampler = sampler;
  }

  public setHardwareHighlight(highlight: HardwareHighlight | null) {
    const primaryRoots: THREE.Object3D[] = [];
    const secondaryRoots: THREE.Object3D[] = [];

    if (highlight) {
      const hubObject = resolveChassisPartObject(
        this.bodyGroup,
        getHubChassisPartTarget(highlight.hubId)
      );
      if (highlight.kind === "hub") {
        if (hubObject) primaryRoots.push(hubObject);
        for (const mapping of getHubMappings(highlight.hubId)) {
          const motorObject = resolveChassisPartObject(
            this.bodyGroup,
            getActuatorChassisPartTarget(mapping.legId, mapping.role)
          );
          if (motorObject) secondaryRoots.push(motorObject);
        }
      } else {
        const motorObject = resolveChassisPartObject(
          this.bodyGroup,
          getActuatorChassisPartTarget(highlight.legId, highlight.role)
        );
        if (motorObject) primaryRoots.push(motorObject);
        if (hubObject) secondaryRoots.push(hubObject);
      }
    }

    const primaryMaterials = new Set<THREE.Material>();
    const secondaryMaterials = new Set<THREE.Material>();
    collectObjectMaterials(primaryRoots, primaryMaterials);
    collectObjectMaterials(secondaryRoots, secondaryMaterials);

    this.bodyGroup.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh || obj instanceof THREE.Line)) return;
      const materials = Array.isArray(obj.material)
        ? obj.material
        : [obj.material];
      for (const mat of materials) {
        const saved = this.getOrSaveMaterialState(mat);
        if (!highlight) {
          this.restoreMaterialState(mat, saved);
        } else if (primaryMaterials.has(mat)) {
          this.restoreMaterialState(mat, saved);
          if (mat instanceof THREE.MeshStandardMaterial) {
            mat.emissive.setHex(HIGHLIGHT_EMISSIVE_COLOR);
            mat.emissiveIntensity = HIGHLIGHT_PRIMARY_EMISSIVE_INTENSITY;
          }
        } else if (secondaryMaterials.has(mat)) {
          this.restoreMaterialState(mat, saved);
          if (mat instanceof THREE.MeshStandardMaterial) {
            mat.emissive.setHex(HIGHLIGHT_EMISSIVE_COLOR);
            mat.emissiveIntensity = HIGHLIGHT_SECONDARY_EMISSIVE_INTENSITY;
          }
        } else {
          this.restoreMaterialState(mat, saved);
          mat.transparent = true;
          mat.opacity = Math.min(saved.opacity, HIGHLIGHT_DIMMED_OPACITY);
          mat.depthWrite = false;
        }
        mat.needsUpdate = true;
      }
    });
  }

  private getOrSaveMaterialState(mat: THREE.Material): SavedMaterialState {
    const existing = this.originalMaterialStates.get(mat);
    if (existing) return existing;

    const isStandard = mat instanceof THREE.MeshStandardMaterial;
    const saved: SavedMaterialState = {
      transparent: mat.transparent,
      opacity: mat.opacity,
      depthWrite: mat.depthWrite,
      emissiveHex: isStandard ? mat.emissive.getHex() : null,
      emissiveIntensity: isStandard ? mat.emissiveIntensity : null,
    };
    this.originalMaterialStates.set(mat, saved);
    return saved;
  }

  private restoreMaterialState(
    mat: THREE.Material,
    saved: SavedMaterialState
  ): void {
    mat.transparent = saved.transparent;
    mat.opacity = saved.opacity;
    mat.depthWrite = saved.depthWrite;
    if (
      mat instanceof THREE.MeshStandardMaterial &&
      saved.emissiveHex !== null &&
      saved.emissiveIntensity !== null
    ) {
      mat.emissive.setHex(saved.emissiveHex);
      mat.emissiveIntensity = saved.emissiveIntensity;
    }
  }

  public update(solution: RobotPoseSolution) {
    // 1. Update body chassis transform
    toThreeVec3(solution.bodyPose.position, this.bodyGroup.position);
    toThreeQuaternion(solution.bodyPose.orientation, this.bodyGroup.quaternion);

    // 2. Update each leg's articulated submodels and parallel linkage
    for (const id of LEG_IDS) {
      this.updateLeg(this.legVisuals[id], solution.legs[id]);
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

  public updateGhost(solution: RobotPoseSolution | null) {
    if (!solution) {
      this.ghostTargetOpacity = 0;
      if (this.ghostOpacity <= 0) {
        this.ghostBodyGroup.visible = false;
      }
      return;
    }

    this.ghostTargetOpacity = 1;
    this.ghostOpacity = 1;
    this.ghostBodyGroup.visible = true;
    const uniforms = this.ghostSurfaceMaterial
      .uniforms as GhostSilhouetteUniforms;
    uniforms.uOpacityScale.value = 1;
    uniforms.uColor.value.setHex(
      solution.feasible ? GHOST_FEASIBLE_COLOR : GHOST_LIMITED_COLOR
    );
    uniforms.uRimColor.value.setHex(
      solution.feasible ? GHOST_FEASIBLE_RIM_COLOR : GHOST_LIMITED_RIM_COLOR
    );

    toThreeVec3(solution.bodyPose.position, this.ghostBodyGroup.position);
    toThreeQuaternion(
      solution.bodyPose.orientation,
      this.ghostBodyGroup.quaternion
    );

    for (const id of LEG_IDS) {
      this.updateLeg(this.ghostLegVisuals[id], solution.legs[id]);
    }
  }

  private updateLeg(visuals: LegVisuals, leg: SolvedLegState) {
    const legSpec = this.assembly.leg;
    const p = leg.pointsWorld;

    // 1. Drive hip roll and worm-slider submodels (seated on the worm screw at y = 0)
    visuals.hipRollGroup.rotation.x = leg.joints.hipRollDeg * DEG_TO_RAD;
    visuals.rearSliderGroup.position.set(
      leg.joints.rearSlider,
      0,
      -legSpec.railLateralOffset
    );
    visuals.frontSliderGroup.position.set(
      leg.joints.frontSlider,
      0,
      -legSpec.railLateralOffset
    );

    // 2. Drive articulated leg submodels in hipRollGroup's planar (u, v) frame
    const phi = p.beamTiltDeg * DEG_TO_RAD;
    const sinP = Math.sin(phi);
    const cosP = Math.cos(phi);
    const vRail = legSpec.railVerticalOffset;
    const vPivot = this.centerPivotVerticalOffset;
    const zPlane = -legSpec.railLateralOffset;
    const rCoupler = Math.hypot(
      p.couplerCenter.x - p.centerPivot.x,
      p.couplerCenter.y - p.centerPivot.y,
      p.couplerCenter.z - p.centerPivot.z
    );
    const cu = rCoupler * sinP;
    const cv = vPivot - rCoupler * cosP;
    const halfCoupler = legSpec.couplerWidth / 2;
    const au = cu - halfCoupler * cosP;
    const av = cv - halfCoupler * sinP;
    const bu = cu + halfCoupler * cosP;
    const bv = cv + halfCoupler * sinP;

    if (visuals.sliderGuideGroup) {
      visuals.sliderGuideGroup.position.set(0, vPivot, zPlane);
      visuals.sliderGuideGroup.rotation.z = phi;
    }

    if (visuals.rearLinkGroup) {
      visuals.rearLinkGroup.position.set(
        (au + leg.joints.rearSlider) / 2,
        (av + vRail) / 2,
        zPlane
      );
      visuals.rearLinkGroup.rotation.z = Math.atan2(
        vRail - av,
        leg.joints.rearSlider - au
      );
    }

    if (visuals.frontLinkGroup) {
      visuals.frontLinkGroup.position.set(
        (bu + leg.joints.frontSlider) / 2,
        (bv + vRail) / 2,
        zPlane
      );
      visuals.frontLinkGroup.rotation.z = Math.atan2(
        vRail - bv,
        leg.joints.frontSlider - bu
      );
    }

    if (visuals.footGroup) {
      visuals.footGroup.position.set(cu, cv, zPlane);
      visuals.footGroup.rotation.z = phi;
    }

    // 3. Update any fallback schematic meshes when submodels are omitted
    if (
      visuals.centerPivot ||
      visuals.rearLink ||
      visuals.frontLink ||
      visuals.coupler ||
      visuals.slidingBeam ||
      visuals.tire ||
      visuals.pinRear
    ) {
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
      const beamDir = new THREE.Vector3()
        .subVectors(tirePos, pivot)
        .normalize();
      const lateralAxis = new THREE.Vector3()
        .crossVectors(railDir, beamDir)
        .normalize();
      const lateralQuat =
        lateralAxis.lengthSq() > 1e-6
          ? new THREE.Quaternion().setFromUnitVectors(UP_Y, lateralAxis)
          : new THREE.Quaternion();

      if (visuals.centerPivot) {
        visuals.centerPivot.position.copy(pivot);
        visuals.centerPivot.quaternion.copy(lateralQuat);
      }
      if (visuals.rearLink) placeSegment(visuals.rearLink, rearS, cRear);
      if (visuals.frontLink) placeSegment(visuals.frontLink, frontS, cFront);
      if (visuals.coupler) placeSegment(visuals.coupler, cRear, cFront);
      if (visuals.slidingBeam)
        placeSegment(visuals.slidingBeam, beamTop, tirePos);
      if (visuals.pinRear) visuals.pinRear.position.copy(rearS);
      if (visuals.pinFront) visuals.pinFront.position.copy(frontS);
      if (visuals.pinCouplerRear) visuals.pinCouplerRear.position.copy(cRear);
      if (visuals.pinCouplerFront)
        visuals.pinCouplerFront.position.copy(cFront);
      if (visuals.tire) {
        visuals.tire.position.copy(tirePos);
        visuals.tire.quaternion.copy(lateralQuat);
      }
    }

    const contact = toThreeVec3(p.contactPoint);
    visuals.contactRing.position.set(contact.x, 0.04, contact.z);

    if (!leg.reachable) {
      visuals.linkMaterial?.color.setHex(0xf87171);
      visuals.couplerMaterial?.color.setHex(0xef4444);
      visuals.targetGhost.visible = true;
      toThreeVec3(leg.targetFootWorld, visuals.targetGhost.position);
    } else {
      visuals.linkMaterial?.color.setHex(0xe5e7eb);
      visuals.couplerMaterial?.color.setHex(0xd1d5db);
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

  public setAxesVisible(visible: boolean) {
    this.axesGroup.visible = visible;
  }

  public hasCustomCameraState(): boolean {
    return this.cameraCustomized;
  }

  public getCameraState(): RobotCameraState {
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

  public applyCameraState(state: RobotCameraState) {
    this.projectionMode = state.projectionMode;
    this.currentView = state.view;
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
    this.controls.update();
  }

  public setProjectionMode(mode: RobotProjectionMode) {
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
    this.cameraCustomized = true;
    this.onCameraChange?.(this.getCameraState());
  }

  public resetCamera() {
    this.projectionMode = "perspective";
    this.currentView = "iso";
    this.activeCamera = this.perspectiveCamera;
    this.controls.object = this.perspectiveCamera;
    this.orthoCamera.zoom = 1;
    this.orthoCamera.updateProjectionMatrix();
    this.perspectiveCamera.position.copy(this.defaultCameraPos);
    this.controls.target.copy(this.defaultTarget);
    this.controls.update();
    this.cameraCustomized = false;
  }

  public setCameraView(view: RobotCameraView) {
    if (view === "iso") {
      this.resetCamera();
      return;
    }

    this.projectionMode = "orthographic";
    this.currentView = view;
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
    this.controls.update();
    this.cameraCustomized = true;
    this.onCameraChange?.(this.getCameraState());
  }

  public zoomIn() {
    this.zoomBy(1 / RobotScene.ZOOM_FACTOR);
  }

  public zoomOut() {
    this.zoomBy(RobotScene.ZOOM_FACTOR);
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
      this.cameraCustomized = true;
      this.onCameraChange?.(this.getCameraState());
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
    this.cameraCustomized = true;
    this.onCameraChange?.(this.getCameraState());
  }

  private syncViewportSize() {
    const width = Math.max(this.container.clientWidth, 1);
    const height = Math.max(this.container.clientHeight, 1);
    const aspect = width / height;

    this.perspectiveCamera.aspect = aspect;
    this.perspectiveCamera.updateProjectionMatrix();

    const halfWidth = this.orthoHalfHeight * aspect;
    this.orthoCamera.left = -halfWidth;
    this.orthoCamera.right = halfWidth;
    this.orthoCamera.top = this.orthoHalfHeight;
    this.orthoCamera.bottom = -this.orthoHalfHeight;
    this.orthoCamera.updateProjectionMatrix();

    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(width, height, false);
  }

  private handleResize() {
    if (this.disposed) return;
    this.syncViewportSize();
  }

  private stepGhostFade(dtSeconds: number) {
    if (this.ghostTargetOpacity !== 0 || this.ghostOpacity <= 0) return;
    this.ghostOpacity = Math.max(
      0,
      this.ghostOpacity - dtSeconds / GHOST_FADE_OUT_SECONDS
    );
    const uniforms = this.ghostSurfaceMaterial
      .uniforms as GhostSilhouetteUniforms;
    uniforms.uOpacityScale.value = this.ghostOpacity;
    if (this.ghostOpacity === 0) {
      this.ghostBodyGroup.visible = false;
    }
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
    this.stepGhostFade(dtSeconds);
    this.controls.update();
    this.renderer.render(this.scene, this.activeCamera);
  };

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.animationFrameId);
    this.resizeObserver.disconnect();
    this.controls.removeEventListener("start", this.handleControlsStart);
    this.controls.removeEventListener("end", this.handleControlsEnd);
    this.spacePanController.dispose();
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

    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
