import { cn } from "cn";
import { CheckIcon, OctagonXIcon, RotateCcwIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Text } from "@/components/ui/text";
import { m } from "@/paraglide/messages";
import {
  BODY_POSE_PRESET_GROUPS,
  computeStandingHeightRange,
  isBodyPoseMatchingPreset,
  type BodyPose,
  type BodyPosePreset,
  type BodyPosePresetGroupId,
  type BodyPosePresetId,
  type RobotConfig,
} from "@/robot";

import { AxisSlider } from "./axis-slider";

function getPresetGroupLabel(groupId: BodyPosePresetGroupId): string {
  switch (groupId) {
    case "stance":
      return m.pose_group_stance();
    case "shift":
      return m.pose_group_shift();
    case "rotate":
      return m.pose_group_rotate();
    case "lean-look":
      return m.pose_group_lean_look();
  }
}

function getPresetLabel(presetId: BodyPosePresetId): string {
  switch (presetId) {
    case "neutral":
      return m.pose_preset_neutral();
    case "up":
      return m.pose_preset_up();
    case "down":
      return m.pose_preset_down();
    case "forward":
      return m.pose_preset_forward();
    case "back":
      return m.pose_preset_back();
    case "left":
      return m.pose_preset_left();
    case "right":
      return m.pose_preset_right();
    case "tilt-up":
      return m.pose_preset_tilt_up();
    case "tilt-down":
      return m.pose_preset_tilt_down();
    case "roll-left":
      return m.pose_preset_roll_left();
    case "roll-right":
      return m.pose_preset_roll_right();
    case "turn-left":
      return m.pose_preset_turn_left();
    case "turn-right":
      return m.pose_preset_turn_right();
    case "lean-forward":
      return m.pose_preset_lean_forward();
    case "lean-back":
      return m.pose_preset_lean_back();
    case "lean-left":
      return m.pose_preset_lean_left();
    case "lean-right":
      return m.pose_preset_lean_right();
    case "look-left":
      return m.pose_preset_look_left();
    case "look-right":
      return m.pose_preset_look_right();
  }
}

interface PosePresetGroupsProps {
  config: RobotConfig;
  pose: BodyPose;
  onSelectPreset: (preset: BodyPosePreset) => void;
}

