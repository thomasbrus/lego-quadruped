import { RotateCcwIcon } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Text } from "@/components/ui/text";
import { m } from "@/paraglide/messages";
import {
  LEG_IDS,
  type LegId,
  type LegJointState,
  type LegLimitReason,
  type RobotConfig,
  type SolvedLegState,
  type Vec3,
} from "@/robot";

import { AxisSlider } from "./axis-slider";

export type SingleLegMode = "ik" | "fk";

interface SingleLegPanelProps {
  config: RobotConfig;
  activeLeg: LegId;
  mode: SingleLegMode;
  nominalFootWorld: Vec3;
  targetFootWorld: Vec3;
  solvedLeg: SolvedLegState;
  onSelectLeg: (leg: LegId) => void;
  onChangeMode: (mode: SingleLegMode) => void;
  onChangeFootTarget: (foot: Vec3) => void;
  onChangeJoints: (joints: LegJointState) => void;
  onResetLeg: () => void;
}

function formatLimitReason(reason: LegLimitReason): string {
  switch (reason) {
    case "hip_roll_limit":
      return m.leg_limit_hip_roll_limit();
    case "lateral_offset_unreachable":
      return m.leg_limit_lateral_offset_unreachable();
    case "link_out_of_reach":
      return m.leg_limit_link_out_of_reach();
    case "rear_slider_limit":
      return m.leg_limit_rear_slider_limit();
    case "front_slider_limit":
      return m.leg_limit_front_slider_limit();
    case "slider_collision":
      return m.leg_limit_slider_collision();
  }
}

export function SingleLegPanel({
  config,
  activeLeg,
  mode,
  nominalFootWorld,
  targetFootWorld,
  solvedLeg,
  onSelectLeg,
  onChangeMode,
  onChangeFootTarget,
  onChangeJoints,
  onResetLeg,
}: SingleLegPanelProps) {
  const { leg: legGeom } = config;
  const [hipMin, hipMax] = legGeom.hipRollRangeDeg;
  const [rearMin, rearMax] = legGeom.rearSliderRange;
  const [frontMin, frontMax] = legGeom.frontSliderRange;

  return (
    <div className="flex flex-col gap-5">
      <section className="flex flex-col gap-2.5">
        <div className="flex items-center justify-between">
          <Text variant="eyebrow" tone="default">
            {m.leg_select_heading()}
          </Text>
          <Badge variant={solvedLeg.reachable ? "secondary" : "destructive"}>
            {solvedLeg.reachable ? m.leg_status_ok() : m.leg_status_clamped()}
          </Badge>
        </div>

        <div className="grid grid-cols-4 gap-1.5">
          {LEG_IDS.map((id) => (
            <Button
              key={id}
              variant={activeLeg === id ? "default" : "outline"}
              size="sm"
              onClick={() => onSelectLeg(id)}
            >
              {id}
            </Button>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-1.5">
          <Button
            variant={mode === "ik" ? "secondary" : "outline"}
            size="sm"
            onClick={() => onChangeMode("ik")}
          >
            {m.leg_mode_ik()}
          </Button>
          <Button
            variant={mode === "fk" ? "secondary" : "outline"}
            size="sm"
            onClick={() => onChangeMode("fk")}
          >
            {m.leg_mode_fk()}
          </Button>
        </div>
      </section>

      <Separator />

      {mode === "ik" ? (
        <section className="flex flex-col gap-3.5">
          <Text variant="eyebrow" tone="default">
            {m.leg_foot_heading()}
          </Text>
          <AxisSlider
            label={m.pose_axis_x()}
            value={targetFootWorld.x}
            min={nominalFootWorld.x - 5}
            max={nominalFootWorld.x + 5}
            step={0.1}
            unit={m.common_studs()}
            defaultValue={nominalFootWorld.x}
            onChange={(x) => onChangeFootTarget({ ...targetFootWorld, x })}
          />
          <AxisSlider
            label={m.pose_axis_y()}
            value={targetFootWorld.y}
            min={nominalFootWorld.y - 5}
            max={nominalFootWorld.y + 5}
            step={0.1}
            unit={m.common_studs()}
            defaultValue={nominalFootWorld.y}
            onChange={(y) => onChangeFootTarget({ ...targetFootWorld, y })}
          />
          <AxisSlider
            label={m.pose_axis_z()}
            value={targetFootWorld.z}
            min={nominalFootWorld.z - 2}
            max={nominalFootWorld.z + 5}
            step={0.1}
            unit={m.common_studs()}
            defaultValue={nominalFootWorld.z}
            onChange={(z) => onChangeFootTarget({ ...targetFootWorld, z })}
          />
        </section>
      ) : (
        <section className="flex flex-col gap-3.5">
          <Text variant="eyebrow" tone="default">
            {m.leg_joints_heading()}
          </Text>
          <AxisSlider
            label={m.leg_joint_hip()}
            value={solvedLeg.joints.hipRollDeg}
            min={hipMin}
            max={hipMax}
            step={0.5}
            precision={1}
            unit={m.common_deg()}
            defaultValue={0}
            onChange={(hipRollDeg) =>
              onChangeJoints({ ...solvedLeg.joints, hipRollDeg })
            }
          />
          <AxisSlider
            label={m.leg_joint_rear_slider()}
            value={solvedLeg.joints.rearSlider}
            min={rearMin}
            max={rearMax}
            step={0.1}
            unit={m.common_studs()}
            onChange={(rearSlider) =>
              onChangeJoints({ ...solvedLeg.joints, rearSlider })
            }
          />
          <AxisSlider
            label={m.leg_joint_front_slider()}
            value={solvedLeg.joints.frontSlider}
            min={frontMin}
            max={frontMax}
            step={0.1}
            unit={m.common_studs()}
            onChange={(frontSlider) =>
              onChangeJoints({ ...solvedLeg.joints, frontSlider })
            }
          />
        </section>
      )}

      {solvedLeg.reasons.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {solvedLeg.reasons.map((reason) => (
            <Badge key={reason} variant="destructive">
              {formatLimitReason(reason)}
            </Badge>
          ))}
        </div>
      )}

      <Button variant="secondary" size="lg" onClick={onResetLeg}>
        <RotateCcwIcon className="size-4" />
        {m.leg_reset_button()}
      </Button>

      <Separator />

      <section className="flex flex-col gap-2">
        <Text variant="eyebrow" tone="default">
          {m.leg_motors_heading()}
        </Text>
        <div className="grid grid-cols-2 gap-2">
          <ReadoutCard
            label={m.leg_motor_hip()}
            value={`${solvedLeg.motors.hipDeg.toFixed(1)}°`}
          />
          <ReadoutCard
            label={m.leg_beam_tilt()}
            value={`${solvedLeg.pointsWorld.beamTiltDeg.toFixed(1)}°`}
          />
          <ReadoutCard
            label={m.leg_motor_rear()}
            value={`${solvedLeg.motors.rearSliderDeg.toFixed(0)}°`}
          />
          <ReadoutCard
            label={m.leg_motor_front()}
            value={`${solvedLeg.motors.frontSliderDeg.toFixed(0)}°`}
          />
        </div>
      </section>
    </div>
  );
}

function ReadoutCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col gap-0.5 rounded-lg border border-border bg-muted/40 p-2.5">
      <Text variant="caption" tone="default">
        {label}
      </Text>
      <Text variant="metric">{value}</Text>
    </div>
  );
}
