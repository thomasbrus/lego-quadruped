import { cn } from "cn";
import { BatteryIcon, CpuIcon } from "lucide-react";

import {
  getConnectionStatusLabel,
  getHubTitle,
  getRoleLabel,
  groupPortsByLeg,
} from "@/components/hubs/hub-labels";
import {
  LegPortGroup,
  MotorAngleReadout,
  MotorSizeChip,
  PortBadge,
} from "@/components/hubs/hub-telemetry";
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
        <PortBadge port={port.port} size="sm" />
        <Text variant="caption" weight="medium" className="truncate">
          {getRoleLabel(port.role)}
        </Text>
        <MotorSizeChip motorSize={motorSize} />
      </div>

      <div className="flex shrink-0 items-center gap-1.5">
        {port.stalled && (
          <Badge variant="destructive">{m.hubs_port_stalled()}</Badge>
        )}
        <MotorAngleReadout port={port} />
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
          <LegPortGroup key={group.legId} legId={group.legId} compact>
            {group.ports.map((port) => (
              <PortRow
                key={port.port}
                hubId={hub.id}
                port={port}
                selectedHighlight={selectedHighlight}
                onToggleHighlight={onToggleHighlight}
              />
            ))}
          </LegPortGroup>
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
