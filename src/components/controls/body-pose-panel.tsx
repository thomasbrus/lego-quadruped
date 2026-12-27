import { RotateCcwIcon } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Text } from "@/components/ui/text";
import { m } from "@/paraglide/messages";
import {
  LEG_IDS,
  type BodyPose,
  type LegId,
  type RobotConfig,
  type RobotPoseSolution,
} from "@/robot";

import { AxisSlider } from "./axis-slider";

interface BodyPosePanelProps {
  config: RobotConfig;
  pose: BodyPose;
  solution: RobotPoseSolution;
  onChangePose: (pose: BodyPose) => void;
  onResetPose: () => void;
  onSelectLeg: (leg: LegId) => void;
}

export function BodyPosePanel({
  config,
  pose,
  solution,
  onChangePose,
  onResetPose,
  onSelectLeg,
}: BodyPosePanelProps) {
  const nominalZ = config.body.nominalHeight;

  const updatePosition = (axis: "x" | "y" | "z", value: number) => {
    onChangePose({
      ...pose,
      position: { ...pose.position, [axis]: value },
    });
  };

  const updateOrientation = (axis: "roll" | "pitch" | "yaw", value: number) => {
    onChangePose({
      ...pose,
      orientation: { ...pose.orientation, [axis]: value },
    });
  };

  const applyPreset = (
    dx: number,
    dy: number,
    dz: number,
    roll: number,
    pitch: number,
    yaw: number
  ) => {
    onChangePose({
      position: { x: dx, y: dy, z: nominalZ + dz },
      orientation: { roll, pitch, yaw },
    });
  };

  return (
    <div className="flex flex-col gap-5">
      <section className="flex flex-col gap-2.5">
        <Text variant="eyebrow" tone="default">
          {m.pose_presets_heading()}
        </Text>
        <div className="grid grid-cols-4 gap-1.5">
          <Button
            variant="outline"
            size="sm"
            onClick={() => applyPreset(0, 0, 0, 0, 0, 0)}
          >
            {m.pose_preset_neutral()}
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => applyPreset(0, 0, -1.2, 0, 0, 0)}
          >
            {m.pose_preset_crouch()}
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => applyPreset(0, 0, 0.9, 0, 0, 0)}
          >
            {m.pose_preset_tall()}
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => applyPreset(1.2, 0, -0.2, 0, 3, 0)}
          >
            {m.pose_preset_lean()}
          </Button>
        </div>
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
          min={nominalZ - 3}
          max={nominalZ + 2}
          step={0.1}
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

      <Button variant="secondary" size="lg" onClick={onResetPose}>
        <RotateCcwIcon className="size-4" />
        {m.pose_reset_button()}
      </Button>

      <Separator />

      <section className="flex flex-col gap-2">
        <Text variant="eyebrow" tone="default">
          {m.pose_legs_heading()}
        </Text>
        <div className="grid grid-cols-2 gap-2">
          {LEG_IDS.map((id) => {
            const leg = solution.legs[id];
            return (
              <button
                key={id}
                type="button"
                onClick={() => onSelectLeg(id)}
                className="flex flex-col gap-1.5 rounded-lg border border-border bg-muted/40 p-2.5 text-left transition-colors hover:bg-muted/70"
              >
                <div className="flex items-center justify-between gap-2">
                  <Text variant="heading">{id}</Text>
                  <Badge variant={leg.reachable ? "secondary" : "destructive"}>
                    {leg.reachable ? m.leg_status_ok() : m.leg_status_clamped()}
                  </Badge>
                </div>
                <div className="flex items-center justify-between">
                  <Text variant="mono" tone="default">
                    {leg.joints.rearSlider.toFixed(1)} /{" "}
                    {leg.joints.frontSlider.toFixed(1)}
                  </Text>
                  <Text variant="mono" tone="default">
                    {leg.joints.hipRollDeg.toFixed(1)}°
                  </Text>
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
