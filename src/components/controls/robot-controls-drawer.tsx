import { Link } from "@tanstack/react-router";
import { cn } from "cn";
import {
  CheckIcon,
  ChevronRightIcon,
  CpuIcon,
  Gamepad2Icon,
  PlayIcon,
  RotateCcwIcon,
  SlidersHorizontalIcon,
  SquareIcon,
  TriangleAlertIcon,
  UnfoldHorizontalIcon,
  XIcon,
} from "lucide-react";

import { AxisSlider } from "@/components/controls/axis-slider";
import { BalancePanel } from "@/components/controls/balance-panel";
import { BodyPosePanel } from "@/components/controls/body-pose-panel";
import { GaitPanel } from "@/components/controls/gait-panel";
import { GamepadPanel } from "@/components/controls/gamepad-panel";
import { SequencePanel } from "@/components/controls/sequence-panel";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { IconButton } from "@/components/ui/icon-button";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Text } from "@/components/ui/text";
import type { RobotGamepadState } from "@/hooks/use-robot-gamepad";
import type {
  BalanceSnapshot,
  DualHubSnapshot,
  GaitSnapshot,
  SequenceSnapshot,
} from "@/hubs";
import type { ControlMode, InputSource } from "@/lib/gamepad";
import { m } from "@/paraglide/messages";
import type {
  BodyPose,
  BodyPosePreset,
  BodyPosePresetId,
  GaitCommand,
  GaitType,
  RobotConfig,
  RobotPoseSolution,
  SequenceId,
  StabilityAnalysis,
} from "@/robot";

function HubsRequiredState() {
  return (
    <EmptyState
      icon={
        <CpuIcon className="size-5 text-muted-foreground" aria-hidden="true" />
      }
      title={m.controls_hubs_required_title()}
      description={m.controls_hubs_required_description()}
    >
      <Link
        to="/setup"
        className={cn(
          buttonVariants({ variant: "default", size: "lg" }),
          "w-full"
        )}
      >
        {m.controls_go_to_setup()}
        <ChevronRightIcon className="size-4" aria-hidden="true" />
      </Link>
    </EmptyState>
  );
}

function HomingRequiredState() {
  return (
    <EmptyState
      icon={
        <UnfoldHorizontalIcon
          className="size-5 text-muted-foreground"
          aria-hidden="true"
        />
      }
      title={m.controls_homing_required_title()}
      description={m.controls_homing_required_description()}
    >
      <Link
        to="/setup"
        className={cn(
          buttonVariants({ variant: "default", size: "lg" }),
          "w-full"
        )}
      >
        {m.controls_go_to_setup()}
        <ChevronRightIcon className="size-4" aria-hidden="true" />
      </Link>
    </EmptyState>
  );
}

function ControlsStatusBadge({
  hubSnapshot,
  balanceSnapshot,
  gaitSnapshot,
  sequenceSnapshot,
}: {
  hubSnapshot: DualHubSnapshot;
  balanceSnapshot: BalanceSnapshot;
  gaitSnapshot: GaitSnapshot;
  sequenceSnapshot: SequenceSnapshot;
}) {
  if (!hubSnapshot.connected) {
    return <Badge variant="secondary">{m.hubs_status_disconnected()}</Badge>;
  }
  if (hubSnapshot.isHoming) {
    return <Badge variant="secondary">{m.calibration_status_homing()}</Badge>;
  }
  if (!hubSnapshot.allSlidersHomed) {
    return <Badge variant="secondary">{m.calibration_status_unhomed()}</Badge>;
  }
  if (balanceSnapshot.active) {
    return <Badge variant="secondary">{m.balance_status_active()}</Badge>;
  }
  if (gaitSnapshot.active) {
    return (
      <Badge variant="secondary">
        {gaitSnapshot.recovering
          ? m.gait_status_squaring()
          : m.gait_status_walking()}
      </Badge>
    );
  }
  if (sequenceSnapshot.active) {
    return <Badge variant="secondary">{m.sequence_status_running()}</Badge>;
  }
  if (hubSnapshot.isMoving) {
    return <Badge variant="secondary">{m.pose_status_moving()}</Badge>;
  }

  return (
    <Badge variant="success">
      <CheckIcon data-icon="inline-start" aria-hidden="true" />
      {m.controls_status_ready()}
    </Badge>
  );
}

