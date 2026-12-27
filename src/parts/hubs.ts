import * as THREE from "three";

import { LEGO_COLORS, SCHEMATIC_COLORS, type LegoColorName } from "./palette";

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

  // 5x5 schematic LED matrix indicators on top face
  const ledGeom = new THREE.BoxGeometry(0.45, 0.02, 0.45);
  const ledMat = new THREE.MeshStandardMaterial({
    color: SCHEMATIC_COLORS.slate500,
    roughness: 0.5,
    metalness: 0.1,
  });
  for (let row = -2; row <= 2; row++) {
    for (let col = -2; col <= 2; col++) {
      const led = new THREE.Mesh(ledGeom, ledMat);
      led.position.set(-1.2 + col * 0.85, 2.01, row * 0.85);
      group.add(led);
    }
  }

  // Center power button indicator on top face
  const buttonGeom = new THREE.CylinderGeometry(0.65, 0.65, 0.02, 24);
  const buttonMesh = new THREE.Mesh(
    buttonGeom,
    new THREE.MeshStandardMaterial({
      color: SCHEMATIC_COLORS.slate600,
      roughness: 0.4,
      metalness: 0.15,
    })
  );
  buttonMesh.position.set(3.2, 2.01, 0);
  group.add(buttonMesh);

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
