import type { HubDisplaySnapshot, HubLightSnapshot } from "pybricks-direct";
import * as THREE from "three";

import { getHubChassisPartTarget, resolveChassisPartObject } from "@/assembly";
import { HUB_IDS, type HubId } from "@/hubs";
import {
  HUB_STATUS_LIGHT_NAME,
  SCHEMATIC_COLORS,
  getHubDisplayLedObjectName,
} from "@/parts";

export interface HubIndicatorState {
  readonly light: HubLightSnapshot;
  readonly display: HubDisplaySnapshot;
}

export type HubIndicatorsById = Record<HubId, HubIndicatorState>;

const LED_OFF_COLOR = new THREE.Color(SCHEMATIC_COLORS.slate500);
const LED_ON_COLOR = new THREE.Color(0xfff8e1);
const LED_EMISSIVE_COLOR = new THREE.Color(0xffe08a);
const STATUS_OFF_COLOR = new THREE.Color(SCHEMATIC_COLORS.slate600);
const BLACK = new THREE.Color(0x000000);
const SCRATCH_COLOR = new THREE.Color();

function hsvToRgbColor(
  h: number,
  s: number,
  v: number,
  target: THREE.Color
): void {
  const hue = (((h % 360) + 360) % 360) / 60;
  const sat = Math.max(0, Math.min(100, s)) / 100;
  const val = Math.max(0, Math.min(100, v)) / 100;

  const c = val * sat;
  const x = c * (1 - Math.abs((hue % 2) - 1));
  const m = val - c;

  let r = 0;
  let g = 0;
  let b = 0;
  if (hue < 1) {
    r = c;
    g = x;
  } else if (hue < 2) {
    r = x;
    g = c;
  } else if (hue < 3) {
    g = c;
    b = x;
  } else if (hue < 4) {
    g = x;
    b = c;
  } else if (hue < 5) {
    r = x;
    b = c;
  } else {
    r = c;
    b = x;
  }

  target.setRGB(r + m, g + m, b + m, THREE.SRGBColorSpace);
}

function updateHubStatusLight(
  hubObject: THREE.Object3D,
  light: HubLightSnapshot | null
): void {
  const statusObj = hubObject.getObjectByName(HUB_STATUS_LIGHT_NAME);
  if (
    !(statusObj instanceof THREE.Mesh) ||
    !(statusObj.material instanceof THREE.MeshStandardMaterial)
  ) {
    return;
  }

  const mat = statusObj.material;
  if (light?.on && light.v > 0) {
    const level = Math.max(0, Math.min(100, light.v)) / 100;
    hsvToRgbColor(light.h, light.s, light.v, SCRATCH_COLOR);
    mat.color.copy(SCRATCH_COLOR);
    mat.emissive.copy(SCRATCH_COLOR);
    mat.emissiveIntensity = 0.45 + 1.15 * level;
  } else {
    mat.color.copy(STATUS_OFF_COLOR);
    mat.emissive.copy(BLACK);
    mat.emissiveIntensity = 0;
  }
}

function updateHubDisplayMatrix(
  hubObject: THREE.Object3D,
  display: HubDisplaySnapshot | null
): void {
  const pixels = display?.pixels;
  for (let row = 0; row < 5; row++) {
    for (let col = 0; col < 5; col++) {
      const ledObj = hubObject.getObjectByName(
        getHubDisplayLedObjectName(row, col)
      );
      if (
        !(ledObj instanceof THREE.Mesh) ||
        !(ledObj.material instanceof THREE.MeshStandardMaterial)
      ) {
        continue;
      }

      const mat = ledObj.material;
      const brightness = pixels ? (pixels[row * 5 + col] ?? 0) : 0;
      if (brightness > 0) {
        const level = Math.max(0, Math.min(100, brightness)) / 100;
        mat.color.copy(LED_OFF_COLOR).lerp(LED_ON_COLOR, level);
        mat.emissive.copy(LED_EMISSIVE_COLOR);
        mat.emissiveIntensity = 0.25 + 1.35 * level;
      } else {
        mat.color.copy(LED_OFF_COLOR);
        mat.emissive.copy(BLACK);
        mat.emissiveIntensity = 0;
      }
    }
  }
}

export function updateHubVisuals(
  bodyGroup: THREE.Object3D,
  indicators: HubIndicatorsById | null
): void {
  for (const hubId of HUB_IDS) {
    const hubObject = resolveChassisPartObject(
      bodyGroup,
      getHubChassisPartTarget(hubId)
    );
    if (!hubObject) continue;
    const state = indicators?.[hubId] ?? null;
    updateHubStatusLight(hubObject, state?.light ?? null);
    updateHubDisplayMatrix(hubObject, state?.display ?? null);
  }
}
