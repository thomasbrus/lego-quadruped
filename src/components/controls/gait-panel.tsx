import {
  ArrowDownIcon,
  ArrowUpIcon,
  RotateCcwIcon,
  RotateCwIcon,
  SquareIcon,
  StepForwardIcon,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Text } from "@/components/ui/text";
import type {
  GaitExecutionMode,
  GaitFaultReason,
  GaitPhase,
  GaitSnapshot,
} from "@/hubs";
import { m } from "@/paraglide/messages";
import type {
  GaitCommand,
  LegId,
  StabilityAnalysis,
  StabilityStatus,
} from "@/robot";

import { AxisSlider } from "./axis-slider";

interface DirectionPreset {
  readonly id: "forward" | "backward" | "turn-left" | "turn-right";
  readonly command: GaitCommand;
}

const DIRECTION_PRESETS: readonly DirectionPreset[] = [
  { id: "forward", command: { vx: 1, vy: 0, yawRate: 0 } },
  { id: "backward", command: { vx: -1, vy: 0, yawRate: 0 } },
  { id: "turn-left", command: { vx: 0, vy: 0, yawRate: 1 } },
  { id: "turn-right", command: { vx: 0, vy: 0, yawRate: -1 } },
];

function isSameCommand(a: GaitCommand, b: GaitCommand): boolean {
  return (
    Math.abs(a.vx - b.vx) < 1e-4 &&
    Math.abs(a.vy - b.vy) < 1e-4 &&
    Math.abs(a.yawRate - b.yawRate) < 1e-4
  );
}

function getDirectionLabel(id: DirectionPreset["id"]): string {
  switch (id) {
    case "forward":
      return m.gait_dir_forward();
    case "backward":
      return m.gait_dir_backward();
    case "turn-left":
      return m.gait_dir_turn_left();
    case "turn-right":
      return m.gait_dir_turn_right();
  }
}

function DirectionIcon({ id }: { id: DirectionPreset["id"] }) {
  switch (id) {
    case "forward":
      return <ArrowUpIcon className="size-4" aria-hidden="true" />;
    case "backward":
      return <ArrowDownIcon className="size-4" aria-hidden="true" />;
    case "turn-left":
      return <RotateCcwIcon className="size-4" aria-hidden="true" />;
    case "turn-right":
      return <RotateCwIcon className="size-4" aria-hidden="true" />;
  }
}

function getPhaseLabel(
  phase: GaitPhase,
  activeLeg: LegId | null,
  stopping: boolean
): string {
  if (stopping && phase !== "idle") {
    return m.gait_status_stopping();
  }
  const leg = activeLeg ?? "FL";
  switch (phase) {
    case "idle":
      return m.gait_status_idle();
    case "shift":
      return m.gait_phase_shift({ leg });
    case "lift":
      return m.gait_phase_lift({ leg });
    case "swing":
      return m.gait_phase_swing({ leg });
    case "place":
      return m.gait_phase_place({ leg });
    case "advance":
      return m.gait_phase_advance();
  }
}

function getFaultMessage(fault: GaitFaultReason): string {
  switch (fault) {
    case "tilt":
      return m.gait_fault_tilt();
    case "stall":
      return m.gait_fault_stall();
    case "unreachable":
      return m.gait_fault_unreachable();
  }
}

function getStabilityLabel(status: StabilityStatus): string {
  switch (status) {
    case "stable":
      return m.viewport_stability_stable();
    case "marginal":
      return m.viewport_stability_marginal();
    case "unstable":
      return m.viewport_stability_unstable();
  }
}

function getStabilityVariant(
  status: StabilityStatus
): "success" | "secondary" | "destructive" {
  switch (status) {
    case "stable":
      return "success";
    case "marginal":
      return "secondary";
    case "unstable":
      return "destructive";
  }
}

interface GaitPanelProps {
  snapshot: GaitSnapshot;
  stability: StabilityAnalysis;
  disabled: boolean;
  onSelectDirection: (command: GaitCommand) => void;
  onSetExecutionMode: (mode: GaitExecutionMode) => void;
  onSetSpeedScale: (speedScale: number) => void;
  onNextPhase: () => void;
  onRequestStop: () => void;
}

