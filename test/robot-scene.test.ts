import type * as ThreeModule from "three";
import { afterEach, describe, expect, it, vi } from "vitest";

import { RobotScene } from "@/components/viewport/robot-scene";
import { DEFAULT_ROBOT_CONFIG } from "@/assembly";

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
});