interface ControlsFooterActionProps {
  controlMode: ControlMode;
  inputSource: InputSource;
  balanceSnapshot: BalanceSnapshot;
  gaitSnapshot: GaitSnapshot;
  sequenceSnapshot: SequenceSnapshot;
  gamepadState: RobotGamepadState;
  hasStagedChanges: boolean;
  stagedFeasible: boolean;
  onApplyPose: () => void;
  onCancelStagedPose: () => void;
  onResetPose: () => void;
  onStartBalance: () => void;
  onStopBalance: () => void;
  onStartGait: () => void;
  onStopGait: () => void;
  onStopSequence: () => void;
}

function ControlsFooterAction({
  controlMode,
  inputSource,
  balanceSnapshot,
  gaitSnapshot,
  sequenceSnapshot,
  gamepadState,
  hasStagedChanges,
  stagedFeasible,
  onApplyPose,
  onCancelStagedPose,
  onResetPose,
  onStartBalance,
  onStopBalance,
  onStartGait,
  onStopGait,
  onStopSequence,
}: ControlsFooterActionProps) {
  if (inputSource === "gamepad") {
    const blocked =
      (controlMode === "pose" &&
        (balanceSnapshot.active ||
          gaitSnapshot.active ||
          sequenceSnapshot.active)) ||
      (controlMode === "balance" &&
        (gaitSnapshot.active || sequenceSnapshot.active)) ||
      (controlMode === "gait" &&
        (balanceSnapshot.active || sequenceSnapshot.active)) ||
      (controlMode === "sequence" &&
        (balanceSnapshot.active || gaitSnapshot.active));
    if (gamepadState.inControl) {
      return (
        <Button
          type="button"
          variant="secondary"
          size="lg"
          className="w-full"
          disabled={blocked}
          onClick={() => gamepadState.releaseControl()}
        >
          <SquareIcon className="size-4" aria-hidden="true" />
          {m.gamepad_release_control_button()}
        </Button>
      );
    }
    return (
      <Button
        type="button"
        variant="default"
        size="lg"
        className="w-full"
        disabled={blocked || gamepadState.activeGamepad === null}
        onClick={() => gamepadState.takeControl()}
      >
        <PlayIcon className="size-4 fill-current" aria-hidden="true" />
        {m.gamepad_take_control_button()}
      </Button>
    );
  }

  if (controlMode === "balance") {
    if (balanceSnapshot.active) {
      return (
        <Button
          variant="secondary"
          size="lg"
          className="w-full"
          onClick={onStopBalance}
        >
          <SquareIcon className="size-4" aria-hidden="true" />
          {m.common_stop()}
        </Button>
      );
    }
    return (
      <Button
        variant="default"
        size="lg"
        className="w-full"
        disabled={gaitSnapshot.active || sequenceSnapshot.active}
        onClick={onStartBalance}
      >
        <PlayIcon className="size-4 fill-current" aria-hidden="true" />
        {m.balance_start_button()}
      </Button>
    );
  }

  if (controlMode === "sequence") {
    if (sequenceSnapshot.active) {
      return (
        <Button
          variant="secondary"
          size="lg"
          className="w-full"
          disabled={sequenceSnapshot.stopping}
          onClick={onStopSequence}
        >
          <SquareIcon className="size-4" aria-hidden="true" />
          {sequenceSnapshot.stopping
            ? m.sequence_stopping_button()
            : m.common_stop()}
        </Button>
      );
    }
    return (
      <Button
        variant="secondary"
        size="lg"
        className="w-full"
        disabled={balanceSnapshot.active || gaitSnapshot.active}
        onClick={onResetPose}
      >
        <RotateCcwIcon className="size-4" />
        {m.pose_reset_button()}
      </Button>
    );
  }

  if (controlMode === "pose") {
    if (hasStagedChanges) {
      return (
        <div className="flex flex-col gap-2">
          {!stagedFeasible && (
            <div
              role="status"
              className="flex items-center gap-1.5 text-destructive"
            >
              <TriangleAlertIcon
                className="size-4 shrink-0"
                aria-hidden="true"
              />
              <Text as="span" variant="body" tone="inherit">
                {m.pose_status_limited()}
              </Text>
            </div>
          )}
          <div className="flex items-center gap-2">
            <Button
              variant="default"
              size="lg"
              className="flex-1"
              disabled={!stagedFeasible}
              onClick={onApplyPose}
            >
              <CheckIcon className="size-4" />
              {m.pose_apply_button()}
            </Button>
            <Button variant="secondary" size="lg" onClick={onCancelStagedPose}>
              {m.common_cancel()}
            </Button>
          </div>
        </div>
      );
    }
    return (
      <Button
        variant="secondary"
        size="lg"
        className="w-full"
        disabled={
          balanceSnapshot.active ||
          gaitSnapshot.active ||
          sequenceSnapshot.active
        }
        onClick={onResetPose}
      >
        <RotateCcwIcon className="size-4" />
        {m.pose_reset_button()}
      </Button>
    );
  }

  if (gaitSnapshot.active) {
    return (
      <Button
        variant="secondary"
        size="lg"
        className="w-full"
        disabled={gaitSnapshot.stopping}
        onClick={onStopGait}
      >
        <SquareIcon className="size-4" aria-hidden="true" />
        {gaitSnapshot.recovering
          ? m.gait_status_squaring()
          : gaitSnapshot.stopping
            ? m.gait_stopping_button()
            : m.common_stop()}
      </Button>
    );
  }

  if (!gaitSnapshot.stanceSquare) {
    return (
      <div className="flex items-center gap-2">
        <Button
          variant="default"
          size="lg"
          className="flex-1"
          disabled={balanceSnapshot.active || sequenceSnapshot.active}
          onClick={onStartGait}
        >
          <PlayIcon className="size-4 fill-current" aria-hidden="true" />
          {m.gait_start_button()}
        </Button>
        <Button
          variant="secondary"
          size="lg"
          className="flex-1"
          disabled={balanceSnapshot.active || sequenceSnapshot.active}
          onClick={onResetPose}
        >
          <RotateCcwIcon className="size-4" aria-hidden="true" />
          {m.pose_reset_button()}
        </Button>
      </div>
    );
  }

  return (
    <Button
      variant="default"
      size="lg"
      className="w-full"
      disabled={balanceSnapshot.active || sequenceSnapshot.active}
      onClick={onStartGait}
    >
      <PlayIcon className="size-4 fill-current" aria-hidden="true" />
      {m.gait_start_button()}
    </Button>
  );
}

