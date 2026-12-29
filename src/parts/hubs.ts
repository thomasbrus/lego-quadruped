import * as THREE from "three";

import { LEGO_COLORS, SCHEMATIC_COLORS, type LegoColorName } from "./palette";

export type HubPortLetter = "A" | "B" | "C" | "D" | "E" | "F";

export const HUB_PORT_LETTERS: readonly HubPortLetter[] = [
  "A",
  "B",
  "C",
  "D",
  "E",
  "F",
] as const;

export const HUB_STATUS_LIGHT_NAME = "hub-status-light";
export const HUB_INDICATOR_USER_DATA_KEY = "isHubIndicator";

export function getHubPortObjectName(port: HubPortLetter): string {
  return `port-${port}`;
}

export function getHubDisplayLedObjectName(row: number, col: number): string {
  return `hub-display-led-${row}-${col}`;
}

interface HubPortSpec {
  readonly port: HubPortLetter;
  readonly x: number;
  /** +1 on the +Z long side (A, C, E), -1 on the -Z long side (B, D, F). */
  readonly side: 1 | -1;
}

/**
 * Physical LPF2 port layout on the LEGO SPIKE Prime / Robot Inventor Large Hub.
 * Looking down at the top face (+Y) with the Bluetooth/USB end at -X and the
 * center power button at +X:
 * - Left long side (+Z): A, C, E (clustered in the middle at 2-stud Technic pitch)
 * - Right long side (-Z): B, D, F (clustered in the middle at 2-stud Technic pitch)
 */
const HUB_PORT_SPECS: readonly HubPortSpec[] = [
  { port: "A", x: -2.0, side: 1 },
  { port: "B", x: -2.0, side: -1 },
  { port: "C", x: 0.0, side: 1 },
  { port: "D", x: 0.0, side: -1 },
  { port: "E", x: 2.0, side: 1 },
  { port: "F", x: 2.0, side: -1 },
] as const;

const PORT_SOCKET_Y = 1.38;
const HUB_HALF_WIDTH_Z = 3.5;
const HUB_TOP_Y = 2.0;

/**
 * Basis that lays a PlaneGeometry flat on the +Y top face with text upright
 * when viewing the hub from above with the LED matrix at the top (-X).
 */
const TOP_LABEL_QUATERNION = new THREE.Quaternion().setFromRotationMatrix(
  new THREE.Matrix4().makeBasis(
    new THREE.Vector3(0, 0, -1),
    new THREE.Vector3(-1, 0, 0),
    new THREE.Vector3(0, 1, 0)
  )
);

function createPortLabelTexture(
  port: HubPortLetter
): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;

  const size = 128;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  const pad = 6;
  const radius = 22;
  ctx.fillStyle = "#e2e8f0";
  ctx.beginPath();
  ctx.roundRect(pad, pad, size - pad * 2, size - pad * 2, radius);
  ctx.fill();

  ctx.lineWidth = 6;
  ctx.strokeStyle = "#64748b";
  ctx.stroke();

  ctx.fillStyle = "#0f172a";
  ctx.font = "800 74px Inter, system-ui, -apple-system, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(port, size / 2, size / 2 + 3);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

