import type { PortName } from "pybricks-direct";

import { LEG_IDS, type LegId, type LegMotorAngles } from "@/robot";

export type HubId = "front" | "rear";

export const HUB_IDS: readonly HubId[] = ["front", "rear"] as const;

export type ActuatorRole = "hip" | "rearSlider" | "frontSlider";

export type MotorSize = "medium" | "large";

export type HardwareHighlight =
  | { readonly kind: "hub"; readonly hubId: HubId }
  | {
      readonly kind: "port";
      readonly hubId: HubId;
      readonly port: PortName;
      readonly legId: LegId;
      readonly role: ActuatorRole;
    };

export const ACTUATOR_ROLES: readonly ActuatorRole[] = [
  "hip",
  "rearSlider",
  "frontSlider",
] as const;

export interface ActuatorMapping {
  readonly legId: LegId;
  readonly role: ActuatorRole;
  readonly hubId: HubId;
  readonly port: PortName;
}

/**
 * Default Front/Rear dual-hub port mapping:
 * - Front hub: FL (A-C) + FR (D-F)
 * - Rear hub:  RL (A-C) + RR (D-F)
 */
export const DEFAULT_ACTUATOR_MAPPINGS: readonly ActuatorMapping[] = [
  { legId: "FL", role: "hip", hubId: "front", port: "A" },
  { legId: "FL", role: "rearSlider", hubId: "front", port: "B" },
  { legId: "FL", role: "frontSlider", hubId: "front", port: "C" },
  { legId: "FR", role: "hip", hubId: "front", port: "D" },
  { legId: "FR", role: "rearSlider", hubId: "front", port: "E" },
  { legId: "FR", role: "frontSlider", hubId: "front", port: "F" },
  { legId: "RL", role: "hip", hubId: "rear", port: "A" },
  { legId: "RL", role: "rearSlider", hubId: "rear", port: "B" },
  { legId: "RL", role: "frontSlider", hubId: "rear", port: "C" },
  { legId: "RR", role: "hip", hubId: "rear", port: "D" },
  { legId: "RR", role: "rearSlider", hubId: "rear", port: "E" },
  { legId: "RR", role: "frontSlider", hubId: "rear", port: "F" },
] as const;

export function getActuatorAngle(
  motorsByLeg: Record<LegId, LegMotorAngles>,
  legId: LegId,
  role: ActuatorRole
): number {
  const leg = motorsByLeg[legId];
  switch (role) {
    case "hip":
      return leg.hipDeg;
    case "rearSlider":
      return leg.rearSliderDeg;
    case "frontSlider":
      return leg.frontSliderDeg;
  }
}

export function setActuatorAngle(
  target: Record<LegId, LegMotorAngles>,
  legId: LegId,
  role: ActuatorRole,
  angle: number
): void {
  const leg = target[legId];
  switch (role) {
    case "hip":
      leg.hipDeg = angle;
      break;
    case "rearSlider":
      leg.rearSliderDeg = angle;
      break;
    case "frontSlider":
      leg.frontSliderDeg = angle;
      break;
  }
}

export function cloneMotorsByLeg(
  motorsByLeg: Record<LegId, LegMotorAngles>
): Record<LegId, LegMotorAngles> {
  const copy = {} as Record<LegId, LegMotorAngles>;
  for (const id of LEG_IDS) {
    copy[id] = { ...motorsByLeg[id] };
  }
  return copy;
}

export function getActuatorMotorSize(role: ActuatorRole): MotorSize {
  return role === "hip" ? "medium" : "large";
}

export function isSameHardwareHighlight(
  a: HardwareHighlight | null,
  b: HardwareHighlight
): boolean {
  if (!a || a.kind !== b.kind || a.hubId !== b.hubId) return false;
  if (a.kind === "port" && b.kind === "port") {
    return a.port === b.port;
  }
  return true;
}

export function getHubMappings(
  hubId: HubId,
  mappings: readonly ActuatorMapping[] = DEFAULT_ACTUATOR_MAPPINGS
): readonly ActuatorMapping[] {
  return mappings.filter((entry) => entry.hubId === hubId);
}
