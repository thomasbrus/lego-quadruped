import { Link } from "@tanstack/react-router";
import { cn } from "cn";
import {
  CheckIcon,
  ChevronRightIcon,
  CpuIcon,
  Gamepad2Icon,
  OctagonXIcon,
  PlayIcon,
  RotateCcwIcon,
  SlidersHorizontalIcon,
  SquareIcon,
  UnfoldHorizontalIcon,
  XIcon,
} from "lucide-react";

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
import type { DualHubSnapshot, GaitSnapshot, SequenceSnapshot } from "@/hubs";
import type { ControlMode, InputSource } from "@/lib/gamepad";
import { m } from "@/paraglide/messages";
import type {
  BodyPose,
  BodyPosePreset,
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
  gaitSnapshot,
  sequenceSnapshot,
  hasStagedChanges,
  stagedFeasible,
  activePoseFeasible,
}: {
  hubSnapshot: DualHubSnapshot;
  gaitSnapshot: GaitSnapshot;
  sequenceSnapshot: SequenceSnapshot;
  hasStagedChanges: boolean;
  stagedFeasible: boolean;
  activePoseFeasible: boolean;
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
  if (hasStagedChanges && !stagedFeasible) {
    return <Badge variant="destructive">{m.pose_status_limited()}</Badge>;
  }
  if (hubSnapshot.isMoving) {
    return <Badge variant="secondary">{m.pose_status_moving()}</Badge>;
  }

  return (
    <Badge variant={activePoseFeasible ? "success" : "destructive"}>
      {activePoseFeasible && (
        <CheckIcon data-icon="inline-start" aria-hidden="true" />
      )}
      {activePoseFeasible ? m.pose_status_feasible() : m.pose_status_limited()}
    </Badge>
  );
}

interface ControlsFooterActionProps {
  controlMode: ControlMode;
  inputSource: InputSource;
  gaitSnapshot: GaitSnapshot;
  sequenceSnapshot: SequenceSnapshot;
  gamepadState: RobotGamepadState;
  hasStagedChanges: boolean;
  stagedFeasible: boolean;
  onApplyPose: () => void;
  onCancelStagedPose: () => void;
  onResetPose: () => void;
  onStartGait: () => void;
  onStopGait: () => void;
  onStopSequence: () => void;
}

function ControlsFooterAction({
  controlMode,
  inputSource,
  gaitSnapshot,
  sequenceSnapshot,
  gamepadState,
  hasStagedChanges,
  stagedFeasible,
  onApplyPose,
  onCancelStagedPose,
  onResetPose,
  onStartGait,
  onStopGait,
  onStopSequence,
}: ControlsFooterActionProps) {
  if (inputSource === "gamepad") {
    const blocked =
      (controlMode === "pose" &&
        (gaitSnapshot.active || sequenceSnapshot.active)) ||
      (controlMode === "gait" && sequenceSnapshot.active) ||
      (controlMode === "sequence" && gaitSnapshot.active);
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
        disabled={gaitSnapshot.active}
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
      );
    }
    return (
      <Button
        variant="secondary"
        size="lg"
        className="w-full"
        disabled={gaitSnapshot.active || sequenceSnapshot.active}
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
          disabled={sequenceSnapshot.active}
          onClick={onStartGait}
        >
          <PlayIcon className="size-4 fill-current" aria-hidden="true" />
          {m.gait_start_button()}
        </Button>
        <Button
          variant="secondary"
          size="lg"
          className="flex-1"
          disabled={sequenceSnapshot.active}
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
      disabled={sequenceSnapshot.active}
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
  activePoseSolution: RobotPoseSolution;
  hasStagedChanges: boolean;
  selectedGaitCommand: GaitCommand;
  selectedSequenceId: SequenceId;
  onStagePose: (pose: BodyPose) => void;
  onSelectPreset: (preset: BodyPosePreset) => void;
  onApplyPose: () => void;
  onCancelStagedPose: () => void;
  onResetPose: () => void;
  onEmergencyStop: () => void;
  onSetGaitType: (type: GaitType) => void;
  onSelectDirection: (command: GaitCommand) => void;
  onSetImuLeveling: (enabled: boolean) => void;
  onSetGaitEffectsEnabled: (enabled: boolean) => void;
  onSetGaitSpeedScale: (scale: number) => void;
  onStartGait: () => void;
  onStopGait: () => void;
  onStartSequence: (id: SequenceId) => void;
  onStopSequence: () => void;
  onSetSequenceSpeedScale: (scale: number) => void;
  onSetSequenceEffectsEnabled: (enabled: boolean) => void;
}

