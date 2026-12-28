import { cn } from "cn";
import { BatteryIcon, CpuIcon } from "lucide-react";

import {
  getConnectionStatusLabel,
  getHubTitle,
  getLegLabel,
  getMotorSizeLabel,
  getRoleLabel,
  groupPortsByLeg,
} from "@/components/hubs/hub-labels";
import { Badge } from "@/components/ui/badge";
import { Text } from "@/components/ui/text";
import {
  HUB_IDS,
  getActuatorMotorSize,
  isSameHardwareHighlight,
  type DualHubSnapshot,
  type HardwareHighlight,
  type HubId,
  type ManagedHubSnapshot,
  type PortTelemetryState,
} from "@/hubs";
import { m } from "@/paraglide/messages";

interface PortRowProps {
  hubId: HubId;
  port: PortTelemetryState;
  selectedHighlight: HardwareHighlight | null;
  onToggleHighlight: (highlight: HardwareHighlight) => void;
}

function PortRow({
  hubId,
  port,
  selectedHighlight,
  onToggleHighlight,
}: PortRowProps) {
  const target: HardwareHighlight = {
    kind: "port",
    hubId,
    port: port.port,
    legId: port.legId,
    role: port.role,
  };
  const isSelected = isSameHardwareHighlight(selectedHighlight, target);
  const showTarget =
    port.targetAngleDeg !== null &&
    Math.abs(port.targetAngleDeg - port.angleDeg) > 1;
  const motorSize = getActuatorMotorSize(port.role);

  return (
    <button
      type="button"
      aria-pressed={isSelected}
      onClick={() => onToggleHighlight(target)}
      className={cn(
        "flex w-full items-center justify-between gap-2 px-2.5 py-1.5 text-left transition-colors first:rounded-t-[calc(var(--radius-md)-1px)] last:rounded-b-[calc(var(--radius-md)-1px)] hover:bg-foreground/10 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring",
        isSelected &&
          "bg-primary/15 ring-1 ring-primary/60 ring-inset hover:bg-primary/20"
      )}
    >
      <div className="flex min-w-0 items-center gap-2">
        <Text
          variant="mono"
          weight="semibold"
          className="inline-flex size-5 shrink-0 items-center justify-center rounded bg-muted"
        >
          {port.port}
        </Text>
        <Text variant="caption" weight="medium" className="truncate">
          {getRoleLabel(port.role)}
        </Text>
        <Text
          variant="caption"
          className="shrink-0 rounded bg-muted/70 px-1.5 py-0.5"
        >
          {getMotorSizeLabel(motorSize)}
        </Text>
      </div>

      <div className="flex shrink-0 items-center gap-1.5">
        {port.stalled && (
          <Badge variant="destructive">{m.hubs_port_stalled()}</Badge>
        )}
        {!port.stalled && Math.abs(port.speedDegPerSec) >= 1 && (
          <Text variant="mono" tone="primary">
            {Math.round(port.speedDegPerSec)}
            {m.common_deg_per_sec()}
          </Text>
        )}
        <Text variant="mono">
          {Math.round(port.angleDeg)}
          {m.common_deg()}
          {showTarget ? ` → ${port.targetAngleDeg}${m.common_deg()}` : ""}
        </Text>
      </div>
    </button>
  );
}

interface HubCardProps {
  hub: ManagedHubSnapshot;
  selectedHighlight: HardwareHighlight | null;
  onToggleHighlight: (highlight: HardwareHighlight) => void;
}

function HubCard({ hub, selectedHighlight, onToggleHighlight }: HubCardProps) {
  const isConnected = hub.connectionState === "connected";
  const hubTarget: HardwareHighlight = { kind: "hub", hubId: hub.id };
  const isHubSelected = isSameHardwareHighlight(selectedHighlight, hubTarget);
  const legGroups = groupPortsByLeg(hub.ports);

  return (
    <section className="flex flex-col gap-2.5 rounded-lg border border-border bg-muted/30 p-3">
      <button
        type="button"
        aria-pressed={isHubSelected}
        onClick={() => onToggleHighlight(hubTarget)}
        className={cn(
          "-mx-1.5 -mt-1 flex items-center justify-between gap-2 rounded-md px-1.5 py-1 text-left transition-colors hover:bg-foreground/10 focus-visible:outline-2 focus-visible:outline-ring",
          isHubSelected &&
            "bg-primary/15 ring-1 ring-primary/60 hover:bg-primary/20"
        )}
      >
        <div className="flex items-center gap-1.5">
          <CpuIcon
            className="size-3.5 text-muted-foreground"
            aria-hidden="true"
          />
          <Text as="h3" variant="heading">
            {getHubTitle(hub.id)}
          </Text>
        </div>
        <Badge variant={isConnected ? "success" : "secondary"}>
          {getConnectionStatusLabel(hub.connectionState)}
        </Badge>
      </button>

      {(hub.battery || hub.imu) && (
        <div className="flex items-center justify-between gap-2">
          {hub.battery && (
            <div className="flex items-center gap-1">
              <BatteryIcon
                className="size-3.5 text-muted-foreground"
                aria-hidden="true"
              />
              <Text variant="mono">
                {m.hubs_battery_value({ percent: hub.battery.percentage })}
              </Text>
            </div>
          )}
          {hub.imu && (
            <Text variant="mono">
              {m.hubs_imu_value({
                pitch: Math.round(hub.imu.pitch),
                roll: Math.round(hub.imu.roll),
              })}
            </Text>
          )}
        </div>
      )}

      <div className="flex flex-col gap-2.5">
        {legGroups.map((group) => (
          <div key={group.legId} className="flex flex-col gap-1">
            <Text variant="label" tone="muted">
              {getLegLabel(group.legId)}
            </Text>
            <div className="flex flex-col divide-y divide-border/60 overflow-hidden rounded-md border border-border/70 bg-background/60">
              {group.ports.map((port) => (
                <PortRow
                  key={port.port}
                  hubId={hub.id}
                  port={port}
                  selectedHighlight={selectedHighlight}
                  onToggleHighlight={onToggleHighlight}
                />
              ))}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

interface HubsPanelProps {
  snapshot: DualHubSnapshot;
  selectedHighlight: HardwareHighlight | null;
  onToggleHighlight: (highlight: HardwareHighlight) => void;
}

export function HubsPanel({
  snapshot,
  selectedHighlight,
  onToggleHighlight,
}: HubsPanelProps) {
  return (
    <div className="flex flex-col gap-4">
      {HUB_IDS.map((hubId) => (
        <HubCard
          key={hubId}
          hub={snapshot.hubs[hubId]}
          selectedHighlight={selectedHighlight}
          onToggleHighlight={onToggleHighlight}
        />
      ))}
    </div>
  );
}
