import {
  ArrowDownIcon,
  ArrowLeftIcon,
  ArrowRightIcon,
  ArrowUpIcon,
  CompassIcon,
  RotateCcwIcon,
  RotateCwIcon,
  SparklesIcon,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { RadioCard, RadioGroup } from "@/components/ui/radio-group";
import { Separator } from "@/components/ui/separator";
import { Text } from "@/components/ui/text";
import type { GaitSnapshot } from "@/hubs";
import { m } from "@/paraglide/messages";
import type { GaitCommand, GaitType, StabilityAnalysis } from "@/robot";

import { AxisSlider } from "./axis-slider";
import { GaitStatusCard } from "./gait-status-card";

interface DirectionPreset {
  readonly id:
    | "forward"
    | "backward"
    | "strafe-left"
    | "strafe-right"
    | "turn-left"
    | "turn-right";
  readonly command: GaitCommand;
}

const DIRECTION_PRESETS: readonly DirectionPreset[] = [
  { id: "forward", command: { vx: 1, vy: 0, yawRate: 0 } },
  { id: "backward", command: { vx: -1, vy: 0, yawRate: 0 } },
  { id: "strafe-left", command: { vx: 0, vy: 1, yawRate: 0 } },
  { id: "strafe-right", command: { vx: 0, vy: -1, yawRate: 0 } },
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
    case "strafe-left":
      return m.gait_dir_strafe_left();
    case "strafe-right":
      return m.gait_dir_strafe_right();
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
    case "strafe-left":
      return <ArrowLeftIcon className="size-4" aria-hidden="true" />;
    case "strafe-right":
      return <ArrowRightIcon className="size-4" aria-hidden="true" />;
    case "turn-left":
      return <RotateCcwIcon className="size-4" aria-hidden="true" />;
    case "turn-right":
      return <RotateCwIcon className="size-4" aria-hidden="true" />;
  }
}

interface GaitPanelProps {
  snapshot: GaitSnapshot;
  selectedCommand: GaitCommand;
  stability: StabilityAnalysis;
  disabled: boolean;
  lockedBySequence?: boolean;
  onSetGaitType: (gaitType: GaitType) => void;
  onSelectDirection: (command: GaitCommand) => void;
  onSetImuLeveling: (enabled: boolean) => void;
  onSetEffectsEnabled: (enabled: boolean) => void;
  onSetSpeedScale: (speedScale: number) => void;
}

export function GaitPanel({
  snapshot,
  selectedCommand,
  stability,
  disabled,
  lockedBySequence = false,
  onSetGaitType,
  onSelectDirection,
  onSetImuLeveling,
  onSetEffectsEnabled,
  onSetSpeedScale,
}: GaitPanelProps) {
  const controlsDisabled = disabled || lockedBySequence;
  const activeCommand = snapshot.active ? snapshot.command : selectedCommand;
  const activeDirectionId =
    DIRECTION_PRESETS.find((preset) =>
      isSameCommand(activeCommand, preset.command)
    )?.id ?? "";

  const handleDirectionChange = (value: string) => {
    const preset = DIRECTION_PRESETS.find((item) => item.id === value);
    if (preset) {
      onSelectDirection(preset.command);
    }
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto p-4">
      {lockedBySequence && (
        <div className="rounded-lg border border-border bg-muted/40 px-3 py-2">
          <Text variant="body" tone="muted">
            {m.sequence_gait_locked_notice()}
          </Text>
        </div>
      )}
      <section className="flex flex-col gap-2">
        <Text variant="eyebrow" tone="default">
          {m.gait_type_heading()}
        </Text>
        <RadioGroup
          aria-label={m.gait_type_heading()}
          className="grid-cols-2"
          value={snapshot.gaitType}
          disabled={controlsDisabled || snapshot.active}
          onValueChange={onSetGaitType}
        >
          <RadioCard value="crawl">
            <span className="truncate">{m.gait_type_crawl()}</span>
          </RadioCard>
          <RadioCard value="trot">
            <span className="truncate">{m.gait_type_trot()}</span>
          </RadioCard>
        </RadioGroup>
      </section>

      <Separator />

      <section className="flex flex-col gap-2">
        <Text variant="eyebrow" tone="default">
          {m.gait_direction_heading()}
        </Text>
        <RadioGroup
          aria-label={m.gait_direction_heading()}
          className="grid-cols-2"
          value={activeDirectionId}
          disabled={controlsDisabled}
          onValueChange={handleDirectionChange}
        >
          {DIRECTION_PRESETS.map((preset) => (
            <RadioCard key={preset.id} value={preset.id}>
              <DirectionIcon id={preset.id} />
              <span className="truncate">{getDirectionLabel(preset.id)}</span>
            </RadioCard>
          ))}
        </RadioGroup>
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
          disabled={controlsDisabled}
          onChange={(percent) => onSetSpeedScale(percent / 100)}
        />
        <Button
          variant="outline"
          size="sm"
          className="w-full justify-between"
          aria-pressed={snapshot.imuLeveling}
          disabled={controlsDisabled}
          onClick={() => onSetImuLeveling(!snapshot.imuLeveling)}
        >
          <span className="inline-flex items-center gap-2">
            <CompassIcon className="size-3.5" aria-hidden="true" />
            {m.gait_imu_leveling_label()}
          </span>
          <Badge variant={snapshot.imuLeveling ? "success" : "secondary"}>
            {snapshot.imuLeveling
              ? m.gait_imu_leveling_on()
              : m.gait_imu_leveling_off()}
          </Badge>
        </Button>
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
            {m.gait_effects_label()}
          </span>
          <Badge variant={snapshot.effectsEnabled ? "success" : "secondary"}>
            {snapshot.effectsEnabled
              ? m.gait_effects_on()
              : m.gait_effects_off()}
          </Badge>
        </Button>
      </section>

      <Separator />

      <section className="flex flex-col gap-2">
        <Text variant="eyebrow" tone="default">
          {m.gait_status_heading()}
        </Text>
        <GaitStatusCard snapshot={snapshot} stability={stability} />
      </section>
    </div>
  );
}
