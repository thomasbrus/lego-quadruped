import * as THREE from "three";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  PartPreviewScene,
  parsePreviewCameraState,
  type PreviewCameraState,
} from "@/components/parts/part-preview-scene";
import * as sharedPreviewRendererModule from "@/components/parts/shared-preview-renderer";
import { parseRobotCameraState } from "@/components/viewport/robot-scene";
import {
  clearHmrCameraState,
  readHmrCameraState,
  writeHmrCameraState,
} from "@/lib/hmr-camera-state";

describe("hmr-camera-state storage", () => {
  afterEach(() => {
    window.sessionStorage.clear();
    vi.restoreAllMocks();
  });

  it("writes, reads, and clears preview camera state when enabled", () => {
    const state: PreviewCameraState = {
      projectionMode: "orthographic",
      view: "front",
      position: [12, 4, 0],
      target: [0, 2.5, 0],
      orthoZoom: 1.5,
    };

    writeHmrCameraState("submodel-detail:medium-motor", state, true);
    expect(
      readHmrCameraState(
        "submodel-detail:medium-motor",
        parsePreviewCameraState,
        true
      )
    ).toEqual(state);

    clearHmrCameraState("submodel-detail:medium-motor", true);
    expect(
      readHmrCameraState(
        "submodel-detail:medium-motor",
        parsePreviewCameraState,
        true
      )
    ).toBeNull();
  });

  it("is a no-op when HMR persistence is disabled", () => {
    const state: PreviewCameraState = {
      projectionMode: "perspective",
      view: "iso",
      position: [10, 8, 10],
      target: [0, 2, 0],
      orthoZoom: 1,
    };

    writeHmrCameraState("disabled-key", state, false);
    expect(
      readHmrCameraState("disabled-key", parsePreviewCameraState, false)
    ).toBeNull();
    expect(window.sessionStorage.length).toBe(0);
  });

  it("rejects malformed or out-of-range camera state payloads", () => {
    expect(parsePreviewCameraState(null)).toBeNull();
    expect(
      parsePreviewCameraState({
        projectionMode: "invalid",
        view: "iso",
        position: [1, 2, 3],
        target: [0, 0, 0],
        orthoZoom: 1,
      })
    ).toBeNull();
    expect(
      parsePreviewCameraState({
        projectionMode: "orthographic",
        view: "front",
        position: [1, Number.NaN, 3],
        target: [0, 0, 0],
        orthoZoom: 1,
      })
    ).toBeNull();
    expect(
      parsePreviewCameraState({
        projectionMode: "orthographic",
        view: "front",
        position: [1, 2, 3],
        target: [0, 0, 0],
        orthoZoom: 0,
      })
    ).toBeNull();

    expect(
      parseRobotCameraState({
        projectionMode: "orthographic",
        view: "top",
        position: [10, 20, 30],
        target: [0, 9, 0],
        orthoZoom: 1.2,
      })
    ).toEqual({
      projectionMode: "orthographic",
      view: "top",
      position: [10, 20, 30],
      target: [0, 9, 0],
      orthoZoom: 1.2,
    });
    expect(
      parseRobotCameraState({ position: [10, 20], target: [0, 9, 0] })
    ).toBeNull();
  });
});

describe("PartPreviewScene camera state restoration", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    document.body.innerHTML = "";
  });

  it("captures and restores camera pose, view, projection mode, and zoom", () => {
    vi.spyOn(
      sharedPreviewRendererModule,
      "getSharedPreviewRenderer"
    ).mockReturnValue({
      ensureRenderer: vi.fn(),
      register: vi.fn(),
      unregister: vi.fn(),
    } as unknown as sharedPreviewRendererModule.SharedPreviewRenderer);

    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
      clearRect: vi.fn(),
      strokeText: vi.fn(),
      fillText: vi.fn(),
      drawImage: vi.fn(),
    } as unknown as CanvasRenderingContext2D);

    const container = document.createElement("div");
    Object.defineProperty(container, "clientWidth", { value: 640 });
    Object.defineProperty(container, "clientHeight", { value: 400 });
    document.body.appendChild(container);

    const buildMesh = () => {
      const group = new THREE.Group();
      group.add(new THREE.Mesh(new THREE.BoxGeometry(6, 4, 4)));
      return group;
    };

    const onCameraChange = vi.fn();
    const firstScene = new PartPreviewScene(container, buildMesh, {
      onCameraChange,
    });

    expect(firstScene.hasCustomCameraState()).toBe(false);

    firstScene.setCameraView("front");
    firstScene.zoomIn();

    expect(firstScene.hasCustomCameraState()).toBe(true);
    expect(onCameraChange).toHaveBeenCalled();

    const savedState = firstScene.getCameraState();
    expect(savedState.projectionMode).toBe("orthographic");
    expect(savedState.view).toBe("front");
    expect(savedState.orthoZoom).toBeCloseTo(1.25);

    firstScene.dispose();

    const restoredScene = new PartPreviewScene(container, buildMesh, {
      initialCameraState: savedState,
    });

    expect(restoredScene.hasCustomCameraState()).toBe(true);
    const restoredState = restoredScene.getCameraState();
    expect(restoredState.projectionMode).toBe("orthographic");
    expect(restoredState.view).toBe("front");
    expect(restoredState.orthoZoom).toBeCloseTo(savedState.orthoZoom);
    expect(restoredState.position[0]).toBeCloseTo(savedState.position[0]);
    expect(restoredState.position[1]).toBeCloseTo(savedState.position[1]);
    expect(restoredState.position[2]).toBeCloseTo(savedState.position[2]);
    expect(restoredState.target[0]).toBeCloseTo(savedState.target[0]);
    expect(restoredState.target[1]).toBeCloseTo(savedState.target[1]);
    expect(restoredState.target[2]).toBeCloseTo(savedState.target[2]);

    restoredScene.resetCamera();
    expect(restoredScene.hasCustomCameraState()).toBe(false);
    expect(restoredScene.getCameraState().projectionMode).toBe("perspective");
    expect(restoredScene.getCameraState().view).toBe("iso");

    restoredScene.dispose();
  });
});