function createHubPortGroup(
  spec: HubPortSpec,
  socketBezelGeom: THREE.PlaneGeometry,
  socketRecessGeom: THREE.PlaneGeometry,
  labelPlaneGeom: THREE.PlaneGeometry
): THREE.Group {
  const portGroup = new THREE.Group();
  portGroup.name = getHubPortObjectName(spec.port);
  portGroup.position.set(spec.x, PORT_SOCKET_Y, spec.side * HUB_HALF_WIDTH_Z);
  portGroup.userData.portSide = spec.side;

  const socketRotationY = spec.side === 1 ? 0 : Math.PI;

  const bezelMesh = new THREE.Mesh(
    socketBezelGeom,
    new THREE.MeshStandardMaterial({
      color: SCHEMATIC_COLORS.slate400,
      roughness: 0.45,
      metalness: 0.15,
    })
  );
  bezelMesh.position.set(0, 0, spec.side * 0.001);
  bezelMesh.rotation.y = socketRotationY;
  portGroup.add(bezelMesh);

  const recessMesh = new THREE.Mesh(
    socketRecessGeom,
    new THREE.MeshStandardMaterial({
      color: SCHEMATIC_COLORS.slate800,
      roughness: 0.6,
      metalness: 0.2,
    })
  );
  recessMesh.position.set(0, 0, spec.side * 0.002);
  recessMesh.rotation.y = socketRotationY;
  portGroup.add(recessMesh);

  const labelTexture = createPortLabelTexture(spec.port);
  const labelMat = labelTexture
    ? new THREE.MeshStandardMaterial({
        map: labelTexture,
        color: 0xffffff,
        roughness: 0.45,
        metalness: 0.05,
      })
    : new THREE.MeshStandardMaterial({
        color: SCHEMATIC_COLORS.slate300,
        roughness: 0.45,
        metalness: 0.05,
      });

  const labelMesh = new THREE.Mesh(labelPlaneGeom, labelMat);
  labelMesh.position.set(
    0,
    HUB_TOP_Y - PORT_SOCKET_Y + 0.015,
    -spec.side * 0.62
  );
  labelMesh.quaternion.copy(TOP_LABEL_QUATERNION);
  portGroup.add(labelMesh);

  return portGroup;
}

export interface TechnicHubOptions {
  /** Official LEGO color name for the lower battery shell. */
  accentColor: LegoColorName;
  /** Optional Three.js group name. */
  name?: string;
}

/**
 * Parameterized base builder for schematic LEGO Technic Large Hubs
 * (SPIKE Prime & Robot Inventor).
 * Standard LEGO Technic dimensions: 11 (L, X) x 4 (H, Y) x 7 (W, Z) studs.
 */
