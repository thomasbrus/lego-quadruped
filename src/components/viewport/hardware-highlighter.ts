import * as THREE from "three";

import {
  getActuatorChassisPartTarget,
  getHubChassisPartTarget,
  resolveChassisPartObject,
} from "@/assembly";
import {
  HUB_IDS,
  isSameHardwareHighlight,
  type ActuatorRole,
  type HardwareHighlight,
} from "@/hubs";
import {
  HUB_INDICATOR_USER_DATA_KEY,
  MOTOR_CABLE_EXIT_NAME,
  disposeObject3D,
  getHubPortObjectName,
} from "@/parts";
import { LEG_IDS } from "@/robot";

const HIGHLIGHT_EMISSIVE_COLOR = 0x3b82f6;
const HIGHLIGHT_HUB_EMISSIVE_INTENSITY = 0.25;
const HIGHLIGHT_PORT_EMISSIVE_INTENSITY = 0.35;

const WIRE_GROUP_NAME = "hardware-highlight-wires";
const WIRE_RADIUS = 0.14;
const WIRE_ENDPOINT_RADIUS = 0.24;
const WIRE_SEGMENTS = 24;

interface SavedEmissiveState {
  readonly emissiveHex: number;
  readonly emissiveIntensity: number;
}

interface WireConnection {
  readonly portObject: THREE.Object3D;
  readonly motorObject: THREE.Object3D;
}

function collectStandardMaterials(
  roots: readonly THREE.Object3D[],
  target: Set<THREE.MeshStandardMaterial>
): void {
  for (const root of roots) {
    root.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      if (obj.userData[HUB_INDICATOR_USER_DATA_KEY] === true) return;
      const materials = Array.isArray(obj.material)
        ? obj.material
        : [obj.material];
      for (const mat of materials) {
        if (mat instanceof THREE.MeshStandardMaterial) {
          target.add(mat);
        }
      }
    });
  }
}

function buildWireGroup(
  bodyGroup: THREE.Object3D,
  connection: WireConnection
): THREE.Group {
  bodyGroup.updateMatrixWorld(true);
  const invBodyMatrix = bodyGroup.matrixWorld.clone().invert();
  const group = new THREE.Group();
  group.name = WIRE_GROUP_NAME;

  const wireMat = new THREE.MeshStandardMaterial({
    color: HIGHLIGHT_EMISSIVE_COLOR,
    emissive: HIGHLIGHT_EMISSIVE_COLOR,
    emissiveIntensity: 0.6,
    roughness: 0.35,
    metalness: 0.1,
  });

  const endpointGeom = new THREE.SphereGeometry(WIRE_ENDPOINT_RADIUS, 12, 12);
  const { portObject, motorObject } = connection;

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
    WIRE_RADIUS,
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

  return group;
}

export class HardwareHighlighter {
  private readonly tintedMaterials = new Map<
    THREE.MeshStandardMaterial,
    SavedEmissiveState
  >();
  private currentHighlight: HardwareHighlight | null = null;
  private selectedObjects: THREE.Object3D[] = [];
  private wireGroup: THREE.Group | null = null;

  public getSelectedObjects(): THREE.Object3D[] {
    return this.selectedObjects;
  }

  public apply(
    bodyGroup: THREE.Object3D,
    highlight: HardwareHighlight | null
  ): THREE.Object3D[] {
    if (
      this.currentHighlight === highlight ||
      (highlight !== null &&
        isSameHardwareHighlight(this.currentHighlight, highlight))
    ) {
      return this.selectedObjects;
    }
    this.currentHighlight = highlight;
    this.clearWires();
    this.restoreTintedMaterials();

    const outlineTargets: THREE.Object3D[] = [];
    let wireConnection: WireConnection | null = null;

    if (highlight) {
      if (highlight.kind === "hubs") {
        for (const hubId of HUB_IDS) {
          const hubObject = resolveChassisPartObject(
            bodyGroup,
            getHubChassisPartTarget(hubId)
          );
          if (hubObject) outlineTargets.push(hubObject);
        }
      } else if (highlight.kind === "motors") {
        const roles: readonly ActuatorRole[] =
          highlight.group === "hips" ? ["hip"] : ["rearSlider", "frontSlider"];
        for (const legId of LEG_IDS) {
          for (const role of roles) {
            const motorObject = resolveChassisPartObject(
              bodyGroup,
              getActuatorChassisPartTarget(legId, role)
            );
            if (motorObject) outlineTargets.push(motorObject);
          }
        }
      } else {
        const hubObject = resolveChassisPartObject(
          bodyGroup,
          getHubChassisPartTarget(highlight.hubId)
        );
        if (highlight.kind === "hub") {
          if (hubObject) outlineTargets.push(hubObject);
        } else {
          const motorObject = resolveChassisPartObject(
            bodyGroup,
            getActuatorChassisPartTarget(highlight.legId, highlight.role)
          );
          const portObject = hubObject?.getObjectByName(
            getHubPortObjectName(highlight.port)
          );
          if (motorObject) outlineTargets.push(motorObject);
          if (portObject) outlineTargets.push(portObject);
          if (portObject && motorObject) {
            wireConnection = { portObject, motorObject };
          }
        }
      }
    }

    if (highlight && outlineTargets.length > 0) {
      const targetMaterials = new Set<THREE.MeshStandardMaterial>();
      collectStandardMaterials(outlineTargets, targetMaterials);
      const intensity =
        highlight.kind === "hub" || highlight.kind === "hubs"
          ? HIGHLIGHT_HUB_EMISSIVE_INTENSITY
          : HIGHLIGHT_PORT_EMISSIVE_INTENSITY;

      for (const mat of targetMaterials) {
        this.tintedMaterials.set(mat, {
          emissiveHex: mat.emissive.getHex(),
          emissiveIntensity: mat.emissiveIntensity,
        });
        mat.emissive.setHex(HIGHLIGHT_EMISSIVE_COLOR);
        mat.emissiveIntensity = intensity;
      }
    }

    if (wireConnection) {
      const wires = buildWireGroup(bodyGroup, wireConnection);
      bodyGroup.add(wires);
      this.wireGroup = wires;
    }

    this.selectedObjects = outlineTargets;
    return this.selectedObjects;
  }

  private clearWires(): void {
    if (!this.wireGroup) return;
    this.wireGroup.removeFromParent();
    disposeObject3D(this.wireGroup);
    this.wireGroup = null;
  }

  private restoreTintedMaterials(): void {
    for (const [mat, saved] of this.tintedMaterials) {
      mat.emissive.setHex(saved.emissiveHex);
      mat.emissiveIntensity = saved.emissiveIntensity;
    }
    this.tintedMaterials.clear();
  }
}
