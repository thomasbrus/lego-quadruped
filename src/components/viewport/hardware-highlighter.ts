import * as THREE from "three";

import {
  getActuatorChassisPartTarget,
  getHubChassisPartTarget,
  resolveChassisPartObject,
} from "@/assembly";
import {
  getHubMappings,
  isSameHardwareHighlight,
  type HardwareHighlight,
} from "@/hubs";
import {
  HUB_INDICATOR_USER_DATA_KEY,
  MOTOR_CABLE_EXIT_NAME,
  disposeObject3D,
  getHubPortObjectName,
} from "@/parts";

const HIGHLIGHT_EMISSIVE_COLOR = 0x38bdf8;
const HIGHLIGHT_PRIMARY_EMISSIVE_INTENSITY = 0.45;
const HIGHLIGHT_SECONDARY_EMISSIVE_INTENSITY = 0.2;
const HIGHLIGHT_DIMMED_OPACITY = 0.16;

const WIRE_GROUP_NAME = "hardware-highlight-wires";
const WIRE_SINGLE_RADIUS = 0.16;
const WIRE_HUB_RADIUS = 0.1;
const WIRE_ENDPOINT_RADIUS = 0.26;
const WIRE_SEGMENTS = 24;

interface SavedMaterialState {
  readonly transparent: boolean;
  readonly opacity: number;
  readonly depthWrite: boolean;
  readonly emissiveHex: number | null;
  readonly emissiveIntensity: number | null;
}

interface WireConnection {
  readonly portObject: THREE.Object3D;
  readonly motorObject: THREE.Object3D;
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

function buildWireGroup(
  bodyGroup: THREE.Object3D,
  connections: readonly WireConnection[],
  isSinglePort: boolean
): THREE.Group | null {
  if (connections.length === 0) return null;

  bodyGroup.updateMatrixWorld(true);
  const invBodyMatrix = bodyGroup.matrixWorld.clone().invert();
  const group = new THREE.Group();
  group.name = WIRE_GROUP_NAME;

  const wireRadius = isSinglePort ? WIRE_SINGLE_RADIUS : WIRE_HUB_RADIUS;
  const wireMat = new THREE.MeshStandardMaterial({
    color: HIGHLIGHT_EMISSIVE_COLOR,
    emissive: HIGHLIGHT_EMISSIVE_COLOR,
    emissiveIntensity: isSinglePort ? 0.65 : 0.45,
    roughness: 0.35,
    metalness: 0.1,
    transparent: !isSinglePort,
    opacity: isSinglePort ? 1 : 0.78,
  });

  const endpointRadius = isSinglePort
    ? WIRE_ENDPOINT_RADIUS
    : WIRE_ENDPOINT_RADIUS * 0.75;
  const endpointGeom = new THREE.SphereGeometry(endpointRadius, 12, 12);

  for (const { portObject, motorObject } of connections) {
    const start = new THREE.Vector3()
      .setFromMatrixPosition(portObject.matrixWorld)
      .applyMatrix4(invBodyMatrix);

    const cableExit =
      motorObject.getObjectByName(MOTOR_CABLE_EXIT_NAME) ?? motorObject;
    const end = new THREE.Vector3()
      .setFromMatrixPosition(cableExit.matrixWorld)
      .applyMatrix4(invBodyMatrix);

    const portSide =
      typeof portObject.userData.portSide === "number"
        ? portObject.userData.portSide
        : 1;
    const portNormal = new THREE.Vector3(0, 0, portSide)
      .applyMatrix4(portObject.matrixWorld)
      .applyMatrix4(invBodyMatrix)
      .sub(start)
      .normalize();

    const motorNormal = new THREE.Vector3(-1, 0, 0)
      .applyMatrix4(cableExit.matrixWorld)
      .applyMatrix4(invBodyMatrix)
      .sub(end)
      .normalize();

    const span = start.distanceTo(end);
    const lead = Math.min(Math.max(span * 0.32, 1.4), 3.6);
    const crossesHub = end.clone().sub(start).dot(portNormal) < 0;

    let curve: THREE.Curve<THREE.Vector3>;
    if (crossesHub) {
      const exitPoint = start
        .clone()
        .addScaledVector(portNormal, 1.5)
        .add(new THREE.Vector3(0, 0.35, 0));
      const liftPoint = start
        .clone()
        .addScaledVector(portNormal, 1.1)
        .add(new THREE.Vector3(0, 2.5, 0));
      const motorOut = end.clone().addScaledVector(motorNormal, lead * 0.7);
      const bridgePoint = liftPoint
        .clone()
        .lerp(motorOut, 0.5)
        .setY(Math.max(start.y, end.y) + 2.8);
      curve = new THREE.CatmullRomCurve3(
        [start, exitPoint, liftPoint, bridgePoint, motorOut, end],
        false,
        "centripetal"
      );
    } else {
      const c1 = start.clone().addScaledVector(portNormal, lead);
      const c2 = end.clone().addScaledVector(motorNormal, lead);
      curve = new THREE.CubicBezierCurve3(start, c1, c2, end);
    }

    const tubeGeom = new THREE.TubeGeometry(
      curve,
      WIRE_SEGMENTS,
      wireRadius,
      8,
      false
    );
    const wireMesh = new THREE.Mesh(tubeGeom, wireMat);
    wireMesh.name = `wire-${portObject.name}`;
    group.add(wireMesh);

    const startCap = new THREE.Mesh(endpointGeom, wireMat);
    startCap.position.copy(start);
    group.add(startCap);

    const endCap = new THREE.Mesh(endpointGeom, wireMat);
    endCap.position.copy(end);
    group.add(endCap);
  }

  return group;
}

export class HardwareHighlighter {
  private readonly originalMaterialStates = new Map<
    THREE.Material,
    SavedMaterialState
  >();
  private currentHighlight: HardwareHighlight | null = null;
  private wireGroup: THREE.Group | null = null;

