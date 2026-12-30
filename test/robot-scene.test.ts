import * as THREE from "three";
import type * as ThreeModule from "three";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  DEFAULT_ROBOT_CONFIG,
  QUADRUPED_ASSEMBLY,
  buildChassisAssemblyGroup,
  getHubChassisPartTarget,
  getHubDisplayYawDeg,
  resolveChassisPartObject,
} from "@/assembly";
import { HardwareHighlighter } from "@/components/viewport/hardware-highlighter";
import { updateHubVisuals } from "@/components/viewport/hub-visuals";
import { RobotScene } from "@/components/viewport/robot-scene";
import {
  HUB_STATUS_LIGHT_NAME,
  createCachedPartMeshBuilder,
  createSpikePrimeHubGroup,
  disposeObject3D,
  getHubDisplayLedObjectName,
  getHubPortObjectName,
  isSharedGeometry,
} from "@/parts";
import {
  EMPTY_DISPLAY_PIXELS,
  computeNominalWorldFeet,
  createNeutralBodyPose,
  getMatrixExpressionPixels,
  solveRobotBodyPose,
} from "@/robot";

const { fakeRendererRef } = vi.hoisted(() => ({
  fakeRendererRef: {
    current: null as {
      domElement: HTMLCanvasElement;
      setPixelRatio: ReturnType<typeof vi.fn>;
      setSize: ReturnType<typeof vi.fn>;
      render: ReturnType<typeof vi.fn>;
      dispose: ReturnType<typeof vi.fn>;
      toneMapping: number;
      toneMappingExposure: number;
    } | null,
  },
}));

vi.mock("three", async (importOriginal) => {
  const actual = await importOriginal<typeof ThreeModule>();
  return {
    ...actual,
    WebGLRenderer: class MockWebGLRenderer {
      domElement: HTMLCanvasElement;
      setPixelRatio = vi.fn();
      setSize = vi.fn();
      render = vi.fn();
      dispose = vi.fn();
      toneMapping = actual.NoToneMapping;
      toneMappingExposure = 1;

      constructor() {
        this.domElement = document.createElement("canvas");
        fakeRendererRef.current = this;
      }
    },
  };
});

describe("RobotScene", () => {
  afterEach(() => {
    fakeRendererRef.current = null;
  });

  it("keeps canvas CSS sizing responsive and updates renderer size on container resize", () => {
    let resizeCallback: ResizeObserverCallback | null = null;
    const originalResizeObserver = window.ResizeObserver;
    window.ResizeObserver = class MockResizeObserver {
      constructor(cb: ResizeObserverCallback) {
        resizeCallback = cb;
      }
      observe() {}
      unobserve() {}
      disconnect() {}
    };

    const rafSpy = vi
      .spyOn(globalThis, "requestAnimationFrame")
      .mockImplementation(() => 1);
    const cancelSpy = vi
      .spyOn(globalThis, "cancelAnimationFrame")
      .mockImplementation(() => {});

    const container = document.createElement("div");
    let width = 1000;
    let height = 700;
    Object.defineProperty(container, "clientWidth", {
      configurable: true,
      get: () => width,
    });
    Object.defineProperty(container, "clientHeight", {
      configurable: true,
      get: () => height,
    });

    const scene = new RobotScene(container, DEFAULT_ROBOT_CONFIG);

    try {
      const renderer = fakeRendererRef.current!;
      expect(renderer.domElement.style.display).toBe("block");
      expect(renderer.domElement.style.width).toBe("100%");
      expect(renderer.domElement.style.height).toBe("100%");
      expect(renderer.setSize).toHaveBeenLastCalledWith(1000, 700, false);

      // Grow container
      width = 1400;
      height = 900;
      resizeCallback!([], {} as ResizeObserver);
      expect(renderer.setSize).toHaveBeenLastCalledWith(1400, 900, false);

      // Shrink container
      width = 640;
      height = 480;
      resizeCallback!([], {} as ResizeObserver);
      expect(renderer.setSize).toHaveBeenLastCalledWith(640, 480, false);
      expect(renderer.domElement.style.width).toBe("100%");
      expect(renderer.domElement.style.height).toBe("100%");
    } finally {
      scene.dispose();
      window.ResizeObserver = originalResizeObserver;
      rafSpy.mockRestore();
      cancelSpy.mockRestore();
    }
  });

  it("lazily constructs the ghost rig only when a staged pose is shown", () => {
    const originalResizeObserver = window.ResizeObserver;
    window.ResizeObserver = class MockResizeObserver {
      observe() {}
      unobserve() {}
      disconnect() {}
    };
    const rafSpy = vi
      .spyOn(globalThis, "requestAnimationFrame")
      .mockImplementation(() => 1);
    const cancelSpy = vi
      .spyOn(globalThis, "cancelAnimationFrame")
      .mockImplementation(() => {});

    const container = document.createElement("div");
    const scene = new RobotScene(container, DEFAULT_ROBOT_CONFIG);

    try {
      const internalScene = (scene as unknown as { scene: THREE.Scene }).scene;
      expect(internalScene.getObjectByName("robot-ghost-body")).toBeUndefined();

      scene.updateGhost(null);
      expect(internalScene.getObjectByName("robot-ghost-body")).toBeUndefined();

      const nominalFeet = computeNominalWorldFeet(DEFAULT_ROBOT_CONFIG);
      const neutral = createNeutralBodyPose(DEFAULT_ROBOT_CONFIG);
      const solution = solveRobotBodyPose(
        DEFAULT_ROBOT_CONFIG,
        neutral,
        nominalFeet
      );
      scene.updateGhost(solution);

      const ghostBody = internalScene.getObjectByName("robot-ghost-body");
      expect(ghostBody).toBeDefined();
      expect(ghostBody?.visible).toBe(true);
    } finally {
      scene.dispose();
      window.ResizeObserver = originalResizeObserver;
      rafSpy.mockRestore();
      cancelSpy.mockRestore();
    }
  });
});

