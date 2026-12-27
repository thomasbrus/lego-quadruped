import * as THREE from "three";

export interface PreviewRenderTarget {
  readonly isVisible: boolean;
  readonly pixelWidth: number;
  readonly pixelHeight: number;
  readonly context2d: CanvasRenderingContext2D;
  prepareFrame: () => boolean;
  renderTo: (renderer: THREE.WebGLRenderer) => void;
  markDirty: () => void;
}

function createDefaultWebGLRenderer(): THREE.WebGLRenderer {
  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    powerPreference: "high-performance",
  });
  renderer.setPixelRatio(1);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;
  return renderer;
}

export class SharedPreviewRenderer {
  private readonly createRenderer: () => THREE.WebGLRenderer;
  private renderer: THREE.WebGLRenderer | null = null;
  private readonly targets = new Set<PreviewRenderTarget>();
  private animationFrameId = 0;
  private currentWidth = 0;
  private currentHeight = 0;

  constructor(
    createRenderer: () => THREE.WebGLRenderer = createDefaultWebGLRenderer
  ) {
    this.createRenderer = createRenderer;
  }

  public ensureRenderer(): THREE.WebGLRenderer {
    if (this.renderer) {
      return this.renderer;
    }

    const renderer = this.createRenderer();

    renderer.domElement.addEventListener("webglcontextlost", (event) => {
      event.preventDefault();
    });
    renderer.domElement.addEventListener("webglcontextrestored", () => {
      for (const target of this.targets) {
        target.markDirty();
      }
    });

    this.renderer = renderer;
    return renderer;
  }

  public register(target: PreviewRenderTarget) {
    this.ensureRenderer();
    this.targets.add(target);
    this.scheduleNextFrame();
  }

  public unregister(target: PreviewRenderTarget) {
    this.targets.delete(target);
    if (this.targets.size === 0 && this.animationFrameId !== 0) {
      cancelAnimationFrame(this.animationFrameId);
      this.animationFrameId = 0;
    }
  }

  private scheduleNextFrame() {
    if (this.animationFrameId !== 0 || this.targets.size === 0) {
      return;
    }
    this.animationFrameId = requestAnimationFrame(this.tick);
  }

  private tick = () => {
    this.animationFrameId = 0;
    const renderer = this.renderer;
    if (!renderer || this.targets.size === 0) {
      return;
    }

    this.scheduleNextFrame();

    for (const target of this.targets) {
      if (!target.isVisible) {
        continue;
      }
      if (!target.prepareFrame()) {
        continue;
      }

      const { pixelWidth, pixelHeight } = target;
      if (pixelWidth <= 0 || pixelHeight <= 0) {
        continue;
      }

      if (
        pixelWidth !== this.currentWidth ||
        pixelHeight !== this.currentHeight
      ) {
        renderer.setSize(pixelWidth, pixelHeight, false);
        this.currentWidth = pixelWidth;
        this.currentHeight = pixelHeight;
      }

      target.renderTo(renderer);
      target.context2d.drawImage(renderer.domElement, 0, 0);
    }
  };

  public dispose() {
    if (this.animationFrameId !== 0) {
      cancelAnimationFrame(this.animationFrameId);
      this.animationFrameId = 0;
    }
    this.targets.clear();
    this.renderer?.dispose();
    this.renderer = null;
    this.currentWidth = 0;
    this.currentHeight = 0;
  }
}

let sharedPreviewRenderer: SharedPreviewRenderer | null = null;

export function getSharedPreviewRenderer(): SharedPreviewRenderer {
  if (!sharedPreviewRenderer) {
    sharedPreviewRenderer = new SharedPreviewRenderer();
  }
  return sharedPreviewRenderer;
}
