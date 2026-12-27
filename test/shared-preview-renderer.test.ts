import * as THREE from "three";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  SharedPreviewRenderer,
  type PreviewRenderTarget,
} from "@/components/parts/shared-preview-renderer";

function createFakeRenderer() {
  const domElement = document.createElement("canvas");
  return {
    domElement,
    setPixelRatio: vi.fn(),
    setSize: vi.fn((w: number, h: number) => {
      domElement.width = w;
      domElement.height = h;
    }),
    render: vi.fn(),
    dispose: vi.fn(),
    toneMapping: THREE.NoToneMapping,
    toneMappingExposure: 1,
  };
}

function createTarget(
  overrides: Partial<PreviewRenderTarget> = {}
): PreviewRenderTarget {
  const drawImage = vi.fn();
  return {
    isVisible: true,
    pixelWidth: 400,
    pixelHeight: 256,
    context2d: { drawImage } as unknown as CanvasRenderingContext2D,
    prepareFrame: vi.fn(() => true),
    renderTo: vi.fn(),
    markDirty: vi.fn(),
    ...overrides,
  };
}

describe("SharedPreviewRenderer", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("shares one WebGLRenderer across multiple targets and avoids redundant setSize calls", () => {
    const fakeRenderer = createFakeRenderer();
    const createRenderer = vi.fn(
      () => fakeRenderer as unknown as THREE.WebGLRenderer
    );

    let rafCallback: FrameRequestCallback | null = null;
    const rafSpy = vi
      .spyOn(globalThis, "requestAnimationFrame")
      .mockImplementation((cb) => {
        rafCallback = cb;
        return 1;
      });
    const cancelSpy = vi
      .spyOn(globalThis, "cancelAnimationFrame")
      .mockImplementation(() => {});

    const shared = new SharedPreviewRenderer(createRenderer);
    const visibleA = createTarget();
    const visibleB = createTarget();
    const offscreen = createTarget({ isVisible: false });
    const idle = createTarget({ prepareFrame: vi.fn(() => false) });

    shared.register(visibleA);
    shared.register(visibleB);
    shared.register(offscreen);
    shared.register(idle);

    // Only one WebGLRenderer created across all targets, and no synchronous render on register
    expect(createRenderer).toHaveBeenCalledTimes(1);
    expect(visibleA.renderTo).not.toHaveBeenCalled();
    expect(rafSpy).toHaveBeenCalledTimes(1);

    // Run one animation frame
    expect(rafCallback).not.toBeNull();
    rafCallback!(16);

    // Both visible active targets rendered and blitted; offscreen & idle skipped
    expect(visibleA.renderTo).toHaveBeenCalledWith(fakeRenderer);
    expect(visibleB.renderTo).toHaveBeenCalledWith(fakeRenderer);
    expect(visibleA.context2d.drawImage).toHaveBeenCalledWith(
      fakeRenderer.domElement,
      0,
      0
    );
    expect(visibleB.context2d.drawImage).toHaveBeenCalledWith(
      fakeRenderer.domElement,
      0,
      0
    );
    expect(offscreen.renderTo).not.toHaveBeenCalled();
    expect(idle.renderTo).not.toHaveBeenCalled();

    // Same dimensions across both targets -> setSize only called once
    expect(fakeRenderer.setSize).toHaveBeenCalledTimes(1);
    expect(fakeRenderer.setSize).toHaveBeenCalledWith(400, 256, false);

    // Unregistering all targets stops the RAF loop but keeps the renderer warm
    shared.unregister(visibleA);
    shared.unregister(visibleB);
    shared.unregister(offscreen);
    shared.unregister(idle);
    expect(cancelSpy).toHaveBeenCalled();
    expect(fakeRenderer.dispose).not.toHaveBeenCalled();

    // Re-registering reuses the existing WebGLRenderer without creating another context
    shared.register(visibleA);
    expect(createRenderer).toHaveBeenCalledTimes(1);

    shared.dispose();
    expect(fakeRenderer.dispose).toHaveBeenCalledTimes(1);
  });
});
