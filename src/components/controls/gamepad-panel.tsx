import { cn } from "cn";
import { Gamepad2Icon, ShieldAlertIcon } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Table, TableBody, TableCell, TableRow } from "@/components/ui/table";
import { Text } from "@/components/ui/text";
import type { RobotGamepadState } from "@/hooks/use-robot-gamepad";
import type {
  BalanceSnapshot,
  DualHubSnapshot,
  GaitSnapshot,
  SequenceSnapshot,
} from "@/hubs";
import {
  GAMEPAD_BUTTON,
  GAMEPAD_MAPPED_INPUTS,
  detectGamepadLayout,
  formatGamepadName,
  getGamepadButtonShortLabel,
  type ControlMode,
  type GamepadLayout,
} from "@/lib/gamepad";
import { m } from "@/paraglide/messages";
import type { BodyPosePresetId, SequenceId, StabilityAnalysis } from "@/robot";

import { BalanceStatusCard } from "./balance-panel";
import { getPosePresetLabel } from "./body-pose-panel";
import { GaitStatusCard } from "./gait-status-card";
import { GamepadVisualizer } from "./gamepad-visualizer";
import { SequenceStatusCard } from "./sequence-panel";
import { StatusCard } from "./status-card";

interface BindingLegendItem {
  readonly inputs: readonly string[];
  readonly action: string;
}

function getBindingLegend(
  mode: ControlMode,
  layout: GamepadLayout
): readonly BindingLegendItem[] {
  const btn = (index: number) => getGamepadButtonShortLabel(index, layout);
  const shared: readonly BindingLegendItem[] = [
    {
      inputs: [btn(GAMEPAD_BUTTON.MODE_PREV), btn(GAMEPAD_BUTTON.MODE_NEXT)],
      action: m.gamepad_legend_mode(),
    },
    {
      inputs: [btn(GAMEPAD_BUTTON.TAKE_CONTROL)],
      action: m.gamepad_legend_take_control(),
    },
    {
      inputs: [btn(GAMEPAD_BUTTON.RELEASE_CONTROL)],
      action: m.gamepad_legend_release_control(),
    },
    {
      inputs: [btn(GAMEPAD_BUTTON.EMERGENCY_STOP)],
      action: m.gamepad_legend_estop(),
    },
  ];

  if (mode === "gait") {
    return [
      {
        inputs: [m.gamepad_input_left_stick()],
        action: m.gamepad_legend_walk(),
      },
      {
        inputs: [m.gamepad_input_right_stick_x()],
        action: m.gamepad_legend_turn(),
      },
      {
        inputs: [m.gamepad_input_dpad_left(), m.gamepad_input_dpad_right()],
        action: m.gamepad_legend_gait_type(),
      },
      {
        inputs: [m.gamepad_input_dpad_up()],
        action: m.gamepad_legend_speed_increase(),
      },
      {
        inputs: [m.gamepad_input_dpad_down()],
        action: m.gamepad_legend_speed_decrease(),
      },
      {
        inputs: [btn(GAMEPAD_BUTTON.RESET_POSE)],
        action: m.gamepad_legend_reset(),
      },
      ...shared,
    ];
  }

  if (mode === "balance") {
    return [
      {
        inputs: [btn(GAMEPAD_BUTTON.BALANCE_TOGGLE)],
        action: m.gamepad_legend_balance_toggle(),
      },
      {
        inputs: [m.gamepad_input_dpad_up()],
        action: m.gamepad_legend_speed_increase(),
      },
      {
        inputs: [m.gamepad_input_dpad_down()],
        action: m.gamepad_legend_speed_decrease(),
      },
      {
        inputs: [btn(GAMEPAD_BUTTON.RESET_POSE)],
        action: m.gamepad_legend_reset(),
      },
      ...shared,
    ];
  }

  if (mode === "sequence") {
    return [
      {
        inputs: [btn(GAMEPAD_BUTTON.SEQUENCE_TOGGLE)],
        action: m.gamepad_legend_sequence_toggle(),
      },
      {
        inputs: [m.gamepad_input_dpad_left(), m.gamepad_input_dpad_right()],
        action: m.gamepad_legend_sequence_select(),
      },
      {
        inputs: [m.gamepad_input_dpad_up()],
        action: m.gamepad_legend_speed_increase(),
      },
      {
        inputs: [m.gamepad_input_dpad_down()],
        action: m.gamepad_legend_speed_decrease(),
      },
      {
        inputs: [btn(GAMEPAD_BUTTON.RESET_POSE)],
        action: m.gamepad_legend_reset(),
      },
      ...shared,
    ];
  }

  return [
    {
      inputs: [m.gamepad_input_left_stick()],
      action: m.gamepad_legend_translate(),
    },
    {
      inputs: [m.gamepad_input_right_stick()],
      action: m.gamepad_legend_pitch_yaw(),
    },
    {
      inputs: [btn(GAMEPAD_BUTTON.ROLL_LEFT)],
      action: m.gamepad_legend_roll_left(),
    },
    {
      inputs: [btn(GAMEPAD_BUTTON.ROLL_RIGHT)],
      action: m.gamepad_legend_roll_right(),
    },
    {
      inputs: [btn(GAMEPAD_BUTTON.POSE_APPLY)],
      action: m.gamepad_legend_pose_preset_apply(),
    },
    {
      inputs: [m.gamepad_input_dpad_left(), m.gamepad_input_dpad_right()],
      action: m.gamepad_legend_pose_preset_select(),
    },
    {
      inputs: [m.gamepad_input_dpad_up()],
      action: m.gamepad_legend_speed_increase(),
    },
    {
      inputs: [m.gamepad_input_dpad_down()],
      action: m.gamepad_legend_speed_decrease(),
    },
    {
      inputs: [btn(GAMEPAD_BUTTON.RESET_POSE)],
      action: m.gamepad_legend_reset(),
    },
    ...shared,
  ];
}