describe("HardwareHighlighter", () => {
  it("selects outline targets without turning the rest of the robot transparent and restores emissive tint cleanly", () => {
    const bodyGroup = new THREE.Group();
    bodyGroup.add(buildChassisAssemblyGroup(QUADRUPED_ASSEMBLY));

    const highlighter = new HardwareHighlighter();
    const materials: THREE.Material[] = [];
    bodyGroup.traverse((obj) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.Line) {
        if (Array.isArray(obj.material)) {
          materials.push(...obj.material);
        } else {
          materials.push(obj.material);
        }
      }
    });

    const initialVersions = materials.map((m) => m.version);
    const initialTransparentCount = materials.filter(
      (m) => m.transparent
    ).length;

    expect(highlighter.apply(bodyGroup, null)).toEqual([]);
    expect(materials.map((m) => m.version)).toEqual(initialVersions);

    const hubTargets = highlighter.apply(bodyGroup, {
      kind: "hub",
      hubId: "front",
    });
    expect(hubTargets).toHaveLength(1);
    expect(materials.filter((m) => m.transparent).length).toBe(
      initialTransparentCount
    );
    expect(
      bodyGroup.getObjectByName("hardware-highlight-wires")
    ).toBeUndefined();

    const bothHubsTargets = highlighter.apply(bodyGroup, {
      kind: "hubs",
    });
    expect(bothHubsTargets).toHaveLength(2);
    expect(
      bodyGroup.getObjectByName("hardware-highlight-wires")
    ).toBeUndefined();

    const portTargets = highlighter.apply(bodyGroup, {
      kind: "port",
      hubId: "front",
      port: "A",
      legId: "FR",
      role: "frontSlider",
    });
    expect(portTargets.length).toBeGreaterThanOrEqual(1);
    expect(materials.filter((m) => m.transparent).length).toBe(
      initialTransparentCount
    );
    const portWires = bodyGroup.getObjectByName("hardware-highlight-wires");
    expect(portWires?.getObjectByName("wire-port-A")).toBeDefined();
    expect(portWires?.getObjectByName("wire-port-B")).toBeUndefined();

    const hipTargets = highlighter.apply(bodyGroup, {
      kind: "motors",
      group: "hips",
    });
    expect(hipTargets).toHaveLength(4);
    expect(
      bodyGroup.getObjectByName("hardware-highlight-wires")
    ).toBeUndefined();

    const sliderTargets = highlighter.apply(bodyGroup, {
      kind: "motors",
      group: "sliders",
    });
    expect(sliderTargets).toHaveLength(8);
    expect(
      bodyGroup.getObjectByName("hardware-highlight-wires")
    ).toBeUndefined();

    expect(highlighter.apply(bodyGroup, null)).toEqual([]);
    expect(
      bodyGroup.getObjectByName("hardware-highlight-wires")
    ).toBeUndefined();
    expect(materials.filter((m) => m.transparent).length).toBe(
      initialTransparentCount
    );

    disposeObject3D(bodyGroup);
  });

  it("places ports A-F on the correct sides of the hub part model", () => {
    const hub = createSpikePrimeHubGroup();
    for (const port of ["A", "C", "E"] as const) {
      const node = hub.getObjectByName(getHubPortObjectName(port));
      expect(node).toBeDefined();
      expect(node?.position.z).toBeGreaterThan(0);
    }
    for (const port of ["B", "D", "F"] as const) {
      const node = hub.getObjectByName(getHubPortObjectName(port));
      expect(node).toBeDefined();
      expect(node?.position.z).toBeLessThan(0);
    }
    disposeObject3D(hub);
  });
});

