import { createFileRoute } from "@tanstack/react-router";
import { cn } from "cn";
import { BatteryIcon, CpuIcon, LoaderCircleIcon, PlugIcon } from "lucide-react";
import type { PortName } from "pybricks-direct";
import { useState } from "react";

import { DEFAULT_ROBOT_CONFIG } from "@/assembly";
import { getHomingStatusLabel } from "@/components/hubs/calibration-gauges";
import { HubDisconnectSplitButton } from "@/components/hubs/hub-disconnect-split-button";
import {
  getConnectionStatusLabel,
  getHubTitle,
  getRoleLabel,
  groupPortsByLeg,
} from "@/components/hubs/hub-labels";
import { HubSetupWizard } from "@/components/hubs/hub-setup-wizard";
import { useTransientHighlight } from "@/components/hubs/use-transient-highlight";
import {
  HubConnectionProgress,
  LegPortGroup,
  MotorAngleReadout,
  MotorSizeChip,
  PortBadge,
  PortDeviceStatus,
} from "@/components/hubs/hub-telemetry";
import { PageShell } from "@/components/layout/page-shell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Text } from "@/components/ui/text";
import {
  HUB_IDS,
  getActuatorCalibrationSpec,
  getActuatorMotorSize,
  isSameHardwareHighlight,
  useDualHub,
  type HardwareHighlight,
  type HubId,
  type ManagedHubSnapshot,
  type PortTelemetryState,
} from "@/hubs";
import { m } from "@/paraglide/messages";

// 4-start worm screw moves 4 studs/rev (450° total travel), so 25° is ~0.28 stud (~2.2 mm).
const SLIDER_JOG_STEP_DEG = 25;
const HIP_JOG_STEP_DEG = 50;

export const Route = createFileRoute("/setup")({
  head: () => ({
    meta: [
      {
        title: m.app_page_title({
          page: m.setup_page_title(),
          app: m.app_name(),
        }),
      },
    ],
  }),
  component: SetupPage,
});

interface MotorTestRowProps {
  hubId: HubId;
  hubConnected: boolean;
  port: PortTelemetryState;
  selectedHighlight: HardwareHighlight | null;
  onToggleHighlight: (highlight: HardwareHighlight) => void;
  onHoverHighlight: (highlight: HardwareHighlight | null) => void;
  onPressHighlight: (highlight: HardwareHighlight | null) => void;
  onJog: (port: PortName, deltaDeg: number) => void;
}

function MotorTestRow({
  hubId,
  hubConnected,
  port,
  selectedHighlight,
  onToggleHighlight,
  onHoverHighlight,
  onPressHighlight,
  onJog,
}: MotorTestRowProps) {
  const motorSize = getActuatorMotorSize(port.role);
  const spec = getActuatorCalibrationSpec(
    DEFAULT_ROBOT_CONFIG,
    port.legId,
    port.role
  );
  const isHip = port.role === "hip";
  const jogStepDeg = isHip ? HIP_JOG_STEP_DEG : SLIDER_JOG_STEP_DEG;
  const outwardDeltaDeg = spec.outwardDirection * jogStepDeg;
  const inwardDeltaDeg = -outwardDeltaDeg;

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
      onMouseEnter={() => onHoverHighlight(target)}
      onMouseLeave={() => onHoverHighlight(null)}
      onPointerDown={() => onPressHighlight(target)}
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
        <PortDeviceStatus port={port} />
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
        <div className="flex min-w-16 items-center justify-end gap-1.5">
          <MotorAngleReadout port={port} connected={hubConnected} />
        </div>

        <div className="flex items-center gap-1">
          <Button
            variant="outline"
            size="sm"
            disabled={!hubConnected}
            onClick={() => onJog(port.port, inwardDeltaDeg)}
          >
            {isHip ? m.hubs_jog_tilt_in() : m.hubs_jog_inward()}
          </Button>

          <Button
            variant="outline"
            size="sm"
            disabled={!hubConnected}
            onClick={() => onJog(port.port, outwardDeltaDeg)}
          >
            {isHip ? m.hubs_jog_tilt_out() : m.hubs_jog_outward()}
          </Button>
        </div>
      </div>
    </div>
  );
}

interface HubSetupCardProps {
  hub: ManagedHubSnapshot;
  selectedHighlight: HardwareHighlight | null;
  onToggleHighlight: (highlight: HardwareHighlight) => void;
  onHoverHighlight: (highlight: HardwareHighlight | null) => void;
  onPressHighlight: (highlight: HardwareHighlight | null) => void;
  onConnect: (hubId: HubId) => void;
  onDisconnect: (hubId: HubId) => void;
  onShutdown: (hubId: HubId) => void;
  onJogMotor: (hubId: HubId, port: PortName, deltaDeg: number) => void;
}

function HubSetupCard({
  hub,
  selectedHighlight,
  onToggleHighlight,
  onHoverHighlight,
  onPressHighlight,
  onConnect,
  onDisconnect,
  onShutdown,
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
          onMouseEnter={() => onHoverHighlight(hubTarget)}
          onMouseLeave={() => onHoverHighlight(null)}
          onPointerDown={() => onPressHighlight(hubTarget)}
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
          <HubDisconnectSplitButton
            onDisconnect={() => onDisconnect(hub.id)}
            onShutdown={() => onShutdown(hub.id)}
          />
        ) : (
          <Button
            variant="default"
            size="sm"
            disabled={isBusy}
            onMouseEnter={() => onHoverHighlight(hubTarget)}
            onMouseLeave={() => onHoverHighlight(null)}
            onFocus={() => onHoverHighlight(hubTarget)}
            onBlur={() => onHoverHighlight(null)}
            onPointerDown={() => onPressHighlight(hubTarget)}
            onClick={() => onConnect(hub.id)}
          >
            {isBusy ? (
              <LoaderCircleIcon
                className="size-3.5 animate-spin"
                aria-hidden="true"
              />
            ) : (
              <PlugIcon className="size-3.5" aria-hidden="true" />
            )}
            {m.hubs_connect_button()}
          </Button>
        )}
      </div>

      {isBusy && <HubConnectionProgress flashProgress={hub.flashProgress} />}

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
                onHoverHighlight={onHoverHighlight}
                onPressHighlight={onPressHighlight}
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
  const externalTransientHighlight = useTransientHighlight();

  const handleToggleHighlight = (target: HardwareHighlight) => {
    setSelectedHighlight((prev) =>
      isSameHardwareHighlight(prev, target) ? null : target
    );
  };

  return (
    <PageShell className="gap-6">
      <Text as="h2" variant="title">
        {m.setup_page_title()}
      </Text>

      <HubSetupWizard
        controller={controller}
        snapshot={snapshot}
        externalHoverHighlight={externalTransientHighlight.highlight}
        externalSelectedHighlight={selectedHighlight}
        onClearExternalHighlight={() => {
          setSelectedHighlight(null);
          externalTransientHighlight.clear();
        }}
      />

      <section className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {HUB_IDS.map((hubId) => (
          <HubSetupCard
            key={hubId}
            hub={snapshot.hubs[hubId]}
            selectedHighlight={selectedHighlight}
            onToggleHighlight={handleToggleHighlight}
            onHoverHighlight={externalTransientHighlight.setHovered}
            onPressHighlight={externalTransientHighlight.setPressed}
            onConnect={(id) => {
              void controller.connectHub(id);
            }}
            onDisconnect={(id) => {
              void controller.disconnectHub(id);
            }}
            onShutdown={(id) => {
              void controller.shutdownHub(id);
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
