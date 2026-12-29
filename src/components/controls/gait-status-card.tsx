import { CompassIcon } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Text } from "@/components/ui/text";
import type { GaitFaultReason, GaitPhase, GaitSnapshot } from "@/hubs";
import { m } from "@/paraglide/messages";
import type { LegId, StabilityAnalysis, StabilityStatus } from "@/robot";

function getPhaseLabel(
  phase: GaitPhase,
  activeLegs: readonly LegId[],
  stopping: boolean
): string {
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
    case "tilt":
      return m.gait_fault_tilt();
    case "stall":
      return m.gait_fault_stall();
    case "unreachable":
      return m.gait_fault_unreachable();
  }
}

function getStabilityLabel(status: StabilityStatus): string {
  switch (status) {
    case "stable":
      return m.viewport_stability_stable();
    case "unstable":
      return m.viewport_stability_unstable();
  }
}

function getStabilityVariant(
  status: StabilityStatus
): "success" | "destructive" {
  return status === "stable" ? "success" : "destructive";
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
  const gaitTypeLabel =
    snapshot.gaitType === "crawl" ? m.gait_type_crawl() : m.gait_type_trot();
  const speedPercent = Math.round(snapshot.speedScale * 100);

  return (
    <div className="flex flex-col gap-2 rounded-lg border border-border bg-muted/30 p-3">
      <div className="flex items-center justify-between gap-2">
        <Text variant="label">
          {getPhaseLabel(
            snapshot.phase,
            snapshot.activeLegs,
            snapshot.stopping
          )}
        </Text>
        <Badge variant={getStabilityVariant(stability.status)}>
          {getStabilityLabel(stability.status)}
        </Badge>
      </div>

      {showSettings && (
        <div className="flex flex-wrap items-center gap-1.5 border-t border-border/60 pt-2">
          <Badge variant="secondary">{gaitTypeLabel}</Badge>
          <Badge variant="secondary" className="tabular-nums">
            {m.gait_speed_badge({ percent: speedPercent })}
          </Badge>
          <Badge variant={snapshot.imuLeveling ? "success" : "secondary"}>
            <CompassIcon className="size-3" aria-hidden="true" />
            {snapshot.imuLeveling
              ? m.gait_imu_badge_on()
              : m.gait_imu_badge_off()}
          </Badge>
        </div>
      )}

      {snapshot.fault && (
        <Text variant="body" tone="destructive">
          {getFaultMessage(snapshot.fault)}
        </Text>
      )}
    </div>
  );
}
