import { createFileRoute } from "@tanstack/react-router";
import { cn } from "cn";
import {
  BatteryIcon,
  CpuIcon,
  MinusIcon,
  OctagonXIcon,
  PlugIcon,
  PlusIcon,
  UnplugIcon,
} from "lucide-react";
import type { PortName } from "pybricks-direct";
import { useState } from "react";

import { getHomingStatusLabel } from "@/components/hubs/calibration-gauges";
import {
  getConnectionStatusLabel,
  getHubTitle,
  getRoleLabel,
  groupPortsByLeg,
} from "@/components/hubs/hub-labels";
import { HubSetupWizard } from "@/components/hubs/hub-setup-wizard";
import {
  LegPortGroup,
  MotorAngleReadout,
  MotorSizeChip,
  PortBadge,
} from "@/components/hubs/hub-telemetry";
import { PageShell } from "@/components/layout/page-shell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { IconButton } from "@/components/ui/icon-button";
import { Separator } from "@/components/ui/separator";
import { Text } from "@/components/ui/text";
import {
  HUB_IDS,
  getActuatorMotorSize,
  isSameHardwareHighlight,
  useDualHub,
  type HardwareHighlight,
  type HubId,
  type ManagedHubSnapshot,
  type PortTelemetryState,
} from "@/hubs";
import { m } from "@/paraglide/messages";

const JOG_STEP_DEG = 15;

export const Route = createFileRoute("/setup")({
  component: SetupPage,
});

interface MotorTestRowProps {
  hubId: HubId;
  hubConnected: boolean;
  port: PortTelemetryState;
  selectedHighlight: HardwareHighlight | null;
  onToggleHighlight: (highlight: HardwareHighlight) => void;
  onJog: (port: PortName, deltaDeg: number) => void;
}

function MotorTestRow({
  hubId,
  hubConnected,
  port,
  selectedHighlight,
  onToggleHighlight,
  onJog,
}: MotorTestRowProps) {
  const motorSize = getActuatorMotorSize(port.role);
  const unhomedBadgeStatus =
    hubConnected && port.homingStatus && port.homingStatus !== "homed"
      ? port.homingStatus
      : null;
  const target: HardwareHighlight = {
    kind: "port",
    hubId,
    port: port.port,
    legId: port.legId,
    role: port.role,
  };
  const isSelected = isSameHardwareHighlight(selectedHighlight, target);

  return (
    <div
      className={cn(
        "flex flex-wrap items-center justify-between gap-2 px-3 py-2 transition-colors",
        isSelected && "bg-primary/15 ring-1 ring-primary/60 ring-inset"
      )}
    >
      <button
        type="button"
        aria-pressed={isSelected}
        onClick={() => onToggleHighlight(target)}
        className="flex min-w-0 flex-1 items-center gap-2 rounded text-left focus-visible:outline-2 focus-visible:outline-ring"
      >
        <PortBadge port={port.port} />
        <Text variant="body" weight="medium" className="truncate">
          {getRoleLabel(port.role)}
        </Text>
        <MotorSizeChip motorSize={motorSize} />
        {port.deviceMatch === "mismatch" && (
          <Badge variant="destructive">{m.hubs_port_mismatch()}</Badge>
        )}
        {port.deviceMatch === "missing" && (
          <Badge variant="destructive">{m.hubs_port_missing()}</Badge>
        )}
        {unhomedBadgeStatus && (
          <Badge
            variant={
              unhomedBadgeStatus === "error" ? "destructive" : "secondary"
            }
          >
            {getHomingStatusLabel(unhomedBadgeStatus)}
          </Badge>
        )}
        {port.stalled && (
          <Badge variant="destructive">{m.hubs_port_stalled()}</Badge>
        )}
      </button>

      <div className="flex shrink-0 items-center gap-2">
        <div className="flex min-w-20 items-center justify-end gap-1.5">
          <MotorAngleReadout port={port} connected={hubConnected} />
        </div>

        <div className="flex items-center gap-1">
          <IconButton
            variant="outline"
            disabled={!hubConnected}
            label={m.hubs_jog_negative({ degrees: JOG_STEP_DEG })}
            onClick={() => onJog(port.port, -JOG_STEP_DEG)}
          >
            <MinusIcon className="size-3.5" />
          </IconButton>

          <IconButton
            variant="outline"
            disabled={!hubConnected}
            label={m.hubs_jog_positive({ degrees: JOG_STEP_DEG })}
            onClick={() => onJog(port.port, JOG_STEP_DEG)}
          >
            <PlusIcon className="size-3.5" />
          </IconButton>
        </div>
      </div>
    </div>
  );
}

interface HubSetupCardProps {
  hub: ManagedHubSnapshot;
  selectedHighlight: HardwareHighlight | null;
  onToggleHighlight: (highlight: HardwareHighlight) => void;
  onConnect: (hubId: HubId) => void;
  onDisconnect: (hubId: HubId) => void;
  onJogMotor: (hubId: HubId, port: PortName, deltaDeg: number) => void;
}

