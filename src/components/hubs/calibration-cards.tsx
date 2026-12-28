import {
  CheckIcon,
  CrosshairIcon,
  HomeIcon,
  RotateCcwIcon,
  UnlockIcon,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Text } from "@/components/ui/text";
import {
  HUB_IDS,
  type DualHubSnapshot,
  type PortTelemetryState,
  type SliderHomingStatus,
} from "@/hubs";
import { m } from "@/paraglide/messages";
import { LEG_IDS, type LegId } from "@/robot";

import { getLegLabel } from "./hub-labels";

interface CalibrationCardsProps {
  snapshot: DualHubSnapshot;
  onZeroHips: () => void;
  onReleaseHips: () => void;
  onHomeSliders: () => void;
  onClearHoming: () => void;
}

function getAllPorts(snapshot: DualHubSnapshot): Array<{
  connected: boolean;
  port: PortTelemetryState;
}> {
  const result: Array<{ connected: boolean; port: PortTelemetryState }> = [];
  for (const hubId of HUB_IDS) {
    const hub = snapshot.hubs[hubId];
    const connected = hub.connectionState === "connected";
    for (const port of hub.ports) {
      result.push({ connected, port });
    }
  }
  return result;
}

function summarizeLegSliderStatus(
  statuses: readonly SliderHomingStatus[]
): SliderHomingStatus {
  if (statuses.some((s) => s === "homing")) return "homing";
  if (statuses.some((s) => s === "error")) return "error";
  if (statuses.length > 0 && statuses.every((s) => s === "homed")) {
    return "homed";
  }
  return "unhomed";
}

function getHomingBadgeVariant(
  status: SliderHomingStatus
): "success" | "secondary" | "destructive" {
  switch (status) {
    case "homed":
      return "success";
    case "error":
      return "destructive";
    case "homing":
    case "unhomed":
      return "secondary";
  }
}

export function getHomingStatusLabel(status: SliderHomingStatus): string {
  switch (status) {
    case "homed":
      return m.calibration_status_homed();
    case "homing":
      return m.calibration_status_homing();
    case "unhomed":
      return m.calibration_status_unhomed();
    case "error":
      return m.calibration_status_error();
  }
}

export function CalibrationCards({
  snapshot,
  onZeroHips,
  onReleaseHips,
  onHomeSliders,
  onClearHoming,
}: CalibrationCardsProps) {
  const allPorts = getAllPorts(snapshot);
  const hasConnectedHub = snapshot.connectedHubCount > 0;

  const hipByLeg = new Map<LegId, { connected: boolean; angleDeg: number }>();
  const slidersByLeg = new Map<LegId, SliderHomingStatus[]>();

  for (const { connected, port } of allPorts) {
    if (port.role === "hip") {
      hipByLeg.set(port.legId, { connected, angleDeg: port.angleDeg });
    } else if (port.homingStatus) {
      const list = slidersByLeg.get(port.legId) ?? [];
      list.push(port.homingStatus);
      slidersByLeg.set(port.legId, list);
    }
  }

  const overallSliderStatus: SliderHomingStatus = snapshot.isHoming
    ? "homing"
    : snapshot.allSlidersHomed
      ? "homed"
      : allPorts.some((p) => p.port.homingStatus === "error")
        ? "error"
        : "unhomed";

  return (
    <section
      aria-label={m.calibration_section_title()}
      className="grid grid-cols-1 gap-5 lg:grid-cols-2"
    >
      <div className="flex flex-col justify-between gap-4 rounded-lg border border-border bg-card p-5">
        <div className="flex flex-col gap-3">
          <div className="flex items-center gap-2">
            <CrosshairIcon
              className="size-4 text-muted-foreground"
              aria-hidden="true"
            />
            <Text as="h3" variant="heading">
              {m.calibration_hips_title()}
            </Text>
          </div>
          <Text variant="body" tone="muted">
            {m.calibration_hips_description()}
          </Text>

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {LEG_IDS.map((legId) => {
              const hip = hipByLeg.get(legId);
              return (
                <div
                  key={legId}
                  className="flex flex-col gap-0.5 rounded-md border border-border/70 bg-background/60 px-2.5 py-2"
                >
                  <Text variant="caption" weight="medium">
                    {getLegLabel(legId)}
                  </Text>
                  <Text variant="mono">
                    {hip?.connected
                      ? `${Math.round(hip.angleDeg)}${m.common_deg()}`
                      : m.hubs_not_available()}
                  </Text>
                </div>
              );
            })}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="default"
            size="lg"
            className="flex-1"
            disabled={!hasConnectedHub || snapshot.isHoming}
            onClick={onZeroHips}
          >
            <CrosshairIcon className="size-4" aria-hidden="true" />
            {m.calibration_hips_zero_button()}
          </Button>
          <Button
            variant="outline"
            size="lg"
            disabled={!hasConnectedHub || snapshot.isHoming}
            onClick={onReleaseHips}
          >
            <UnlockIcon className="size-4" aria-hidden="true" />
            {m.calibration_hips_release_button()}
          </Button>
        </div>
      </div>

      <div className="flex flex-col justify-between gap-4 rounded-lg border border-border bg-card p-5">
        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <HomeIcon
                className="size-4 text-muted-foreground"
                aria-hidden="true"
              />
              <Text as="h3" variant="heading">
                {m.calibration_sliders_title()}
              </Text>
            </div>
            <Badge variant={getHomingBadgeVariant(overallSliderStatus)}>
              {overallSliderStatus === "homed" && (
                <CheckIcon data-icon="inline-start" aria-hidden="true" />
              )}
              {getHomingStatusLabel(overallSliderStatus)}
            </Badge>
          </div>

          <Text variant="body" tone="muted">
            {m.calibration_sliders_description()}
          </Text>

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {LEG_IDS.map((legId) => {
              const status = summarizeLegSliderStatus(
                slidersByLeg.get(legId) ?? []
              );
              return (
                <div
                  key={legId}
                  className="flex flex-col gap-1 rounded-md border border-border/70 bg-background/60 px-2.5 py-2"
                >
                  <Text variant="caption" weight="medium">
                    {getLegLabel(legId)}
                  </Text>
                  <Badge
                    variant={getHomingBadgeVariant(status)}
                    className="w-fit"
                  >
                    {getHomingStatusLabel(status)}
                  </Badge>
                </div>
              );
            })}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="default"
            size="lg"
            className="flex-1"
            disabled={!hasConnectedHub || snapshot.isHoming}
            onClick={onHomeSliders}
          >
            <HomeIcon className="size-4" aria-hidden="true" />
            {snapshot.isHoming
              ? m.calibration_sliders_homing_button()
              : m.calibration_sliders_home_button()}
          </Button>
          <Button
            variant="outline"
            size="lg"
            disabled={!snapshot.anySliderHomed || snapshot.isHoming}
            onClick={onClearHoming}
          >
            <RotateCcwIcon className="size-4" aria-hidden="true" />
            {m.calibration_sliders_clear_button()}
          </Button>
        </div>
      </div>
    </section>
  );
}
