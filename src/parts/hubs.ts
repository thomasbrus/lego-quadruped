import * as THREE from "three";

import { LEGO_COLORS, SCHEMATIC_COLORS } from "./palette";

export interface TechnicHubOptions {
  name: string;
  /** Tailwind schematic color for the lower battery shell. */
  accentColor: number;
  /** Edge highlight color for the lower battery shell. */
  accentEdgeColor: number;
}

/**
 * Shared builder for schematic LEGO Technic Large Hubs (SPIKE Prime & Robot Inventor).
 * Standard LEGO Technic dimensions: 11 (L, X) x 4 (H, Y) x 7 (W, Z) studs.
 */
export function createTechnicHubGroup({
  name,
  accentColor,
  accentEdgeColor,
}: TechnicHubOptions): THREE.Group {
  const group = new THREE.Group();
  group.name = name;

  // Lower battery shell: 11 x 2 x 7 studs
  const bottomGeom = new THREE.BoxGeometry(11, 2, 7);
  const bottomMesh = new THREE.Mesh(
    bottomGeom,
    new THREE.MeshStandardMaterial({
      color: accentColor,
      roughness: 0.45,
      metalness: 0.1,
    })
  );
  bottomMesh.position.y = -1;
  bottomMesh.add(
    new THREE.LineSegments(
      new THREE.EdgesGeometry(bottomGeom),
      new THREE.LineBasicMaterial({
        color: accentEdgeColor,
        transparent: true,
        opacity: 0.45,
      })
    )
  );
  group.add(bottomMesh);

  // Upper housing: 11 x 2 x 7 studs in light gray
  const topGeom = new THREE.BoxGeometry(11, 2, 7);
  const topMesh = new THREE.Mesh(
    topGeom,
    new THREE.MeshStandardMaterial({
      color: SCHEMATIC_COLORS.slate300,
      roughness: 0.45,
      metalness: 0.1,
    })
  );
  topMesh.position.y = 1;
  topMesh.add(
    new THREE.LineSegments(
      new THREE.EdgesGeometry(topGeom),
      new THREE.LineBasicMaterial({
        color: SCHEMATIC_COLORS.slate500,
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
    accentColor: LEGO_COLORS.yellow.fill,
    accentEdgeColor: LEGO_COLORS.yellow.edge,
  });
}

/** Part 51515 — LEGO MINDSTORMS Robot Inventor Hub (11 x 7 x 4 studs). */
export function createRobotInventorHubGroup(): THREE.Group {
  return createTechnicHubGroup({
    name: "robot-inventor-hub-51515",
    accentColor: LEGO_COLORS.darkTurquoise.fill,
    accentEdgeColor: LEGO_COLORS.darkTurquoise.edge,
  });
}