function PosePresetGroups({
  config,
  pose,
  onSelectPreset,
}: PosePresetGroupsProps) {
  return (
    <div className="flex flex-col gap-3">
      {BODY_POSE_PRESET_GROUPS.map((group) => (
        <div key={group.id} className="flex flex-col gap-1.5">
          <Text variant="label" tone="muted">
            {getPresetGroupLabel(group.id)}
          </Text>
          <div
            className={cn(
              "grid gap-1.5",
              group.presets.length === 3 ? "grid-cols-3" : "grid-cols-2"
            )}
          >
            {group.presets.map((preset) => {
              const isActive = isBodyPoseMatchingPreset(config, pose, preset);
              return (
                <Button
                  key={preset.id}
                  variant={isActive ? "secondary" : "outline"}
                  size="sm"
                  aria-pressed={isActive}
                  onClick={() => onSelectPreset(preset)}
                >
                  {getPresetLabel(preset.id)}
                </Button>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}

interface BodyPosePanelProps {
  config: RobotConfig;
  pose: BodyPose;
  hasStagedChanges: boolean;
  isStagedFeasible: boolean;
  isMoving: boolean;
  connected: boolean;
  onStagePose: (pose: BodyPose) => void;
  onSelectPreset: (preset: BodyPosePreset) => void;
  onApplyPose: () => void;
  onCancelStagedPose: () => void;
  onResetPose: () => void;
  onEmergencyStop: () => void;
}

export function BodyPosePanel({
  config,
  pose,
  hasStagedChanges,
  isStagedFeasible,
  isMoving,
  connected,
  onStagePose,
  onSelectPreset,
  onApplyPose,
  onCancelStagedPose,
  onResetPose,
  onEmergencyStop,
}: BodyPosePanelProps) {
  const nominalZ = config.body.nominalHeight;
  const standingHeightRange = computeStandingHeightRange(config);

  const updatePosition = (axis: "x" | "y" | "z", value: number) => {
    onStagePose({
      ...pose,
      position: { ...pose.position, [axis]: value },
    });
  };

  const updateOrientation = (axis: "roll" | "pitch" | "yaw", value: number) => {
    onStagePose({
      ...pose,
      orientation: { ...pose.orientation, [axis]: value },
    });
  };

  return (
    <div className="flex flex-col gap-5">
      <section className="flex flex-col gap-2.5">
        <Text variant="eyebrow" tone="default">
          {m.pose_presets_heading()}
        </Text>
        <PosePresetGroups
          config={config}
          pose={pose}
          onSelectPreset={onSelectPreset}
        />
      </section>

      <Separator />

      <section className="flex flex-col gap-3.5">
        <Text variant="eyebrow" tone="default">
          {m.pose_translation_heading()}
        </Text>
        <AxisSlider
          label={m.pose_axis_x()}
          value={pose.position.x}
          min={-4}
          max={4}
          step={0.1}
          unit={m.common_studs()}
          defaultValue={0}
          onChange={(v) => updatePosition("x", v)}
        />
        <AxisSlider
          label={m.pose_axis_y()}
          value={pose.position.y}
          min={-4}
          max={4}
          step={0.1}
          unit={m.common_studs()}
          defaultValue={0}
          onChange={(v) => updatePosition("y", v)}
        />
        <AxisSlider
          label={m.pose_axis_z()}
          value={pose.position.z}
          min={standingHeightRange.min}
          max={standingHeightRange.max}
          step={0.01}
          unit={m.common_studs()}
          defaultValue={nominalZ}
          onChange={(v) => updatePosition("z", v)}
        />
      </section>

      <Separator />

      <section className="flex flex-col gap-3.5">
        <Text variant="eyebrow" tone="default">
          {m.pose_rotation_heading()}
        </Text>
        <AxisSlider
          label={m.pose_axis_roll()}
          value={pose.orientation.roll}
          min={-15}
          max={15}
          step={0.5}
          precision={1}
          unit={m.common_deg()}
          defaultValue={0}
          onChange={(v) => updateOrientation("roll", v)}
        />
        <AxisSlider
          label={m.pose_axis_pitch()}
          value={pose.orientation.pitch}
          min={-15}
          max={15}
          step={0.5}
          precision={1}
          unit={m.common_deg()}
          defaultValue={0}
          onChange={(v) => updateOrientation("pitch", v)}
        />
        <AxisSlider
          label={m.pose_axis_yaw()}
          value={pose.orientation.yaw}
          min={-15}
          max={15}
          step={0.5}
          precision={1}
          unit={m.common_deg()}
          defaultValue={0}
          onChange={(v) => updateOrientation("yaw", v)}
        />
      </section>

      <div className="flex flex-col gap-2">
        {hasStagedChanges ? (
          <div className="flex items-center gap-2">
            <Button
              variant="default"
              size="lg"
              className="flex-1"
              disabled={!connected || !isStagedFeasible}
              onClick={onApplyPose}
            >
              <CheckIcon className="size-4" />
              {m.pose_apply_button()}
            </Button>
            <Button variant="secondary" size="lg" onClick={onCancelStagedPose}>
              {m.common_cancel()}
            </Button>
          </div>
        ) : (
          <Button variant="secondary" size="lg" onClick={onResetPose}>
            <RotateCcwIcon className="size-4" />
            {m.pose_reset_button()}
          </Button>
        )}

        {isMoving && (
          <Button variant="destructive" size="lg" onClick={onEmergencyStop}>
            <OctagonXIcon className="size-4" />
            {m.common_stop()}
          </Button>
        )}
      </div>
    </div>
  );
}