export function GaitPanel({
  snapshot,
  stability,
  disabled,
  onSelectDirection,
  onSetExecutionMode,
  onSetSpeedScale,
  onNextPhase,
  onRequestStop,
}: GaitPanelProps) {
  const isStepMode = snapshot.executionMode === "step";
  const formattedMargin = Number.isFinite(stability.marginStuds)
    ? stability.marginStuds.toFixed(1)
    : "—";

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto p-4">
        <section className="flex flex-col gap-2">
          <Text variant="eyebrow" tone="default">
            {m.gait_type_heading()}
          </Text>
          <Button
            variant="secondary"
            size="sm"
            aria-pressed="true"
            className="w-full justify-start"
            disabled={disabled}
          >
            {m.gait_type_crawl()}
          </Button>
        </section>

        <Separator />

        <section className="flex flex-col gap-2">
          <Text variant="eyebrow" tone="default">
            {m.gait_direction_heading()}
          </Text>
          <div className="grid grid-cols-2 gap-1.5">
            {DIRECTION_PRESETS.map((preset) => {
              const isSelected =
                snapshot.active &&
                !snapshot.stopping &&
                isSameCommand(snapshot.command, preset.command);
              return (
                <Button
                  key={preset.id}
                  variant={isSelected ? "default" : "outline"}
                  size="lg"
                  disabled={disabled}
                  aria-pressed={isSelected}
                  onClick={() => onSelectDirection(preset.command)}
                >
                  <DirectionIcon id={preset.id} />
                  {getDirectionLabel(preset.id)}
                </Button>
              );
            })}
          </div>
        </section>

        <Separator />

        <section className="flex flex-col gap-2">
          <Text variant="eyebrow" tone="default">
            {m.gait_mode_heading()}
          </Text>
          <div className="grid grid-cols-2 gap-1.5">
            <Button
              variant={
                snapshot.executionMode === "continuous"
                  ? "secondary"
                  : "outline"
              }
              size="sm"
              disabled={disabled}
              aria-pressed={snapshot.executionMode === "continuous"}
              onClick={() => onSetExecutionMode("continuous")}
            >
              {m.gait_mode_continuous()}
            </Button>
            <Button
              variant={
                snapshot.executionMode === "step" ? "secondary" : "outline"
              }
              size="sm"
              disabled={disabled}
              aria-pressed={snapshot.executionMode === "step"}
              onClick={() => onSetExecutionMode("step")}
            >
              {m.gait_mode_step()}
            </Button>
          </div>
        </section>

        <Separator />

        <section className="flex flex-col gap-3">
          <AxisSlider
            label={m.gait_speed_label()}
            value={Math.round(snapshot.speedScale * 100)}
            min={20}
            max={100}
            step={5}
            precision={0}
            unit={m.gait_speed_unit()}
            defaultValue={60}
            disabled={disabled}
            onChange={(percent) => onSetSpeedScale(percent / 100)}
          />
        </section>

        <Separator />

        <section className="flex flex-col gap-2">
          <Text variant="eyebrow" tone="default">
            {m.gait_status_heading()}
          </Text>
          <div className="flex flex-col gap-2 rounded-lg border border-border bg-muted/30 p-3">
            <div className="flex items-center justify-between gap-2">
              <Text variant="label">
                {getPhaseLabel(
                  snapshot.phase,
                  snapshot.activeLeg,
                  snapshot.stopping
                )}
              </Text>
              <Badge variant={getStabilityVariant(stability.status)}>
                {getStabilityLabel(stability.status)}
              </Badge>
            </div>
            <Text variant="mono">
              {m.viewport_stability_margin({ margin: formattedMargin })}
            </Text>
            {snapshot.fault && (
              <Text variant="body" tone="destructive">
                {getFaultMessage(snapshot.fault)}
              </Text>
            )}
          </div>
        </section>
      </div>

      {(snapshot.active || isStepMode) && (
        <div className="shrink-0 border-t border-border px-4 py-3">
          <div className="flex items-center gap-2">
            {isStepMode && (
              <Button
                variant="default"
                size="lg"
                className="flex-1"
                disabled={
                  disabled ||
                  snapshot.stopping ||
                  (snapshot.active && !snapshot.awaitingStep)
                }
                onClick={onNextPhase}
              >
                <StepForwardIcon className="size-4" aria-hidden="true" />
                {m.gait_next_phase_button()}
              </Button>
            )}
            {snapshot.active && (
              <Button
                variant="secondary"
                size="lg"
                className={isStepMode ? undefined : "w-full"}
                disabled={disabled || snapshot.stopping}
                onClick={onRequestStop}
              >
                <SquareIcon className="size-4" aria-hidden="true" />
                {snapshot.stopping
                  ? m.gait_stopping_button()
                  : m.gait_stop_button()}
              </Button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