function HubSetupCard({
  hub,
  selectedHighlight,
  onToggleHighlight,
  onConnect,
  onDisconnect,
  onJogMotor,
}: HubSetupCardProps) {
  const isConnected = hub.connectionState === "connected";
  const isBusy =
    hub.connectionState === "connecting" || hub.connectionState === "flashing";
  const legGroups = groupPortsByLeg(hub.ports);
  const hubTarget: HardwareHighlight = { kind: "hub", hubId: hub.id };
  const isHubSelected = isSameHardwareHighlight(selectedHighlight, hubTarget);

  return (
    <section className="flex flex-col gap-4 rounded-lg border border-border bg-card p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          aria-pressed={isHubSelected}
          onClick={() => onToggleHighlight(hubTarget)}
          className={cn(
            "-mx-1.5 flex items-center gap-2 rounded-md px-1.5 py-1 text-left transition-colors hover:bg-foreground/10 focus-visible:outline-2 focus-visible:outline-ring",
            isHubSelected && "bg-primary/15 ring-1 ring-primary/60"
          )}
        >
          <CpuIcon
            className="size-4 text-muted-foreground"
            aria-hidden="true"
          />
          <Text as="h3" variant="heading">
            {getHubTitle(hub.id)}
          </Text>
          <Badge variant={isConnected ? "success" : "secondary"}>
            {getConnectionStatusLabel(hub.connectionState)}
          </Badge>
        </button>

        {isConnected ? (
          <Button
            variant="outline"
            size="sm"
            onClick={() => onDisconnect(hub.id)}
          >
            <UnplugIcon className="size-3.5" />
            {m.hubs_disconnect_button()}
          </Button>
        ) : (
          <Button
            variant="default"
            size="sm"
            disabled={isBusy}
            onClick={() => onConnect(hub.id)}
          >
            <PlugIcon className="size-3.5" />
            {m.hubs_connect_button()}
          </Button>
        )}
      </div>

      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-1.5">
          <BatteryIcon
            className="size-4 text-muted-foreground"
            aria-hidden="true"
          />
          <Text variant="mono">
            {hub.battery
              ? m.hubs_battery_value({ percent: hub.battery.percentage })
              : m.hubs_not_available()}
          </Text>
        </div>
        <Text variant="mono">
          {hub.imu
            ? m.hubs_imu_value({
                pitch: Math.round(hub.imu.pitch),
                roll: Math.round(hub.imu.roll),
              })
            : m.hubs_not_available()}
        </Text>
      </div>

      <Separator />

      <div className="flex flex-col gap-4">
        {legGroups.map((group) => (
          <LegPortGroup key={group.legId} legId={group.legId}>
            {group.ports.map((port) => (
              <MotorTestRow
                key={port.port}
                hubId={hub.id}
                hubConnected={isConnected}
                port={port}
                selectedHighlight={selectedHighlight}
                onToggleHighlight={onToggleHighlight}
                onJog={(portName, deltaDeg) =>
                  onJogMotor(hub.id, portName, deltaDeg)
                }
              />
            ))}
          </LegPortGroup>
        ))}
      </div>
    </section>
  );
}

function SetupPage() {
  const { controller, snapshot } = useDualHub();
  const [selectedHighlight, setSelectedHighlight] =
    useState<HardwareHighlight | null>(null);

  const handleToggleHighlight = (target: HardwareHighlight) => {
    setSelectedHighlight((prev) =>
      isSameHardwareHighlight(prev, target) ? null : target
    );
  };

  return (
    <PageShell className="gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <Text as="h2" variant="title">
          {m.setup_page_title()}
        </Text>

        <Button
          variant="destructive"
          size="sm"
          disabled={snapshot.connectedHubCount === 0}
          onClick={() => controller.emergencyStop()}
        >
          <OctagonXIcon className="size-4" />
          {m.controls_emergency_stop()}
        </Button>
      </div>

      <HubSetupWizard
        controller={controller}
        snapshot={snapshot}
        externalHighlight={selectedHighlight}
        onClearExternalHighlight={() => setSelectedHighlight(null)}
      />

      <section className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {HUB_IDS.map((hubId) => (
          <HubSetupCard
            key={hubId}
            hub={snapshot.hubs[hubId]}
            selectedHighlight={selectedHighlight}
            onToggleHighlight={handleToggleHighlight}
            onConnect={(id) => {
              void controller.connectHub(id);
            }}
            onDisconnect={(id) => {
              void controller.disconnectHub(id);
            }}
            onJogMotor={(id, port, deltaDeg) => {
              controller.jogMotor(id, port, deltaDeg);
            }}
          />
        ))}
      </section>
    </PageShell>
  );
}
