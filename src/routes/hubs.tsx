import { createFileRoute } from "@tanstack/react-router";
import {
  BatteryIcon,
  CpuIcon,
  MinusIcon,
  OctagonXIcon,
  PlugIcon,
  PlusIcon,
  RotateCcwIcon,
  UnplugIcon,
} from "lucide-react";
import type { PortName } from "pybricks-direct";

import {
  getConnectionStatusLabel,
  getHubTitle,
  getLegLabel,
  getMotorSizeLabel,
  getRoleLabel,
  groupPortsByLeg,
} from "@/components/hubs/hub-labels";
import { AppHeader } from "@/components/layout/app-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Text } from "@/components/ui/text";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  HUB_IDS,
  getActuatorMotorSize,
  useDualHub,
  type HubId,
  type ManagedHubSnapshot,
  type PortTelemetryState,
} from "@/hubs";
import { m } from "@/paraglide/messages";

const JOG_STEP_DEG = 15;

export const Route = createFileRoute("/hubs")({
  component: HubsPage,
});

interface MotorTestRowProps {
  hubConnected: boolean;
  port: PortTelemetryState;
  onJog: (port: PortName, deltaDeg: number) => void;
  onZero: (port: PortName) => void;
}

function MotorTestRow({
  hubConnected,
  port,
  onJog,
  onZero,
}: MotorTestRowProps) {
  const motorSize = getActuatorMotorSize(port.role);
  const showTarget =
    port.targetAngleDeg !== null &&
    Math.abs(port.targetAngleDeg - port.angleDeg) > 1;

  // TODO: Compare port.deviceName against expected motorSize and show a
  // mismatch badge when a different motor type or no motor is detected.
  // TODO: Add per-motor direction invert toggle and mechanical limit calibration.

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
      <div className="flex min-w-0 items-center gap-2">
        <Text
          variant="mono"
          weight="semibold"
          className="inline-flex size-6 shrink-0 items-center justify-center rounded bg-muted"
        >
          {port.port}
        </Text>
        <Text variant="body" weight="medium" className="truncate">
          {getRoleLabel(port.role)}
        </Text>
        <Text
          variant="caption"
          className="shrink-0 rounded bg-muted/70 px-1.5 py-0.5"
        >
          {getMotorSizeLabel(motorSize)}
        </Text>
        {port.stalled && (
          <Badge variant="destructive">{m.hubs_port_stalled()}</Badge>
        )}
      </div>

      <div className="flex shrink-0 items-center gap-2">
        <div className="flex min-w-20 items-center justify-end gap-1.5">
          {!port.stalled && Math.abs(port.speedDegPerSec) >= 1 && (
            <Text variant="mono" tone="primary">
              {Math.round(port.speedDegPerSec)}
              {m.common_deg_per_sec()}
            </Text>
          )}
          <Text variant="mono">
            {hubConnected
              ? `${Math.round(port.angleDeg)}${m.common_deg()}${
                  showTarget ? ` → ${port.targetAngleDeg}${m.common_deg()}` : ""
                }`
              : m.hubs_not_available()}
          </Text>
        </div>

        <div className="flex items-center gap-1">
          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  variant="outline"
                  size="icon-sm"
                  disabled={!hubConnected}
                  aria-label={m.hubs_jog_negative({ degrees: JOG_STEP_DEG })}
                  onClick={() => onJog(port.port, -JOG_STEP_DEG)}
                />
              }
            >
              <MinusIcon className="size-3.5" />
            </TooltipTrigger>
            <TooltipContent side="bottom" align="center">
              {m.hubs_jog_negative({ degrees: JOG_STEP_DEG })}
            </TooltipContent>
          </Tooltip>

          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  variant="outline"
                  size="icon-sm"
                  disabled={!hubConnected}
                  aria-label={m.hubs_jog_positive({ degrees: JOG_STEP_DEG })}
                  onClick={() => onJog(port.port, JOG_STEP_DEG)}
                />
              }
            >
              <PlusIcon className="size-3.5" />
            </TooltipTrigger>
            <TooltipContent side="bottom" align="center">
              {m.hubs_jog_positive({ degrees: JOG_STEP_DEG })}
            </TooltipContent>
          </Tooltip>

          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  variant="outline"
                  size="sm"
                  disabled={!hubConnected}
                  onClick={() => onZero(port.port)}
                />
              }
            >
              <RotateCcwIcon className="size-3.5" />
              {m.hubs_zero_button()}
            </TooltipTrigger>
            <TooltipContent side="bottom" align="end">
              {m.hubs_zero_tooltip()}
            </TooltipContent>
          </Tooltip>
        </div>
      </div>
    </div>
  );
}

interface HubSetupCardProps {
  hub: ManagedHubSnapshot;
  onConnect: (hubId: HubId) => void;
  onDisconnect: (hubId: HubId) => void;
  onJogMotor: (hubId: HubId, port: PortName, deltaDeg: number) => void;
  onZeroMotor: (hubId: HubId, port: PortName) => void;
}

function HubSetupCard({
  hub,
  onConnect,
  onDisconnect,
  onJogMotor,
  onZeroMotor,
}: HubSetupCardProps) {
  const isConnected = hub.connectionState === "connected";
  const isBusy =
    hub.connectionState === "connecting" || hub.connectionState === "flashing";
  const legGroups = groupPortsByLeg(hub.ports);

  return (
    <section className="flex flex-col gap-4 rounded-lg border border-border bg-card p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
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
        </div>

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
          <div key={group.legId} className="flex flex-col gap-1.5">
            <Text variant="label" tone="muted">
              {getLegLabel(group.legId)}
            </Text>
            <div className="flex flex-col divide-y divide-border/60 overflow-hidden rounded-md border border-border/70 bg-background/60">
              {group.ports.map((port) => (
                <MotorTestRow
                  key={port.port}
                  hubConnected={isConnected}
                  port={port}
                  onJog={(portName, deltaDeg) =>
                    onJogMotor(hub.id, portName, deltaDeg)
                  }
                  onZero={(portName) => onZeroMotor(hub.id, portName)}
                />
              ))}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

function HubsPage() {
  const { controller, snapshot } = useDualHub();

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <AppHeader />

      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-6 py-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <Text as="h2" variant="title">
            {m.hubs_page_title()}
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

        <section className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {HUB_IDS.map((hubId) => (
            <HubSetupCard
              key={hubId}
              hub={snapshot.hubs[hubId]}
              onConnect={(id) => {
                void controller.connectHub(id);
              }}
              onDisconnect={(id) => {
                void controller.disconnectHub(id);
              }}
              onJogMotor={(id, port, deltaDeg) => {
                controller.jogMotor(id, port, deltaDeg);
              }}
              onZeroMotor={(id, port) => {
                void controller.resetMotorAngle(id, port, 0);
              }}
            />
          ))}
        </section>
      </main>
    </div>
  );
}
