import { CompassIcon, CrosshairIcon, SparklesIcon } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Text } from "@/components/ui/text";
import type { BalanceFaultReason, BalanceSnapshot } from "@/hubs";
import { m } from "@/paraglide/messages";
import {
  computeStandingHeightRange,
  type RobotConfig,
  type StabilityAnalysis,
} from "@/robot";

import { AxisSlider } from "./axis-slider";
import { StatusCard, type StatusSetting } from "./status-card";

function getFaultMessage(fault: BalanceFaultReason): string {
  switch (fault) {
    case "stall":
      return m.balance_fault_stall();
    case "unreachable":
      return m.balance_fault_unreachable();
  }
}

export interface BalanceStatusCardProps {
  snapshot: BalanceSnapshot;
  stability: StabilityAnalysis;
  showSettings?: boolean;
}

export function BalanceStatusCard({
  snapshot,
  stability,
  showSettings = false,
}: BalanceStatusCardProps) {
  const statusText = snapshot.active
    ? m.balance_status_active()
    : m.balance_status_idle();

  const settings: StatusSetting[] = [];
  if (snapshot.measuredImu) {
    settings.push({
      label: m.balance_status_tilt(),
      value: m.hubs_imu_value({
        pitch: Math.round(snapshot.measuredImu.pitchDeg),
        roll: Math.round(snapshot.measuredImu.rollDeg),
      }),
      numeric: true,
    });
  }
  if (
    snapshot.active &&
    (Math.abs(snapshot.estimatedSurfaceTilt.pitchDeg) >= 0.5 ||
      Math.abs(snapshot.estimatedSurfaceTilt.rollDeg) >= 0.5)
  ) {
    settings.push({
      label: m.balance_status_surface(),
      value: m.hubs_imu_value({
        pitch: Math.round(snapshot.estimatedSurfaceTilt.pitchDeg),
        roll: Math.round(snapshot.estimatedSurfaceTilt.rollDeg),
      }),
      numeric: true,
    });
  }
  if (Number.isFinite(stability.marginStuds)) {
    settings.push({
      label: m.balance_status_margin(),
      value: m.balance_status_margin_value({
        studs: stability.marginStuds.toFixed(1),
      }),
      numeric: true,
    });
  }
  if (showSettings) {
    settings.push({
      label: m.controls_speed_label(),
      value: m.controls_status_speed_value({
        percent: Math.round(snapshot.speedScale * 100),
      }),
      numeric: true,
    });
  }

  return (
    <StatusCard
      statusText={statusText}
      stability={stability.status}
      settings={settings}
      fault={snapshot.fault ? getFaultMessage(snapshot.fault) : null}
    />
  );
}

interface BalancePanelProps {
  config: RobotConfig;
  snapshot: BalanceSnapshot;
  stability: StabilityAnalysis;
  disabled: boolean;
  lockedByGait?: boolean;
  lockedBySequence?: boolean;
  onSetLevelChassis: (enabled: boolean) => void;
  onSetShiftCom: (enabled: boolean) => void;
  onSetTargetHeight: (height: number) => void;
  onSetEffectsEnabled: (enabled: boolean) => void;
}

export function BalancePanel({
  config,
  snapshot,
  stability,
  disabled,
  lockedByGait = false,
  lockedBySequence = false,
  onSetLevelChassis,
  onSetShiftCom,
  onSetTargetHeight,
  onSetEffectsEnabled,
}: BalancePanelProps) {
  const controlsDisabled = disabled || lockedByGait || lockedBySequence;
  const heightRange = computeStandingHeightRange(config);

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto p-4">
      {(lockedByGait || lockedBySequence) && (
        <div className="rounded-lg border border-border bg-muted/40 px-3 py-2">
          <Text variant="body" tone="muted">
            {lockedByGait
              ? m.balance_locked_by_gait_notice()
              : m.balance_locked_by_sequence_notice()}
          </Text>
        </div>
      )}

      <section className="flex flex-col gap-2.5">
        <Text variant="eyebrow" tone="default">
          {m.balance_strategy_heading()}
        </Text>
        <Button
          variant="outline"
          size="sm"
          className="w-full justify-between"
          aria-pressed={snapshot.levelChassis}
          disabled={controlsDisabled}
          onClick={() => onSetLevelChassis(!snapshot.levelChassis)}
        >
          <span className="inline-flex items-center gap-2">
            <CompassIcon className="size-3.5" aria-hidden="true" />
            {m.balance_level_chassis_label()}
          </span>
          <Badge variant={snapshot.levelChassis ? "success" : "secondary"}>
            {snapshot.levelChassis ? m.balance_on() : m.balance_off()}
          </Badge>
        </Button>
        <Button
          variant="outline"
          size="sm"
          className="w-full justify-between"
          aria-pressed={snapshot.shiftCom}
          disabled={controlsDisabled}
          onClick={() => onSetShiftCom(!snapshot.shiftCom)}
        >
          <span className="inline-flex items-center gap-2">
            <CrosshairIcon className="size-3.5" aria-hidden="true" />
            {m.balance_shift_com_label()}
          </span>
          <Badge variant={snapshot.shiftCom ? "success" : "secondary"}>
            {snapshot.shiftCom ? m.balance_on() : m.balance_off()}
          </Badge>
        </Button>
      </section>

      <Separator />

      <section className="flex flex-col gap-3">
        <Text variant="eyebrow" tone="default">
          {m.balance_height_heading()}
        </Text>
        <AxisSlider
          label={m.balance_height_label()}
          value={snapshot.targetHeight}
          min={heightRange.min}
          max={heightRange.max}
          step={0.05}
          unit={m.common_studs()}
          defaultValue={config.body.nominalHeight}
          disabled={controlsDisabled}
          onChange={onSetTargetHeight}
        />
      </section>

      <Separator />

      <section className="flex flex-col gap-3">
        <Button
          variant="outline"
          size="sm"
          className="w-full justify-between"
          aria-pressed={snapshot.effectsEnabled}
          disabled={controlsDisabled}
          onClick={() => onSetEffectsEnabled(!snapshot.effectsEnabled)}
        >
          <span className="inline-flex items-center gap-2">
            <SparklesIcon className="size-3.5" aria-hidden="true" />
            {m.balance_effects_label()}
          </span>
          <Badge variant={snapshot.effectsEnabled ? "success" : "secondary"}>
            {snapshot.effectsEnabled ? m.balance_on() : m.balance_off()}
          </Badge>
        </Button>
      </section>

      <Separator />

      <section className="flex flex-col gap-2">
        <Text variant="eyebrow" tone="default">
          {m.balance_status_heading()}
        </Text>
        <BalanceStatusCard snapshot={snapshot} stability={stability} />
      </section>
    </div>
  );
}