  public apply(
    bodyGroup: THREE.Object3D,
    highlight: HardwareHighlight | null
  ): void {
    if (
      this.currentHighlight === highlight ||
      (highlight !== null &&
        isSameHardwareHighlight(this.currentHighlight, highlight))
    ) {
      return;
    }
    this.currentHighlight = highlight;
    this.clearWires();

    const primaryRoots: THREE.Object3D[] = [];
    const secondaryRoots: THREE.Object3D[] = [];
    const wireConnections: WireConnection[] = [];

    if (highlight) {
      const hubObject = resolveChassisPartObject(
        bodyGroup,
        getHubChassisPartTarget(highlight.hubId)
      );
      if (highlight.kind === "hub") {
        if (hubObject) primaryRoots.push(hubObject);
        for (const mapping of getHubMappings(highlight.hubId)) {
          const motorObject = resolveChassisPartObject(
            bodyGroup,
            getActuatorChassisPartTarget(mapping.legId, mapping.role)
          );
          if (motorObject) {
            secondaryRoots.push(motorObject);
            const portObject = hubObject?.getObjectByName(
              getHubPortObjectName(mapping.port)
            );
            if (portObject) {
              wireConnections.push({ portObject, motorObject });
            }
          }
        }
      } else {
        const motorObject = resolveChassisPartObject(
          bodyGroup,
          getActuatorChassisPartTarget(highlight.legId, highlight.role)
        );
        const portObject = hubObject?.getObjectByName(
          getHubPortObjectName(highlight.port)
        );
        if (motorObject) primaryRoots.push(motorObject);
        if (portObject) primaryRoots.push(portObject);
        if (hubObject) secondaryRoots.push(hubObject);
        if (portObject && motorObject) {
          wireConnections.push({ portObject, motorObject });
        }
      }
    }

    const primaryMaterials = new Set<THREE.Material>();
    const secondaryMaterials = new Set<THREE.Material>();
    collectObjectMaterials(primaryRoots, primaryMaterials);
    collectObjectMaterials(secondaryRoots, secondaryMaterials);

    const visitedMaterials = new Set<THREE.Material>();
    bodyGroup.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh || obj instanceof THREE.Line)) return;
      const isHubIndicator = obj.userData[HUB_INDICATOR_USER_DATA_KEY] === true;
      const materials = Array.isArray(obj.material)
        ? obj.material
        : [obj.material];
      for (const mat of materials) {
        if (visitedMaterials.has(mat)) continue;
        visitedMaterials.add(mat);

        const saved = this.getOrSaveMaterialState(mat, isHubIndicator);
        const prevTransparent = mat.transparent;
        if (!highlight) {
          this.restoreMaterialState(mat, saved);
        } else if (primaryMaterials.has(mat)) {
          this.restoreMaterialState(mat, saved);
          if (!isHubIndicator && mat instanceof THREE.MeshStandardMaterial) {
            mat.emissive.setHex(HIGHLIGHT_EMISSIVE_COLOR);
            mat.emissiveIntensity = HIGHLIGHT_PRIMARY_EMISSIVE_INTENSITY;
          }
        } else if (secondaryMaterials.has(mat)) {
          this.restoreMaterialState(mat, saved);
          if (!isHubIndicator && mat instanceof THREE.MeshStandardMaterial) {
            mat.emissive.setHex(HIGHLIGHT_EMISSIVE_COLOR);
            mat.emissiveIntensity = HIGHLIGHT_SECONDARY_EMISSIVE_INTENSITY;
          }
        } else {
          this.restoreMaterialState(mat, saved);
          mat.transparent = true;
          mat.opacity = Math.min(saved.opacity, HIGHLIGHT_DIMMED_OPACITY);
          mat.depthWrite = false;
        }
        if (mat.transparent !== prevTransparent) {
          mat.needsUpdate = true;
        }
      }
    });

    if (highlight && wireConnections.length > 0) {
      const wires = buildWireGroup(
        bodyGroup,
        wireConnections,
        highlight.kind === "port"
      );
      if (wires) {
        bodyGroup.add(wires);
        this.wireGroup = wires;
      }
    }
  }

  private clearWires(): void {
    if (!this.wireGroup) return;
    this.wireGroup.removeFromParent();
    disposeObject3D(this.wireGroup);
    this.wireGroup = null;
  }

  private getOrSaveMaterialState(
    mat: THREE.Material,
    skipEmissive = false
  ): SavedMaterialState {
    const existing = this.originalMaterialStates.get(mat);
    if (existing) return existing;

    const isStandard =
      !skipEmissive && mat instanceof THREE.MeshStandardMaterial;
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
}