export function createTechnicHubGroup({
  accentColor,
  name = "technic-hub",
}: TechnicHubOptions): THREE.Group {
  const group = new THREE.Group();
  group.name = name;

  const accent = LEGO_COLORS[accentColor];
  const topShell = LEGO_COLORS.white;

  // Lower battery shell: 11 x 3 x 7 studs (y = -2 to +1)
  const bottomGeom = new THREE.BoxGeometry(11, 3, 7);
  const bottomMesh = new THREE.Mesh(
    bottomGeom,
    new THREE.MeshStandardMaterial({
      color: accent.fill,
      roughness: 0.45,
      metalness: 0.1,
    })
  );
  bottomMesh.position.y = -0.5;
  bottomMesh.add(
    new THREE.LineSegments(
      new THREE.EdgesGeometry(bottomGeom),
      new THREE.LineBasicMaterial({
        color: accent.edge,
        transparent: true,
        opacity: 0.45,
      })
    )
  );
  group.add(bottomMesh);

  // Upper housing: 11 x 1 x 7 studs in white (y = +1 to +2)
  const topGeom = new THREE.BoxGeometry(11, 1, 7);
  const topMesh = new THREE.Mesh(
    topGeom,
    new THREE.MeshStandardMaterial({
      color: topShell.fill,
      roughness: 0.45,
      metalness: 0.1,
    })
  );
  topMesh.position.y = 1.5;
  topMesh.add(
    new THREE.LineSegments(
      new THREE.EdgesGeometry(topGeom),
      new THREE.LineBasicMaterial({
        color: topShell.edge,
        transparent: true,
        opacity: 0.45,
      })
    )
  );
  group.add(topMesh);

  // 5x5 LED matrix indicators on top face (row 0 = -X USB end, col 0 = +Z left)
  const ledGeom = new THREE.BoxGeometry(0.45, 0.02, 0.45);
  for (let row = 0; row < 5; row++) {
    for (let col = 0; col < 5; col++) {
      const ledMat = new THREE.MeshStandardMaterial({
        color: SCHEMATIC_COLORS.slate500,
        roughness: 0.5,
        metalness: 0.1,
      });
      const led = new THREE.Mesh(ledGeom, ledMat);
      led.name = getHubDisplayLedObjectName(row, col);
      led.userData[HUB_INDICATOR_USER_DATA_KEY] = true;
      led.position.set(-1.2 + (row - 2) * 0.85, 2.01, (2 - col) * 0.85);
      group.add(led);
    }
  }

  // Center power button (RGB status light) + flanking arrow buttons on top face (+X end)
  const statusLightMat = new THREE.MeshStandardMaterial({
    color: SCHEMATIC_COLORS.slate600,
    roughness: 0.4,
    metalness: 0.15,
  });
  const buttonGeom = new THREE.CylinderGeometry(0.65, 0.65, 0.02, 24);
  const buttonMesh = new THREE.Mesh(buttonGeom, statusLightMat);
  buttonMesh.name = HUB_STATUS_LIGHT_NAME;
  buttonMesh.userData[HUB_INDICATOR_USER_DATA_KEY] = true;
  buttonMesh.position.set(3.5, 2.01, 0);
  group.add(buttonMesh);

  const sideButtonMat = new THREE.MeshStandardMaterial({
    color: SCHEMATIC_COLORS.slate600,
    roughness: 0.4,
    metalness: 0.15,
  });
  const sideButtonGeom = new THREE.BoxGeometry(0.32, 0.02, 0.36);
  for (const z of [-1.2, 1.2]) {
    const sideButton = new THREE.Mesh(sideButtonGeom, sideButtonMat);
    sideButton.position.set(3.5, 2.01, z);
    group.add(sideButton);
  }

  // Bluetooth pairing button near top-right corner (-X, -Z)
  const btButtonMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.32, 0.32, 0.02, 18),
    new THREE.MeshStandardMaterial({
      color: SCHEMATIC_COLORS.sky500,
      roughness: 0.4,
      metalness: 0.15,
    })
  );
  btButtonMesh.position.set(-4.0, 2.01, -2.0);
  group.add(btButtonMesh);

  // Micro-USB port recess on front/top (-X) end face
  const usbMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(1.1, 0.32),
    new THREE.MeshStandardMaterial({
      color: SCHEMATIC_COLORS.slate800,
      roughness: 0.5,
      metalness: 0.25,
    })
  );
  usbMesh.position.set(-5.502, PORT_SOCKET_Y, 0);
  usbMesh.rotation.y = -Math.PI / 2;
  group.add(usbMesh);

  // LPF2 ports A-F clustered in the middle at 2-stud Technic pitch
  const socketBezelGeom = new THREE.PlaneGeometry(1.65, 0.72);
  const socketRecessGeom = new THREE.PlaneGeometry(1.35, 0.48);
  const labelPlaneGeom = new THREE.PlaneGeometry(0.75, 0.75);
  for (const spec of HUB_PORT_SPECS) {
    group.add(
      createHubPortGroup(
        spec,
        socketBezelGeom,
        socketRecessGeom,
        labelPlaneGeom
      )
    );
  }

  return group;
}

/** Part 45601 — LEGO Education SPIKE Prime Large Hub (11 x 7 x 4 studs). */
export function createSpikePrimeHubGroup(): THREE.Group {
  return createTechnicHubGroup({
    name: "spike-prime-hub-45601",
    accentColor: "yellow",
  });
}

/** Part 51515 — LEGO MINDSTORMS Robot Inventor Hub (11 x 7 x 4 studs). */
export function createRobotInventorHubGroup(): THREE.Group {
  return createTechnicHubGroup({
    name: "robot-inventor-hub-51515",
    accentColor: "darkTurquoise",
  });
}
