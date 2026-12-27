import { cn } from "cn";
import { BatteryIcon, CpuIcon } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Text } from "@/components/ui/text";
import {
  HUB_IDS,
  getActuatorMotorSize,
  type ActuatorRole,
  type DualHubSnapshot,
  type HardwareHighlight,
  type HubId,
  type ManagedHubSnapshot,
  type MotorSize,
  type PortTelemetryState,
} from "@/hubs";
import { m } from "@/paraglide/messages";
import type { LegId } from "@/robot";

function getHubTitle(hubId: HubId): string {
  return hubId === "front" ? m.hubs_front_title() : m.hubs_rear_title();
}

function getConnectionStatusLabel(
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

function getLegLabel(legId: LegId): string {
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

function getRoleLabel(role: ActuatorRole): string {
  switch (role) {
    case "hip":
      return m.hubs_role_hip();
    case "rearSlider":
      return m.hubs_role_rear_slider();
    case "frontSlider":
      return m.hubs_role_front_slider();
  }
}

function getMotorSizeLabel(size: MotorSize): string {
  return size === "medium" ? m.hubs_motor_medium() : m.hubs_motor_large();
}

function isSameHighlight(
  a: HardwareHighlight | null,
  b: HardwareHighlight
): boolean {
  if (!a || a.kind !== b.kind || a.hubId !== b.hubId) return false;
  if (a.kind === "port" && b.kind === "port") {
    return a.port === b.port;
  }
  return true;
}

interface LegPortGroup {
  readonly legId: LegId;
  readonly ports: readonly PortTelemetryState[];
}

function groupPortsByLeg(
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

interface PortRowProps {
  hubId: HubId;
  port: PortTelemetryState;
  activeHighlight: HardwareHighlight | null;
  pinnedHighlight: HardwareHighlight | null;
  onHoverHighlight: (highlight: HardwareHighlight | null) => void;
  onTogglePinHighlight: (highlight: HardwareHighlight) => void;
}

function PortRow({
  hubId,
  port,
  activeHighlight,
  pinnedHighlight,
  onHoverHighlight,
  onTogglePinHighlight,
}: PortRowProps) {
  const target: HardwareHighlight = {
    kind: "port",
    hubId,
    port: port.port,
    legId: port.legId,
    role: port.role,
  };
  const isActive = isSameHighlight(activeHighlight, target);
  const isPinned = isSameHighlight(pinnedHighlight, target);
  const showTarget =
    port.targetAngleDeg !== null &&
    Math.abs(port.targetAngleDeg - port.angleDeg) > 1;
  const motorSize = getActuatorMotorSize(port.role);

  return (
    <button
      type="button"
      aria-pressed={isPinned}
      onMouseEnter={() => onHoverHighlight(target)}
      onMouseLeave={() => onHoverHighlight(null)}
      onFocus={() => onHoverHighlight(target)}
      onBlur={() => onHoverHighlight(null)}
      onClick={() => onTogglePinHighlight(target)}
      className={cn(
        "flex w-full items-center justify-between gap-2 px-2.5 py-1.5 text-left transition-colors hover:bg-accent/60 focus-visible:outline-2 focus-visible:outline-ring",
        isActive && "bg-accent/70",
        isPinned && "ring-1 ring-primary/50 ring-inset"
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
  activeHighlight: HardwareHighlight | null;
  pinnedHighlight: HardwareHighlight | null;
  onHoverHighlight: (highlight: HardwareHighlight | null) => void;
  onTogglePinHighlight: (highlight: HardwareHighlight) => void;
}

function HubCard({
  hub,
  activeHighlight,
  pinnedHighlight,
  onHoverHighlight,
  onTogglePinHighlight,
}: HubCardProps) {
  const isConnected = hub.connectionState === "connected";
  const hubTarget: HardwareHighlight = { kind: "hub", hubId: hub.id };
  const isHubActive = isSameHighlight(activeHighlight, hubTarget);
  const isHubPinned = isSameHighlight(pinnedHighlight, hubTarget);
  const legGroups = groupPortsByLeg(hub.ports);

  return (
    <section className="flex flex-col gap-2.5 rounded-lg border border-border bg-muted/30 p-3">
      <button
        type="button"
        aria-pressed={isHubPinned}
        onMouseEnter={() => onHoverHighlight(hubTarget)}
        onMouseLeave={() => onHoverHighlight(null)}
        onFocus={() => onHoverHighlight(hubTarget)}
        onBlur={() => onHoverHighlight(null)}
        onClick={() => onTogglePinHighlight(hubTarget)}
        className={cn(
          "-mx-1.5 -mt-1 flex items-center justify-between gap-2 rounded-md px-1.5 py-1 text-left transition-colors hover:bg-accent/60 focus-visible:outline-2 focus-visible:outline-ring",
          isHubActive && "bg-accent/70",
          isHubPinned && "ring-1 ring-primary/50"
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
                  activeHighlight={activeHighlight}
                  pinnedHighlight={pinnedHighlight}
                  onHoverHighlight={onHoverHighlight}
                  onTogglePinHighlight={onTogglePinHighlight}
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
  activeHighlight: HardwareHighlight | null;
  pinnedHighlight: HardwareHighlight | null;
  onHoverHighlight: (highlight: HardwareHighlight | null) => void;
  onTogglePinHighlight: (highlight: HardwareHighlight) => void;
}

export function HubsPanel({
  snapshot,
  activeHighlight,
  pinnedHighlight,
  onHoverHighlight,
  onTogglePinHighlight,
}: HubsPanelProps) {
  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center">
        <Badge variant="secondary">
          {snapshot.mode === "simulated"
            ? m.hubs_mode_simulated()
            : m.hubs_mode_hardware()}
        </Badge>
      </div>

      {HUB_IDS.map((hubId) => (
        <HubCard
          key={hubId}
          hub={snapshot.hubs[hubId]}
          activeHighlight={activeHighlight}
          pinnedHighlight={pinnedHighlight}
          onHoverHighlight={onHoverHighlight}
          onTogglePinHighlight={onTogglePinHighlight}
        />
      ))}
    </div>
  );
}