export interface GamepadPanelProps {
  mode: ControlMode;
  gamepadState: RobotGamepadState;
  hubSnapshot: DualHubSnapshot;
  balanceSnapshot: BalanceSnapshot;
  gaitSnapshot: GaitSnapshot;
  sequenceSnapshot: SequenceSnapshot;
  selectedPresetId: BodyPosePresetId;
  selectedSequenceId: SequenceId;
  stability: StabilityAnalysis;
}

export function GamepadPanel({
  mode,
  gamepadState,
  hubSnapshot,
  balanceSnapshot,
  gaitSnapshot,
  sequenceSnapshot,
  selectedPresetId,
  selectedSequenceId,
  stability,
}: GamepadPanelProps) {
  const { gamepads, activeGamepad, inControl, failsafeReason, selectGamepad } =
    gamepadState;

  const connected = activeGamepad !== null;
  const layout = detectGamepadLayout(activeGamepad?.id);
  const legend = getBindingLegend(mode, layout);
  const posePresetLabel = getPosePresetLabel(selectedPresetId);
  const speedPercent = Math.round(hubSnapshot.speedScale * 100);

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-4">
      <section
        aria-label={m.gamepad_section_title()}
        className="flex flex-col gap-2.5"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="flex min-w-0 items-center gap-2">
            <Gamepad2Icon
              className={cn(
                "size-4 shrink-0",
                connected ? "text-primary" : "text-muted-foreground"
              )}
              aria-hidden="true"
            />
            <Text variant="label" className="truncate">
              {activeGamepad
                ? formatGamepadName(activeGamepad.id)
                : m.gamepad_section_title()}
            </Text>
          </span>

          {inControl ? (
            <Badge variant="default" className="shrink-0 gap-1.5">
              <span
                aria-hidden="true"
                className="size-1.5 animate-pulse rounded-full bg-primary-foreground"
              />
              {m.gamepad_status_active()}
            </Badge>
          ) : connected ? (
            <Badge variant="success" className="shrink-0">
              {m.gamepad_status_connected()}
            </Badge>
          ) : (
            <Badge variant="secondary" className="shrink-0">
              {m.gamepad_status_disconnected()}
            </Badge>
          )}
        </div>

        {gamepads.length > 1 && (
          <div className="flex flex-wrap gap-1.5">
            {gamepads.map((gp, idx) => (
              <button
                key={gp.index}
                type="button"
                onClick={() => selectGamepad(gp.index)}
                className={cn(
                  "inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-medium text-foreground transition-colors",
                  gp.index === activeGamepad?.index
                    ? "border-primary bg-primary/15"
                    : "border-border bg-secondary/50 hover:bg-secondary"
                )}
              >
                <span className="font-mono font-bold">#{idx + 1}</span>
                <span className="max-w-28 truncate">
                  {formatGamepadName(gp.id)}
                </span>
              </button>
            ))}
          </div>
        )}

        <GamepadVisualizer
          gamepad={activeGamepad}
          mappedInputs={GAMEPAD_MAPPED_INPUTS[mode]}
          active={inControl}
        />

        {failsafeReason && (
          <div className="flex items-start gap-2 rounded-md border border-border bg-muted/40 px-2.5 py-2">
            <ShieldAlertIcon
              className="mt-0.5 size-4 shrink-0 text-primary"
              aria-hidden="true"
            />
            <Text variant="body" tone="default">
              {failsafeReason}
            </Text>
          </div>
        )}
      </section>

      {mode === "pose" && (
        <>
          <Separator />
          <section className="flex flex-col gap-2">
            <Text variant="eyebrow" tone="default">
              {m.pose_status_heading()}
            </Text>
            <StatusCard
              statusText={
                hubSnapshot.isMoving
                  ? m.pose_status_moving()
                  : m.controls_status_ready()
              }
              stability={stability.status}
              settings={[
                {
                  label: m.controls_status_preset(),
                  value: posePresetLabel,
                },
                {
                  label: m.controls_speed_label(),
                  value: m.controls_status_speed_value({
                    percent: speedPercent,
                  }),
                  numeric: true,
                },
              ]}
            />
          </section>
        </>
      )}

      {mode === "balance" && (
        <>
          <Separator />
          <section className="flex flex-col gap-2">
            <Text variant="eyebrow" tone="default">
              {m.balance_status_heading()}
            </Text>
            <BalanceStatusCard
              snapshot={balanceSnapshot}
              stability={stability}
              showSettings
            />
          </section>
        </>
      )}

      {mode === "gait" && (
        <>
          <Separator />
          <section className="flex flex-col gap-2">
            <Text variant="eyebrow" tone="default">
              {m.gait_status_heading()}
            </Text>
            <GaitStatusCard
              snapshot={gaitSnapshot}
              stability={stability}
              showSettings
            />
          </section>
        </>
      )}

      {mode === "sequence" && (
        <>
          <Separator />
          <section className="flex flex-col gap-2">
            <Text variant="eyebrow" tone="default">
              {m.sequence_status_heading()}
            </Text>
            <SequenceStatusCard
              snapshot={sequenceSnapshot}
              stability={stability}
              selectedSequenceId={selectedSequenceId}
              showSettings
            />
          </section>
        </>
      )}

      <Separator />

      <div className="shrink-0 overflow-hidden rounded-md border border-border bg-card/50">
        <Table>
          <TableBody>
            {legend.map((item) => (
              <TableRow key={item.action}>
                <TableCell className="px-2.5 py-1.5 text-xs text-foreground">
                  {item.action}
                </TableCell>
                <TableCell className="px-2.5 py-1.5 text-right">
                  <span className="inline-flex items-center justify-end gap-1">
                    {item.inputs.map((input) => (
                      <kbd
                        key={input}
                        className="inline-flex items-center rounded-sm border border-border bg-secondary px-1.5 py-0.5 font-mono text-xs font-medium text-foreground"
                      >
                        {input}
                      </kbd>
                    ))}
                  </span>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