export interface RobotControlsDrawerProps {
  config: RobotConfig;
  drawerOpen: boolean;
  onCloseDrawer: () => void;
  hubSnapshot: DualHubSnapshot;
  balanceSnapshot: BalanceSnapshot;
  gaitSnapshot: GaitSnapshot;
  sequenceSnapshot: SequenceSnapshot;
  stabilityAnalysis: StabilityAnalysis;
  controlMode: ControlMode;
  onControlModeChange: (mode: ControlMode) => void;
  inputSource: InputSource;
  onInputSourceChange: (source: InputSource) => void;
  gamepadState: RobotGamepadState;
  stagedPose: BodyPose;
  stagedSolution: RobotPoseSolution;
  hasStagedChanges: boolean;
  selectedGaitCommand: GaitCommand;
  selectedPresetId: BodyPosePresetId;
  selectedSequenceId: SequenceId;
  onStagePose: (pose: BodyPose) => void;
  onSelectPreset: (preset: BodyPosePreset) => void;
  onApplyPose: () => void;
  onCancelStagedPose: () => void;
  onResetPose: () => void;
  onSetGaitType: (type: GaitType) => void;
  onSelectDirection: (command: GaitCommand) => void;
  onSetImuLeveling: (enabled: boolean) => void;
  onSetGaitEffectsEnabled: (enabled: boolean) => void;
  onSetSpeedScale: (scale: number) => void;
  onSetBalanceLevelChassis: (enabled: boolean) => void;
  onSetBalanceShiftCom: (enabled: boolean) => void;
  onSetBalanceTargetHeight: (height: number) => void;
  onSetBalanceEffectsEnabled: (enabled: boolean) => void;
  onStartBalance: () => void;
  onStopBalance: () => void;
  onStartGait: () => void;
  onStopGait: () => void;
  onStartSequence: (id: SequenceId) => void;
  onStopSequence: () => void;
  onSetSequenceEffectsEnabled: (enabled: boolean) => void;
}