describe("part mesh geometry cache", () => {
  it("shares geometries across instances, clones materials independently, and preserves shared geometries on dispose", () => {
    const buildRaw = vi.fn(() => {
      const group = new THREE.Group();
      const geom = new THREE.BoxGeometry(1, 1, 1);
      const mat = new THREE.MeshStandardMaterial({ color: 0xffffff });
      group.add(new THREE.Mesh(geom, mat));
      return group;
    });

    const buildCached = createCachedPartMeshBuilder(buildRaw);
    const first = buildCached();
    const second = buildCached();

    expect(buildRaw).toHaveBeenCalledTimes(1);

    const firstMesh = first.children[0] as THREE.Mesh;
    const secondMesh = second.children[0] as THREE.Mesh;
    expect(firstMesh.geometry).toBe(secondMesh.geometry);
    expect(isSharedGeometry(firstMesh.geometry)).toBe(true);
    expect(firstMesh.material).not.toBe(secondMesh.material);

    const geomDisposeSpy = vi.spyOn(firstMesh.geometry, "dispose");
    const matDisposeSpy = vi.spyOn(
      firstMesh.material as THREE.Material,
      "dispose"
    );

    disposeObject3D(first);
    expect(geomDisposeSpy).not.toHaveBeenCalled();
    expect(matDisposeSpy).toHaveBeenCalledTimes(1);

    disposeObject3D(second);
  });
});

