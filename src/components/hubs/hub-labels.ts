import type { FlashProgress } from "pybricks-direct";

import type {
  ActuatorRole,
  HubId,
  ManagedHubSnapshot,
  MotorSize,
  PortTelemetryState,
} from "@/hubs";
import { m } from "@/paraglide/messages";
import type { LegId } from "@/robot";

export function getHubTitle(hubId: HubId): string {
  return hubId === "front" ? m.hubs_front_title() : m.hubs_rear_title();
}

export function getConnectionStatusLabel(
  state: ManagedHubSnapshot["connectionState"]
): string {
  switch (state) {
    case "connected":
      return m.hubs_status_connected();
    case "connecting":
      return m.hubs_status_connecting();
    case "flashing":
      return m.hubs_status_flashing();
    case "disconnected":
      return m.hubs_status_disconnected();
  }
}

export function getConnectionProgressPercent(
  flashProgress: FlashProgress | null
): number {
  if (!flashProgress) {
    return 15;
  }
  switch (flashProgress.phase) {
    case "checking":
      return 30;
    case "stopping":
      return 40;
    case "uploading":
      return Math.max(
        45,
        Math.min(90, Math.round(45 + (flashProgress.percent / 100) * 45))
      );
    case "starting":
      return 94;
    case "ready":
      return 100;
  }
}

export function getConnectionPhaseLabel(
  flashProgress: FlashProgress | null
): string {
  if (!flashProgress) {
    return m.hubs_phase_connecting();
  }
  switch (flashProgress.phase) {
    case "checking":
      return m.hubs_phase_checking();
    case "stopping":
      return m.hubs_phase_stopping();
    case "uploading":
      return m.hubs_phase_uploading();
    case "starting":
      return m.hubs_phase_starting();
    case "ready":
      return m.hubs_phase_ready();
  }
}

export function getLegLabel(legId: LegId): string {
  switch (legId) {
    case "FL":
      return m.hubs_leg_fl();
    case "FR":
      return m.hubs_leg_fr();
    case "RL":
      return m.hubs_leg_rl();
    case "RR":
      return m.hubs_leg_rr();
  }
}

export function getRoleLabel(role: ActuatorRole): string {
  switch (role) {
    case "hip":
      return m.hubs_role_hip();
    case "rearSlider":
      return m.hubs_role_rear_slider();
    case "frontSlider":
      return m.hubs_role_front_slider();
  }
}

export function getMotorSizeLabel(size: MotorSize): string {
  return size === "medium" ? m.hubs_motor_medium() : m.hubs_motor_large();
}

export interface LegPortGroup {
  readonly legId: LegId;
  readonly ports: readonly PortTelemetryState[];
}

export function groupPortsByLeg(
  ports: readonly PortTelemetryState[]
): readonly LegPortGroup[] {
  const groups: Array<{ legId: LegId; ports: PortTelemetryState[] }> = [];
  for (const port of ports) {
    const existing = groups.find((g) => g.legId === port.legId);
    if (existing) {
      existing.ports.push(port);
    } else {
      groups.push({ legId: port.legId, ports: [port] });
    }
  }
  return groups;
}