export function RobotControlsDrawer({
  config,
  drawerOpen,
  onCloseDrawer,
  hubSnapshot,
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
  activePoseSolution,
  hasStagedChanges,
  selectedGaitCommand,
  selectedSequenceId,
  onStagePose,
  onSelectPreset,
  onApplyPose,
  onCancelStagedPose,
  onResetPose,
  onEmergencyStop,
  onSetGaitType,
  onSelectDirection,
  onSetImuLeveling,
  onSetGaitEffectsEnabled,
  onSetGaitSpeedScale,
  onStartGait,
  onStopGait,
  onStartSequence,
  onStopSequence,
  onSetSequenceSpeedScale,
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
            gaitSnapshot={gaitSnapshot}
            sequenceSnapshot={sequenceSnapshot}
            hasStagedChanges={hasStagedChanges}
            stagedFeasible={stagedSolution.feasible}
            activePoseFeasible={activePoseSolution.feasible}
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
              gaitSnapshot={gaitSnapshot}
              sequenceSnapshot={sequenceSnapshot}
              selectedSequenceId={selectedSequenceId}
              stability={stabilityAnalysis}
            />
          ) : controlMode === "sequence" ? (
            <SequencePanel
              snapshot={sequenceSnapshot}
              stability={stabilityAnalysis}
              disabled={!hubSnapshot.connected}
              lockedByGait={gaitSnapshot.active}
              onStartSequence={onStartSequence}
              onStopSequence={onStopSequence}
              onSetSpeedScale={onSetSequenceSpeedScale}
              onSetEffectsEnabled={onSetSequenceEffectsEnabled}
            />
          ) : controlMode === "pose" ? (
            <BodyPosePanel
              config={config}
              pose={stagedPose}
              connected={hubSnapshot.connected}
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
              lockedBySequence={sequenceSnapshot.active}
              onSetGaitType={onSetGaitType}
              onSelectDirection={onSelectDirection}
              onSetImuLeveling={onSetImuLeveling}
              onSetEffectsEnabled={onSetGaitEffectsEnabled}
              onSetSpeedScale={onSetGaitSpeedScale}
            />
          )}

          <div className="flex shrink-0 flex-col gap-2 border-t border-border px-4 py-3">
            <Button
              variant="destructive"
              size="lg"
              className="w-full"
              onClick={onEmergencyStop}
            >
              <OctagonXIcon className="size-4" />
              {m.controls_emergency_stop()}
            </Button>

            {hubSnapshot.allSlidersHomed && (
              <ControlsFooterAction
                controlMode={controlMode}
                inputSource={inputSource}
                gaitSnapshot={gaitSnapshot}
                sequenceSnapshot={sequenceSnapshot}
                gamepadState={gamepadState}
                hasStagedChanges={hasStagedChanges}
                stagedFeasible={stagedSolution.feasible}
                onApplyPose={onApplyPose}
                onCancelStagedPose={onCancelStagedPose}
                onResetPose={onResetPose}
                onStartGait={onStartGait}
                onStopGait={onStopGait}
                onStopSequence={onStopSequence}
              />
            )}
          </div>
        </div>
      ) : (
        <HubsRequiredState />
      )}
    </aside>
  );
}
