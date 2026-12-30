import type { GaitFaultReason, GaitPhase, GaitSnapshot } from "@/hubs";
import { m } from "@/paraglide/messages";
import type { GaitType, LegId, StabilityAnalysis } from "@/robot";

import { StatusCard, type StatusSetting } from "./status-card";

function getGaitTypeLabel(gaitType: GaitType): string {
  switch (gaitType) {
    case "crawl":
      return m.gait_type_crawl();
    case "trot":
      return m.gait_type_trot();
  }
}

function getPhaseLabel(
  phase: GaitPhase,
  activeLegs: readonly LegId[],
  stopping: boolean,
  recovering: boolean
): string {
  if (recovering && phase !== "idle") {
    return m.gait_status_squaring();
  }
  if (stopping && phase !== "idle") {
    return m.gait_status_stopping();
  }
  const leg = activeLegs.length > 0 ? activeLegs.join(" + ") : "FL";
  switch (phase) {
    case "idle":
      return m.gait_status_idle();
    case "shift":
      return m.gait_phase_shift({ leg });
    case "lift":
      return m.gait_phase_lift({ leg });
    case "swing":
      return m.gait_phase_swing({ leg });
    case "place":
      return m.gait_phase_place({ leg });
    case "advance":
      return m.gait_phase_advance();
  }
}

function getFaultMessage(fault: GaitFaultReason): string {
  switch (fault) {
    case "stall":
      return m.gait_fault_stall();
    case "unreachable":
      return m.gait_fault_unreachable();
  }
}

export interface GaitStatusCardProps {
  snapshot: GaitSnapshot;
  stability: StabilityAnalysis;
  showSettings?: boolean;
}

export function GaitStatusCard({
  snapshot,
  stability,
  showSettings = false,
}: GaitStatusCardProps) {
  const speedPercent = Math.round(snapshot.speedScale * 100);
  const settings: StatusSetting[] | undefined = showSettings
    ? [
        {
          label: m.controls_status_gait(),
          value: getGaitTypeLabel(snapshot.gaitType),
        },
        {
          label: m.controls_speed_label(),
          value: m.controls_status_speed_value({ percent: speedPercent }),
          numeric: true,
        },
      ]
    : undefined;

  return (
    <StatusCard
      statusText={getPhaseLabel(
        snapshot.phase,
        snapshot.activeLegs,
        snapshot.stopping,
        snapshot.recovering
      )}
      stability={stability.status}
      settings={settings}
      fault={snapshot.fault ? getFaultMessage(snapshot.fault) : null}
    />
  );
}