export function RobotControlsDrawer({
  config,
  drawerOpen,
  onCloseDrawer,
  hubSnapshot,
  balanceSnapshot,
  gaitSnapshot,
  sequenceSnapshot,
  stabilityAnalysis,
  controlMode,
  onControlModeChange,
  inputSource,
  onInputSourceChange,
  gamepadState,
  stagedPose,
  stagedSolution,
  hasStagedChanges,
  selectedGaitCommand,
  selectedPresetId,
  selectedSequenceId,
  onStagePose,
  onSelectPreset,
  onApplyPose,
  onCancelStagedPose,
  onResetPose,
  onSetGaitType,
  onSelectDirection,
  onSetImuLeveling,
  onSetGaitEffectsEnabled,
  onSetSpeedScale,
  onSetBalanceLevelChassis,
  onSetBalanceShiftCom,
  onSetBalanceTargetHeight,
  onSetBalanceEffectsEnabled,
  onStartBalance,
  onStopBalance,
  onStartGait,
  onStopGait,
  onStartSequence,
  onStopSequence,
  onSetSequenceEffectsEnabled,
}: RobotControlsDrawerProps) {
  return (
    <aside
      id="body-pose-drawer"
      aria-label={m.controls_panel_title()}
      className={cn(
        "flex w-88 shrink-0 flex-col border-l border-border bg-card",
        drawerOpen
          ? "max-md:absolute max-md:inset-y-0 max-md:right-0 max-md:z-30 max-md:max-w-[calc(100vw-2.5rem)] max-md:shadow-xl"
          : "max-md:hidden"
      )}
    >
      <div className="flex shrink-0 items-center justify-between gap-2 border-b border-border px-4 py-3">
        <Text as="h2" variant="heading">
          {m.controls_panel_title()}
        </Text>
        <div className="flex items-center gap-2">
          <ControlsStatusBadge
            hubSnapshot={hubSnapshot}
            balanceSnapshot={balanceSnapshot}
            gaitSnapshot={gaitSnapshot}
            sequenceSnapshot={sequenceSnapshot}
          />
          <IconButton
            side="bottom"
            align="end"
            className="md:hidden"
            label={m.common_close()}
            onClick={onCloseDrawer}
          >
            <XIcon className="size-4" />
          </IconButton>
        </div>
      </div>

      {hubSnapshot.connected ? (
        <div className="flex min-h-0 flex-1 flex-col">
          <Tabs
            value={controlMode}
            onValueChange={(value) => onControlModeChange(value as ControlMode)}
            className="w-full shrink-0 border-b border-border"
          >
            <TabsList
              variant="line"
              aria-label={m.controls_mode_label()}
              className="w-full gap-0 p-0 group-data-horizontal/tabs:h-10"
            >
              <TabsTrigger
                value="pose"
                className="h-full rounded-none group-data-horizontal/tabs:after:bottom-0"
              >
                {m.controls_tab_pose()}
              </TabsTrigger>
              <TabsTrigger
                value="balance"
                className="h-full rounded-none group-data-horizontal/tabs:after:bottom-0"
              >
                {m.controls_tab_balance()}
              </TabsTrigger>
              <TabsTrigger
                value="sequence"
                className="h-full rounded-none group-data-horizontal/tabs:after:bottom-0"
              >
                {m.controls_tab_sequence()}
              </TabsTrigger>
              <TabsTrigger
                value="gait"
                className="h-full rounded-none group-data-horizontal/tabs:after:bottom-0"
              >
                {m.controls_tab_gait()}
              </TabsTrigger>
            </TabsList>
          </Tabs>

          <div className="shrink-0 border-b border-border px-4 py-2">
            <SegmentedControl
              aria-label={m.controls_input_label()}
              fullWidth
              value={inputSource}
              options={[
                {
                  value: "on-screen",
                  label: (
                    <>
                      <SlidersHorizontalIcon
                        className="size-3.5"
                        aria-hidden="true"
                      />
                      {m.controls_input_on_screen()}
                    </>
                  ),
                },
                {
                  value: "gamepad",
                  label: (
                    <>
                      <Gamepad2Icon className="size-3.5" aria-hidden="true" />
                      {m.controls_input_gamepad()}
                      {gamepadState.activeGamepad && (
                        <span
                          aria-hidden="true"
                          className={cn(
                            "size-1.5 rounded-full",
                            gamepadState.inControl
                              ? "animate-pulse bg-primary"
                              : "bg-emerald-500"
                          )}
                        />
                      )}
                    </>
                  ),
                },
              ]}
              onValueChange={onInputSourceChange}
            />
          </div>

          {!hubSnapshot.allSlidersHomed ? (
            <HomingRequiredState />
          ) : inputSource === "gamepad" ? (
            <GamepadPanel
              mode={controlMode}
              gamepadState={gamepadState}
              hubSnapshot={hubSnapshot}
              balanceSnapshot={balanceSnapshot}
              gaitSnapshot={gaitSnapshot}
              sequenceSnapshot={sequenceSnapshot}
              selectedPresetId={selectedPresetId}
              selectedSequenceId={selectedSequenceId}
              stability={stabilityAnalysis}
            />
          ) : controlMode === "balance" ? (
            <BalancePanel
              config={config}
              snapshot={balanceSnapshot}
              stability={stabilityAnalysis}
              disabled={!hubSnapshot.connected}
              lockedByGait={gaitSnapshot.active}
              lockedBySequence={sequenceSnapshot.active}
              onSetLevelChassis={onSetBalanceLevelChassis}
              onSetShiftCom={onSetBalanceShiftCom}
              onSetTargetHeight={onSetBalanceTargetHeight}
              onSetEffectsEnabled={onSetBalanceEffectsEnabled}
            />
          ) : controlMode === "sequence" ? (
            <SequencePanel
              snapshot={sequenceSnapshot}
              stability={stabilityAnalysis}
              disabled={!hubSnapshot.connected}
              lockedByBalance={balanceSnapshot.active}
              lockedByGait={gaitSnapshot.active}
              onStartSequence={onStartSequence}
              onStopSequence={onStopSequence}
              onSetEffectsEnabled={onSetSequenceEffectsEnabled}
            />
          ) : controlMode === "pose" ? (
            <BodyPosePanel
              config={config}
              pose={stagedPose}
              connected={hubSnapshot.connected}
              lockedByBalance={balanceSnapshot.active}
              lockedByGait={gaitSnapshot.active}
              lockedBySequence={sequenceSnapshot.active}
              onStagePose={onStagePose}
              onSelectPreset={onSelectPreset}
            />
          ) : (
            <GaitPanel
              snapshot={gaitSnapshot}
              selectedCommand={selectedGaitCommand}
              stability={stabilityAnalysis}
              disabled={!hubSnapshot.connected}
              lockedByBalance={balanceSnapshot.active}
              lockedBySequence={sequenceSnapshot.active}
              onSetGaitType={onSetGaitType}
              onSelectDirection={onSelectDirection}
              onSetImuLeveling={onSetImuLeveling}
              onSetEffectsEnabled={onSetGaitEffectsEnabled}
            />
          )}

          {hubSnapshot.allSlidersHomed && inputSource === "on-screen" && (
            <div className="shrink-0 border-t border-border px-4 py-2.5">
              <AxisSlider
                label={m.controls_speed_label()}
                value={Math.round(
                  (Number.isFinite(hubSnapshot.speedScale)
                    ? hubSnapshot.speedScale
                    : 1) * 100
                )}
                min={20}
                max={100}
                step={5}
                precision={0}
                unit={m.controls_speed_unit()}
                defaultValue={100}
                disabled={!hubSnapshot.connected}
                onChange={(percent) => onSetSpeedScale(percent / 100)}
              />
            </div>
          )}

          {hubSnapshot.allSlidersHomed && (
            <div className="flex shrink-0 flex-col gap-2 border-t border-border px-4 py-3">
              <ControlsFooterAction
                controlMode={controlMode}
                inputSource={inputSource}
                balanceSnapshot={balanceSnapshot}
                gaitSnapshot={gaitSnapshot}
                sequenceSnapshot={sequenceSnapshot}
                gamepadState={gamepadState}
                hasStagedChanges={hasStagedChanges}
                stagedFeasible={stagedSolution.feasible}
                onApplyPose={onApplyPose}
                onCancelStagedPose={onCancelStagedPose}
                onResetPose={onResetPose}
                onStartBalance={onStartBalance}
                onStopBalance={onStopBalance}
                onStartGait={onStartGait}
                onStopGait={onStopGait}
                onStopSequence={onStopSequence}
              />
            </div>
          )}
        </div>
      ) : (
        <HubsRequiredState />
      )}
    </aside>
  );
}
