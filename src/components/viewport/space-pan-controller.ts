import * as THREE from "three";
import type { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";

export interface SpacePanControllerOptions {
  /** Only activate Space-to-pan when the pointer is over the viewport element. */
  requireHover?: boolean;
}

const INTERACTIVE_SELECTOR = [
  "button",
  "a[href]",
  "input",
  "textarea",
  "select",
  "summary",
  '[role="button"]',
  '[role="link"]',
  '[role="slider"]',
  '[role="menuitem"]',
  '[role="option"]',
  '[role="tab"]',
  '[role="checkbox"]',
  '[role="switch"]',
].join(", ");

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  const tag = target.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";
}

function isInteractiveElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return target.closest(INTERACTIVE_SELECTOR) !== null;
}

function isSpaceKey(event: KeyboardEvent): boolean {
  return event.code === "Space" || event.key === " ";
}

/**
 * Temporarily switches OrbitControls left-drag from orbit to pan while the
 * Spacebar is held, updating the viewport cursor between `grab` and `grabbing`.
 */
export class SpacePanController {
  private readonly controls: OrbitControls;
  private readonly domElement: HTMLElement;
  private readonly requireHover: boolean;
  private readonly defaultLeftAction: THREE.MOUSE | null | undefined;
  private pointerOver = false;
  private spacePressed = false;
  private panDragging = false;
  private disposed = false;

  constructor(
    controls: OrbitControls,
    domElement: HTMLElement,
    options: SpacePanControllerOptions = {}
  ) {
    this.controls = controls;
    this.domElement = domElement;
    this.requireHover = options.requireHover ?? false;
    this.defaultLeftAction = controls.mouseButtons.LEFT;

    domElement.addEventListener("pointerenter", this.handlePointerEnter);
    domElement.addEventListener("pointermove", this.handlePointerMove);
    domElement.addEventListener("pointerleave", this.handlePointerLeave);
    domElement.addEventListener("pointerdown", this.handlePointerDown, true);
    window.addEventListener("pointerup", this.handlePointerUp);
    window.addEventListener("pointercancel", this.handlePointerUp);
    window.addEventListener("keydown", this.handleKeyDown);
    window.addEventListener("keyup", this.handleKeyUp);
    window.addEventListener("blur", this.handleWindowBlur);
  }

  private isPointerOver(): boolean {
    if (this.pointerOver) return true;
    try {
      return this.domElement.matches(":hover");
    } catch {
      return false;
    }
  }

  private canActivate(target: EventTarget | null): boolean {
    if (!this.controls.enablePan) return false;
    if (isEditableElement(target)) return false;
    if (this.isPointerOver()) return true;
    if (this.requireHover) return false;
    return !isInteractiveElement(target);
  }

  private syncCursor() {
    if (this.panDragging) {
      this.domElement.style.cursor = "grabbing";
    } else if (this.spacePressed) {
      this.domElement.style.cursor = "grab";
    } else {
      this.domElement.style.cursor = "";
    }
  }

  private handlePointerEnter = () => {
    this.pointerOver = true;
  };

  private handlePointerMove = () => {
    this.pointerOver = true;
  };

  private handlePointerLeave = () => {
    this.pointerOver = false;
  };

  private handlePointerDown = (event: PointerEvent) => {
    if (this.disposed || !this.spacePressed || event.button !== 0) return;
    this.panDragging = true;
    this.syncCursor();
  };

  private handlePointerUp = () => {
    if (this.disposed || !this.panDragging) return;
    this.panDragging = false;
    this.syncCursor();
  };

  private handleKeyDown = (event: KeyboardEvent) => {
    if (this.disposed || !isSpaceKey(event)) return;
    if (event.ctrlKey || event.metaKey || event.altKey) return;

    if (this.spacePressed) {
      event.preventDefault();
      return;
    }

    if (!this.canActivate(event.target)) return;

    event.preventDefault();
    this.spacePressed = true;
    this.controls.mouseButtons.LEFT = THREE.MOUSE.PAN;
    this.syncCursor();
  };

  private handleKeyUp = (event: KeyboardEvent) => {
    if (this.disposed || !this.spacePressed || !isSpaceKey(event)) return;

    event.preventDefault();
    this.spacePressed = false;
    this.controls.mouseButtons.LEFT = this.defaultLeftAction;
    this.syncCursor();
  };

  private handleWindowBlur = () => {
    if (this.disposed) return;
    this.pointerOver = false;
    if (!this.spacePressed && !this.panDragging) return;

    this.spacePressed = false;
    this.panDragging = false;
    this.controls.mouseButtons.LEFT = this.defaultLeftAction;
    this.syncCursor();
  };

  public dispose() {
    if (this.disposed) return;
    this.disposed = true;

    this.domElement.removeEventListener(
      "pointerenter",
      this.handlePointerEnter
    );
    this.domElement.removeEventListener("pointermove", this.handlePointerMove);
    this.domElement.removeEventListener(
      "pointerleave",
      this.handlePointerLeave
    );
    this.domElement.removeEventListener(
      "pointerdown",
      this.handlePointerDown,
      true
    );
    window.removeEventListener("pointerup", this.handlePointerUp);
    window.removeEventListener("pointercancel", this.handlePointerUp);
    window.removeEventListener("keydown", this.handleKeyDown);
    window.removeEventListener("keyup", this.handleKeyUp);
    window.removeEventListener("blur", this.handleWindowBlur);

    this.controls.mouseButtons.LEFT = this.defaultLeftAction;
    this.domElement.style.cursor = "";
  }
}
