import { createFileRoute } from "@tanstack/react-router";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Text } from "@/components/ui/text";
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
}

function MotorTestRow({ hubConnected, port, onJog }: MotorTestRowProps) {
  const motorSize = getActuatorMotorSize(port.role);
  const unhomedBadgeStatus =
    hubConnected && port.homingStatus && port.homingStatus !== "homed"
      ? port.homingStatus
      : null;

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
      <div className="flex min-w-0 items-center gap-2">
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
      </div>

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
  onConnect: (hubId: HubId) => void;
  onDisconnect: (hubId: HubId) => void;
  onJogMotor: (hubId: HubId, port: PortName, deltaDeg: number) => void;
}

function HubSetupCard({
  hub,
  onConnect,
  onDisconnect,
  onJogMotor,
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
          <LegPortGroup key={group.legId} legId={group.legId}>
            {group.ports.map((port) => (
              <MotorTestRow
                key={port.port}
                hubConnected={isConnected}
                port={port}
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

function HubsPage() {
  const { controller, snapshot } = useDualHub();

  return (
    <PageShell className="gap-6">
      <Tabs defaultValue="setup" className="flex flex-col gap-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-4">
            <Text as="h2" variant="title">
              {m.hubs_page_title()}
            </Text>

            <TabsList>
              <TabsTrigger value="setup">{m.hubs_tab_setup()}</TabsTrigger>
              <TabsTrigger value="diagnostics">
                {m.hubs_tab_diagnostics()}
              </TabsTrigger>
            </TabsList>
          </div>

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

        <TabsContent value="setup" className="data-hidden:hidden">
          <HubSetupWizard controller={controller} snapshot={snapshot} />
        </TabsContent>

        <TabsContent value="diagnostics" className="data-hidden:hidden">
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
              />
            ))}
          </section>
        </TabsContent>
      </Tabs>
    </PageShell>
  );
}
