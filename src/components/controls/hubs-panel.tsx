import { BatteryIcon, CpuIcon, OctagonXIcon } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Text } from "@/components/ui/text";
import {
  HUB_IDS,
  type ActuatorRole,
  type DualHubSnapshot,
  type HubId,
  type ManagedHubSnapshot,
} from "@/hubs";
import { m } from "@/paraglide/messages";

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

function HubCard({ hub }: { hub: ManagedHubSnapshot }) {
  const isConnected = hub.connectionState === "connected";

  return (
    <section className="flex flex-col gap-2.5 rounded-lg border border-border bg-muted/30 p-3">
      <div className="flex items-center justify-between gap-2">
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
      </div>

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

      <div className="flex flex-col divide-y divide-border/60 rounded-md border border-border/70 bg-background/60">
        {hub.ports.map((port) => {
          const showTarget =
            port.targetAngleDeg !== null &&
            Math.abs(port.targetAngleDeg - port.angleDeg) > 1;
          return (
            <div
              key={port.port}
              className="flex items-center justify-between gap-2 px-2.5 py-1.5"
            >
              <div className="flex items-center gap-2">
                <Text
                  variant="mono"
                  weight="semibold"
                  className="inline-flex size-5 items-center justify-center rounded bg-muted"
                >
                  {port.port}
                </Text>
                <Text variant="caption">
                  {port.legId} {getRoleLabel(port.role)}
                </Text>
              </div>

              <div className="flex items-center gap-2">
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
                  {showTarget
                    ? ` → ${port.targetAngleDeg}${m.common_deg()}`
                    : ""}
                </Text>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

interface HubsPanelProps {
  snapshot: DualHubSnapshot;
  onEmergencyStop: () => void;
}

export function HubsPanel({ snapshot, onEmergencyStop }: HubsPanelProps) {
  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-2">
        <Badge variant="secondary">
          {snapshot.mode === "simulated"
            ? m.hubs_mode_simulated()
            : m.hubs_mode_hardware()}
        </Badge>
        <Button
          variant="destructive"
          size="sm"
          onClick={onEmergencyStop}
          disabled={!snapshot.connected}
        >
          <OctagonXIcon className="size-3.5" />
          {m.pose_emergency_stop()}
        </Button>
      </div>

      {HUB_IDS.map((hubId) => (
        <HubCard key={hubId} hub={snapshot.hubs[hubId]} />
      ))}
    </div>
  );
}
