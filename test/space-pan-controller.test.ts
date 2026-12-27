import * as THREE from "three";
import type { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { afterEach, describe, expect, it } from "vitest";

import { SpacePanController } from "@/components/viewport/space-pan-controller";

function createMockControls(enablePan = true): OrbitControls {
  return {
    enablePan,
    mouseButtons: {
      LEFT: THREE.MOUSE.ROTATE,
      MIDDLE: THREE.MOUSE.DOLLY,
      RIGHT: THREE.MOUSE.PAN,
    },
  } as OrbitControls;
}

function dispatchSpace(
  type: "keydown" | "keyup",
  target: EventTarget = window,
  init: KeyboardEventInit = {}
): KeyboardEvent {
  const event = new KeyboardEvent(type, {
    code: "Space",
    key: " ",
    bubbles: true,
    cancelable: true,
    ...init,
  });
  target.dispatchEvent(event);
  return event;
}

describe("SpacePanController", () => {
  const cleanups: (() => void)[] = [];

  afterEach(() => {
    while (cleanups.length > 0) {
      cleanups.pop()?.();
    }
    document.body.innerHTML = "";
  });

  function setup(options?: { enablePan?: boolean; requireHover?: boolean }) {
    const canvas = document.createElement("canvas");
    document.body.appendChild(canvas);
    const controls = createMockControls(options?.enablePan ?? true);
    const controller = new SpacePanController(controls, canvas, {
      requireHover: options?.requireHover,
    });
    cleanups.push(() => controller.dispose());
    return { canvas, controls, controller };
  }

  it("switches left-drag to pan and shows grab/grabbing cursors while Space is held", () => {
    const { canvas, controls } = setup();

    const keyDown = dispatchSpace("keydown");
    expect(keyDown.defaultPrevented).toBe(true);
    expect(controls.mouseButtons.LEFT).toBe(THREE.MOUSE.PAN);
    expect(canvas.style.cursor).toBe("grab");

    const repeatDown = dispatchSpace("keydown", window, { repeat: true });
    expect(repeatDown.defaultPrevented).toBe(true);
    expect(canvas.style.cursor).toBe("grab");

    canvas.dispatchEvent(new MouseEvent("pointerdown", { button: 0 }));
    expect(canvas.style.cursor).toBe("grabbing");

    window.dispatchEvent(new MouseEvent("pointerup", { button: 0 }));
    expect(canvas.style.cursor).toBe("grab");

    const keyUp = dispatchSpace("keyup");
    expect(keyUp.defaultPrevented).toBe(true);
    expect(controls.mouseButtons.LEFT).toBe(THREE.MOUSE.ROTATE);
    expect(canvas.style.cursor).toBe("");
  });

  it("keeps grabbing cursor until pointerup when Space is released mid-drag", () => {
    const { canvas, controls } = setup();

    dispatchSpace("keydown");
    canvas.dispatchEvent(new MouseEvent("pointerdown", { button: 0 }));
    expect(canvas.style.cursor).toBe("grabbing");

    dispatchSpace("keyup");
    expect(controls.mouseButtons.LEFT).toBe(THREE.MOUSE.ROTATE);
    expect(canvas.style.cursor).toBe("grabbing");

    window.dispatchEvent(new MouseEvent("pointerup", { button: 0 }));
    expect(canvas.style.cursor).toBe("");
  });

  it("resets pan mode and cursor on window blur", () => {
    const { canvas, controls } = setup();

    dispatchSpace("keydown");
    canvas.dispatchEvent(new MouseEvent("pointerdown", { button: 0 }));
    expect(canvas.style.cursor).toBe("grabbing");

    window.dispatchEvent(new Event("blur"));
    expect(controls.mouseButtons.LEFT).toBe(THREE.MOUSE.ROTATE);
    expect(canvas.style.cursor).toBe("");
  });

  it("ignores Space inside text inputs and unfocused-canvas buttons, but overrides a focused button when hovering the canvas", () => {
    const { canvas, controls } = setup();

    const input = document.createElement("input");
    const button = document.createElement("button");
    document.body.append(input, button);

    const inputEvent = dispatchSpace("keydown", input);
    expect(inputEvent.defaultPrevented).toBe(false);
    expect(controls.mouseButtons.LEFT).toBe(THREE.MOUSE.ROTATE);

    const buttonEvent = dispatchSpace("keydown", button);
    expect(buttonEvent.defaultPrevented).toBe(false);
    expect(controls.mouseButtons.LEFT).toBe(THREE.MOUSE.ROTATE);

    canvas.dispatchEvent(new Event("pointerenter"));
    const hoveredButtonEvent = dispatchSpace("keydown", button);
    expect(hoveredButtonEvent.defaultPrevented).toBe(true);
    expect(controls.mouseButtons.LEFT).toBe(THREE.MOUSE.PAN);
    expect(canvas.style.cursor).toBe("grab");

    dispatchSpace("keyup", button);
    expect(controls.mouseButtons.LEFT).toBe(THREE.MOUSE.ROTATE);
    expect(canvas.style.cursor).toBe("");
  });

  it("requires pointer hover when requireHover is enabled", () => {
    const { canvas, controls } = setup({ requireHover: true });

    const outsideEvent = dispatchSpace("keydown");
    expect(outsideEvent.defaultPrevented).toBe(false);
    expect(controls.mouseButtons.LEFT).toBe(THREE.MOUSE.ROTATE);

    canvas.dispatchEvent(new Event("pointerenter"));
    const insideEvent = dispatchSpace("keydown");
    expect(insideEvent.defaultPrevented).toBe(true);
    expect(controls.mouseButtons.LEFT).toBe(THREE.MOUSE.PAN);
    expect(canvas.style.cursor).toBe("grab");

    dispatchSpace("keyup");
    canvas.dispatchEvent(new Event("pointerleave"));

    const leftEvent = dispatchSpace("keydown");
    expect(leftEvent.defaultPrevented).toBe(false);
    expect(controls.mouseButtons.LEFT).toBe(THREE.MOUSE.ROTATE);
  });

  it("restores controls and cursor on dispose", () => {
    const { canvas, controls, controller } = setup();

    dispatchSpace("keydown");
    expect(controls.mouseButtons.LEFT).toBe(THREE.MOUSE.PAN);
    expect(canvas.style.cursor).toBe("grab");

    controller.dispose();
    expect(controls.mouseButtons.LEFT).toBe(THREE.MOUSE.ROTATE);
    expect(canvas.style.cursor).toBe("");

    dispatchSpace("keydown");
    expect(controls.mouseButtons.LEFT).toBe(THREE.MOUSE.ROTATE);
  });
});
