import { RepeatIcon, SparklesIcon, SquareIcon } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Text } from "@/components/ui/text";
import type { SequenceFaultReason, SequenceSnapshot } from "@/hubs";
import { m } from "@/paraglide/messages";
import {
  SEQUENCE_GROUPS,
  type SequenceGroupId,
  type SequenceId,
  type StabilityAnalysis,
} from "@/robot";

import { AxisSlider } from "./axis-slider";
import { StatusCard, type StatusSetting } from "./status-card";

function getSequenceGroupLabel(groupId: SequenceGroupId): string {
  switch (groupId) {
    case "greetings":
      return m.sequence_group_greetings();
    case "moves":
      return m.sequence_group_moves();
    case "idle":
      return m.sequence_group_idle();
  }
}

export function getSequenceLabel(id: SequenceId): string {
  switch (id) {
    case "wave":
      return m.sequence_item_wave();
    case "play-bow":
      return m.sequence_item_play_bow();
    case "nod-yes":
      return m.sequence_item_nod_yes();
    case "shake-no":
      return m.sequence_item_shake_no();
    case "stretch":
      return m.sequence_item_stretch();
    case "push-ups":
      return m.sequence_item_push_ups();
    case "wiggle":
      return m.sequence_item_wiggle();
    case "circle-sway":
      return m.sequence_item_circle_sway();
    case "breathing":
      return m.sequence_item_breathing();
    case "look-around":
      return m.sequence_item_look_around();
  }
}

function getFaultMessage(fault: SequenceFaultReason): string {
  switch (fault) {
    case "stall":
      return m.sequence_fault_stall();
    case "unreachable":
      return m.sequence_fault_unreachable();
  }
}

export interface SequenceStatusCardProps {
  snapshot: SequenceSnapshot;
  stability: StabilityAnalysis;
  selectedSequenceId?: SequenceId;
  showSettings?: boolean;
}

export function SequenceStatusCard({
  snapshot,
  stability,
  selectedSequenceId,
  showSettings = false,
}: SequenceStatusCardProps) {
  const statusText = snapshot.stopping
    ? m.sequence_status_stopping()
    : snapshot.active && snapshot.sequenceId
      ? m.sequence_step_progress({
          name: getSequenceLabel(snapshot.sequenceId),
          step: snapshot.stepIndex + 1,
          total: snapshot.totalSteps,
        })
      : m.sequence_status_idle();

  const speedPercent = Math.round(snapshot.speedScale * 100);
  const settings: StatusSetting[] = [];
  if (showSettings) {
    if (selectedSequenceId) {
      settings.push({
        label: m.controls_status_sequence(),
        value: getSequenceLabel(selectedSequenceId),
      });
    }
    settings.push({
      label: m.sequence_speed_label(),
      value: m.controls_status_speed_value({ percent: speedPercent }),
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

interface SequencePanelProps {
  snapshot: SequenceSnapshot;
  stability: StabilityAnalysis;
  disabled: boolean;
  lockedByGait?: boolean;
  onStartSequence: (id: SequenceId) => void;
  onStopSequence: () => void;
  onSetSpeedScale: (speedScale: number) => void;
  onSetEffectsEnabled: (enabled: boolean) => void;
}

export function SequencePanel({
  snapshot,
  stability,
  disabled,
  lockedByGait = false,
  onStartSequence,
  onStopSequence,
  onSetSpeedScale,
  onSetEffectsEnabled,
}: SequencePanelProps) {
  const controlsDisabled = disabled || lockedByGait;

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto p-4">
      {lockedByGait && (
        <div className="rounded-lg border border-border bg-muted/40 px-3 py-2">
          <Text variant="body" tone="muted">
            {m.sequence_locked_by_gait_notice()}
          </Text>
        </div>
      )}

      <section className="flex flex-col gap-2.5">
        <Text variant="eyebrow" tone="default">
          {m.sequence_presets_heading()}
        </Text>
        <div className="flex flex-col gap-3">
          {SEQUENCE_GROUPS.map((group) => (
            <div key={group.id} className="flex flex-col gap-1.5">
              <Text variant="label" tone="muted">
                {getSequenceGroupLabel(group.id)}
              </Text>
              <div className="grid grid-cols-2 gap-1.5">
                {group.sequences.map((sequence) => {
                  const isActive =
                    snapshot.active && snapshot.sequenceId === sequence.id;
                  const isStoppingActive = isActive && snapshot.stopping;
                  return (
                    <Button
                      key={sequence.id}
                      variant="outline"
                      size="sm"
                      disabled={controlsDisabled || isStoppingActive}
                      aria-pressed={isActive}
                      onClick={() =>
                        isActive
                          ? onStopSequence()
                          : onStartSequence(sequence.id)
                      }
                    >
                      <span className="truncate">
                        {getSequenceLabel(sequence.id)}
                      </span>
                      {isActive ? (
                        <SquareIcon
                          className="size-3 shrink-0 fill-current"
                          aria-hidden="true"
                        />
                      ) : (
                        sequence.loop && (
                          <RepeatIcon
                            className="size-3 shrink-0 text-muted-foreground"
                            aria-hidden="true"
                          />
                        )
                      )}
                    </Button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </section>

      <Separator />

      <section className="flex flex-col gap-3">
        <AxisSlider
          label={m.sequence_speed_label()}
          value={Math.round(snapshot.speedScale * 100)}
          min={20}
          max={100}
          step={5}
          precision={0}
          unit={m.sequence_speed_unit()}
          defaultValue={100}
          disabled={controlsDisabled}
          onChange={(percent) => onSetSpeedScale(percent / 100)}
        />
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
            {m.sequence_effects_label()}
          </span>
          <Badge variant={snapshot.effectsEnabled ? "success" : "secondary"}>
            {snapshot.effectsEnabled
              ? m.sequence_effects_on()
              : m.sequence_effects_off()}
          </Badge>
        </Button>
      </section>

      <Separator />

      <section className="flex flex-col gap-2">
        <Text variant="eyebrow" tone="default">
          {m.sequence_status_heading()}
        </Text>
        <SequenceStatusCard snapshot={snapshot} stability={stability} />
      </section>
    </div>
  );
}