describe("updateHubVisuals", () => {
  it("renders status light color and 5x5 LED matrix pixels independently per hub", () => {
    const bodyGroup = new THREE.Group();
    bodyGroup.add(buildChassisAssemblyGroup(QUADRUPED_ASSEMBLY));

    const happyPixels = getMatrixExpressionPixels("happy");
    updateHubVisuals(bodyGroup, {
      front: {
        light: { on: true, h: 120, s: 100, v: 100 },
        display: { pixels: happyPixels },
      },
      rear: {
        light: { on: false, h: 0, s: 100, v: 100 },
        display: { pixels: EMPTY_DISPLAY_PIXELS },
      },
    });

    const frontHub = resolveChassisPartObject(
      bodyGroup,
      getHubChassisPartTarget("front")
    )!;
    const rearHub = resolveChassisPartObject(
      bodyGroup,
      getHubChassisPartTarget("rear")
    )!;

    const frontLight = frontHub.getObjectByName(
      HUB_STATUS_LIGHT_NAME
    ) as THREE.Mesh;
    const rearLight = rearHub.getObjectByName(
      HUB_STATUS_LIGHT_NAME
    ) as THREE.Mesh;
    const frontLightMat = frontLight.material as THREE.MeshStandardMaterial;
    const rearLightMat = rearLight.material as THREE.MeshStandardMaterial;

    expect(frontLightMat.emissiveIntensity).toBeGreaterThan(0);
    expect(frontLightMat.emissive.g).toBeGreaterThan(frontLightMat.emissive.r);
    expect(rearLightMat.emissiveIntensity).toBe(0);

    // Happy expression lights pixel (1,1) = 100 and leaves (0,0) = 0
    const frontOnLed = frontHub.getObjectByName(
      getHubDisplayLedObjectName(1, 1)
    ) as THREE.Mesh;
    const frontOffLed = frontHub.getObjectByName(
      getHubDisplayLedObjectName(0, 0)
    ) as THREE.Mesh;
    const rearLed = rearHub.getObjectByName(
      getHubDisplayLedObjectName(1, 1)
    ) as THREE.Mesh;

    expect(
      (frontOnLed.material as THREE.MeshStandardMaterial).emissiveIntensity
    ).toBeGreaterThan(0);
    expect(
      (frontOffLed.material as THREE.MeshStandardMaterial).emissiveIntensity
    ).toBe(0);
    expect(
      (rearLed.material as THREE.MeshStandardMaterial).emissiveIntensity
    ).toBe(0);

    // Highlighting the front hub preserves live indicator emissive state
    const highlighter = new HardwareHighlighter();
    highlighter.apply(bodyGroup, { kind: "hub", hubId: "front" });
    expect(frontLightMat.emissive.g).toBeGreaterThan(frontLightMat.emissive.r);
    expect(
      (frontOnLed.material as THREE.MeshStandardMaterial).emissiveIntensity
    ).toBeGreaterThan(0);
    highlighter.apply(bodyGroup, null);
    expect(frontLightMat.emissiveIntensity).toBeGreaterThan(0);

    // Clearing indicators turns everything off
    updateHubVisuals(bodyGroup, null);
    expect(frontLightMat.emissiveIntensity).toBe(0);
    expect(
      (frontOnLed.material as THREE.MeshStandardMaterial).emissiveIntensity
    ).toBe(0);

    disposeObject3D(bodyGroup);
  });

  it("orients 5x5 matrix expressions facing +X forward according to hub yaw", () => {
    const bodyGroup = new THREE.Group();
    bodyGroup.add(buildChassisAssemblyGroup(QUADRUPED_ASSEMBLY));
    bodyGroup.updateMatrixWorld(true);

    const winkPixels = getMatrixExpressionPixels(
      "wink",
      getHubDisplayYawDeg("front")
    );
    updateHubVisuals(bodyGroup, {
      front: {
        light: { on: false, h: 0, s: 100, v: 100 },
        display: { pixels: winkPixels },
      },
      rear: {
        light: { on: false, h: 0, s: 100, v: 100 },
        display: { pixels: EMPTY_DISPLAY_PIXELS },
      },
    });

    const frontHub = resolveChassisPartObject(
      bodyGroup,
      getHubChassisPartTarget("front")
    )!;

    // Collect world positions of all lit LEDs on the front hub
    const litPositions: THREE.Vector3[] = [];
    for (let row = 0; row < 5; row++) {
      for (let col = 0; col < 5; col++) {
        const led = frontHub.getObjectByName(
          getHubDisplayLedObjectName(row, col)
        ) as THREE.Mesh;
        const mat = led.material as THREE.MeshStandardMaterial;
        if (mat.emissiveIntensity > 0) {
          litPositions.push(led.getWorldPosition(new THREE.Vector3()));
        }
      }
    }

    // In "wink", the open eye is the frontmost (+X) lit pixel and sits on the robot's left (-Z)
    const maxX = Math.max(...litPositions.map((p) => p.x));
    const minX = Math.min(...litPositions.map((p) => p.x));
    const frontmost = litPositions.filter((p) => Math.abs(p.x - maxX) < 1e-3);
    const rearmost = litPositions.filter((p) => Math.abs(p.x - minX) < 1e-3);

    expect(frontmost).toHaveLength(1); // single open left eye at exprRow=1
    expect(rearmost).toHaveLength(3); // 3-pixel smile bottom at exprRow=4

    const meanSmileZ =
      rearmost.reduce((sum, p) => sum + p.z, 0) / rearmost.length;
    expect(frontmost[0]!.z).toBeLessThan(meanSmileZ); // left eye is toward -Z

    disposeObject3D(bodyGroup);
  });
});
