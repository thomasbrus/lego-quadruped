import { Link, createFileRoute } from "@tanstack/react-router";
import { cn } from "cn";
import {
  CheckIcon,
  ChevronRightIcon,
  CpuIcon,
  Gamepad2Icon,
  MenuIcon,
  OctagonXIcon,
  PlayIcon,
  RotateCcwIcon,
  SlidersHorizontalIcon,
  SquareIcon,
  UnfoldHorizontalIcon,
  XIcon,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { DEFAULT_ROBOT_CONFIG } from "@/assembly";
import { BodyPosePanel } from "@/components/controls/body-pose-panel";
import { GaitPanel } from "@/components/controls/gait-panel";
import { GamepadPanel } from "@/components/controls/gamepad-panel";
import { SequencePanel } from "@/components/controls/sequence-panel";
import { AppHeader } from "@/components/layout/app-header";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { IconButton } from "@/components/ui/icon-button";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Text } from "@/components/ui/text";
import { RobotViewport } from "@/components/viewport/robot-viewport";
import {
  validateViewportDisplaySearch,
  type ViewportDisplaySearch,
  type ViewportOrientationMode,
} from "@/components/viewport/viewport-search";
import { useRobotGamepad } from "@/hooks/use-robot-gamepad";
import {
  getAverageHubImu,
  resolveDisplayMotorsByLeg,
  useDualHub,
} from "@/hubs";
import type { ControlMode, InputSource } from "@/lib/gamepad";
import { m } from "@/paraglide/messages";
import {
  LEG_IDS,
  analyzeRobotStability,
  computeNominalWorldFeet,
  createNeutralBodyPose,
  resolveBodyPosePreset,
  solveRobotBodyPose,
  solveRobotFromMotorAngles,
  type BodyPose,
  type BodyPosePreset,
  type GaitCommand,
  type LegId,
  type LegMotorAngles,
  type RobotPoseSolution,
  type SequenceId,
} from "@/robot";

export const Route = createFileRoute("/")({
  validateSearch: validateViewportDisplaySearch,
  component: RobotPage,
});

const DEFAULT_GAIT_COMMAND: GaitCommand = { vx: 1, vy: 0, yawRate: 0 };

function extractMotorsByLeg(
  solution: RobotPoseSolution
): Record<LegId, LegMotorAngles> {
  const motors = {} as Record<LegId, LegMotorAngles>;
  for (const id of LEG_IDS) {
    motors[id] = solution.legs[id].motors;
  }
  return motors;
}

function areBodyPosesEqual(a: BodyPose, b: BodyPose, epsilon = 1e-4): boolean {
  return (
    Math.abs(a.position.x - b.position.x) < epsilon &&
    Math.abs(a.position.y - b.position.y) < epsilon &&
    Math.abs(a.position.z - b.position.z) < epsilon &&
    Math.abs(a.orientation.roll - b.orientation.roll) < epsilon &&
    Math.abs(a.orientation.pitch - b.orientation.pitch) < epsilon &&
    Math.abs(a.orientation.yaw - b.orientation.yaw) < epsilon
  );
}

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

function RobotPage() {
  const config = DEFAULT_ROBOT_CONFIG;
  const nominalFeet = computeNominalWorldFeet(config);
  const search = Route.useSearch();
  const navigate = Route.useNavigate();

  const showAxes = search.axes ?? false;
  const orientationMode: ViewportOrientationMode =
    search.orientation ?? "upright";
  const inverted = orientationMode === "inverted";
  const showStability = !inverted;

  const {
    controller,
    snapshot: hubSnapshot,
    gaitController,
    gaitSnapshot,
    sequenceController,
    sequenceSnapshot,
  } = useDualHub();

  const activeWorldFeet = gaitSnapshot.worldFootAnchors;
  const activeGroundedFeet = gaitSnapshot.active
    ? gaitSnapshot.groundedFeet
    : sequenceSnapshot.active
      ? sequenceSnapshot.groundedFeet
      : undefined;

  const getInitialPose = (): BodyPose =>
    hubSnapshot.connected && hubSnapshot.allSlidersHomed
      ? solveRobotFromMotorAngles(
          config,
          hubSnapshot.motorsByLeg,
          activeWorldFeet,
          { groundedFeet: activeGroundedFeet }
        ).bodyPose
      : createNeutralBodyPose(config);

  const [commandedPose, setCommandedPose] = useState<BodyPose>(getInitialPose);
  const [stagedPose, setStagedPose] = useState<BodyPose>(getInitialPose);
  const [selectedGaitCommand, setSelectedGaitCommand] =
    useState<GaitCommand>(DEFAULT_GAIT_COMMAND);
  const [controlMode, setControlMode] = useState<ControlMode>("pose");
  const [inputSource, setInputSource] = useState<InputSource>("on-screen");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const wasGaitActiveRef = useRef(gaitSnapshot.active);
  const wasSequenceActiveRef = useRef(sequenceSnapshot.active);

  useEffect(() => {
    if (wasGaitActiveRef.current && !gaitSnapshot.active) {
      const settled = solveRobotFromMotorAngles(
        config,
        controller.getSnapshot().motorsByLeg,
        gaitController.getSnapshot().worldFootAnchors
      );
      setCommandedPose(settled.bodyPose);
      setStagedPose(settled.bodyPose);
    }
    wasGaitActiveRef.current = gaitSnapshot.active;
  }, [config, controller, gaitController, gaitSnapshot.active]);

  useEffect(() => {
    if (wasSequenceActiveRef.current && !sequenceSnapshot.active) {
      const settled = solveRobotFromMotorAngles(
        config,
        controller.getSnapshot().motorsByLeg,
        gaitController.getSnapshot().worldFootAnchors
      );
      setCommandedPose(settled.bodyPose);
      setStagedPose(settled.bodyPose);
    }
    wasSequenceActiveRef.current = sequenceSnapshot.active;
  }, [config, controller, gaitController, sequenceSnapshot.active]);

  const updateSearch = (patch: Partial<ViewportDisplaySearch>) => {
    void navigate({
      search: (prev) => ({ ...prev, ...patch }),
      replace: true,
    });
  };

  useEffect(() => {
    if (!drawerOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setDrawerOpen(false);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [drawerOpen]);

  const actualSolution = solveRobotFromMotorAngles(
    config,
    resolveDisplayMotorsByLeg(config, hubSnapshot),
    activeWorldFeet,
    { groundedFeet: activeGroundedFeet }
  );
  const averageImu = getAverageHubImu(hubSnapshot);
  const stabilityAnalysis = analyzeRobotStability(config, actualSolution, {
    groundedFeet: activeGroundedFeet,
    imu: gaitSnapshot.imuLeveling ? averageImu : null,
  });
  const stagedSolution = solveRobotBodyPose(
    config,
    stagedPose,
    activeWorldFeet
  );
  const commandedSolution = solveRobotBodyPose(
    config,
    commandedPose,
    activeWorldFeet
  );

  const hasStagedChanges =
    !gaitSnapshot.active &&
    !sequenceSnapshot.active &&
    !areBodyPosesEqual(stagedPose, commandedPose);

  const ghostSolution = hasStagedChanges ? stagedSolution : null;

  const sampleLiveSolution = hubSnapshot.isMoving
    ? () => {
        const liveGait = gaitController.getSnapshot();
        const liveSequence = sequenceController.getSnapshot();
        return solveRobotFromMotorAngles(
          config,
          resolveDisplayMotorsByLeg(
            config,
            hubSnapshot,
            controller.getInterpolatedMotors()
          ),
          liveGait.worldFootAnchors,
          {
            groundedFeet: liveGait.active
              ? liveGait.groundedFeet
              : liveSequence.active
                ? liveSequence.groundedFeet
                : undefined,
          }
        );
      }
    : undefined;

  const executePose = (nextPose: BodyPose, resetOrigin = false) => {
    if (
      !hubSnapshot.connected ||
      !hubSnapshot.allSlidersHomed ||
      gaitSnapshot.active ||
      sequenceSnapshot.active
    ) {
      return;
    }
    if (resetOrigin) {
      gaitController.resetWorldOrigin();
    }
    const targetFeet = resetOrigin ? nominalFeet : activeWorldFeet;
    setStagedPose(nextPose);
    setCommandedPose(nextPose);
    const nextSolution = solveRobotBodyPose(config, nextPose, targetFeet);
    controller.moveToTargets(extractMotorsByLeg(nextSolution));
  };

  const handleSelectDirection = (command: GaitCommand) => {
    setSelectedGaitCommand(command);
    if (
      gaitSnapshot.active &&
      !gaitSnapshot.stopping &&
      hubSnapshot.connected &&
      hubSnapshot.allSlidersHomed
    ) {
      gaitController.start(command);
    }
  };

  const handleStartGait = () => {
    if (
      !hubSnapshot.connected ||
      !hubSnapshot.allSlidersHomed ||
      sequenceSnapshot.active
    ) {
      return;
    }
    setStagedPose(commandedPose);
    gaitController.start(selectedGaitCommand);
  };

  const handleStartSequence = (id: SequenceId) => {
    if (
      !hubSnapshot.connected ||
      !hubSnapshot.allSlidersHomed ||
      gaitSnapshot.active
    ) {
      return;
    }
    gaitController.resetWorldOrigin();
    setStagedPose(commandedPose);
    sequenceController.start(id);
  };

  const handleSelectPreset = (preset: BodyPosePreset) => {
    executePose(resolveBodyPosePreset(config, preset), true);
  };

  const handleApplyPose = () => {
    if (!stagedSolution.feasible) return;
    executePose(stagedPose, false);
  };

  const handleCancelStagedPose = () => {
    setStagedPose(commandedPose);
  };

  const handleResetPose = () => {
    executePose(createNeutralBodyPose(config), true);
  };

  const handleEmergencyStop = () => {
    sequenceController.abort();
    gaitController.abort();
    controller.emergencyStop();
    const stoppedSolution = solveRobotFromMotorAngles(
      config,
      controller.getSnapshot().motorsByLeg,
      gaitController.getSnapshot().worldFootAnchors
    );
    setCommandedPose(stoppedSolution.bodyPose);
    setStagedPose(stoppedSolution.bodyPose);
  };

  const handleGamepadTakeControl = () => {
    setStagedPose(commandedPose);
    if (sequenceController.getSnapshot().active) {
      sequenceController.requestStop();
    }
    if (controlMode === "sequence") {
      setControlMode("pose");
    }
    if (inputSource !== "gamepad") {
      if (gaitController.getSnapshot().active) {
        gaitController.requestStop();
      }
      setInputSource("gamepad");
    }
  };

  const gamepadState = useRobotGamepad({
    enabled: hubSnapshot.connected && hubSnapshot.allSlidersHomed,
    mode: controlMode,
    config,
    nominalFeet,
    currentHeightZ: commandedPose.position.z,
    currentLateralY: commandedPose.position.y,
    gaitController,
    onModeChange: setControlMode,
    onTakeControl: handleGamepadTakeControl,
    onLivePose: executePose,
    onResetPose: handleResetPose,
    onEmergencyStop: handleEmergencyStop,
  });

  const handleControlModeChange = (nextMode: ControlMode) => {
    if (nextMode === "sequence" && gamepadState.inControl) {
      gamepadState.releaseControl();
    }
    setControlMode(nextMode);
  };

  const handleInputSourceChange = (nextSource: InputSource) => {
    if (nextSource === inputSource) return;
    if (nextSource === "on-screen") {
      if (gamepadState.inControl) {
        gamepadState.releaseControl();
      }
    } else {
      setStagedPose(commandedPose);
      if (gaitController.getSnapshot().active) {
        gaitController.requestStop();
      }
    }
    setInputSource(nextSource);
  };

  const activePoseSolution = hasStagedChanges
    ? stagedSolution
    : commandedSolution;

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-background text-foreground">
      <AppHeader />

      <div className="relative flex min-h-0 flex-1">
        <main className="relative flex min-h-0 min-w-0 flex-1">
          <RobotViewport
            config={config}
            solution={actualSolution}
            ghostSolution={ghostSolution}
            sampleLiveSolution={sampleLiveSolution}
            groundedFeet={activeGroundedFeet ?? null}
            followRobot={gaitSnapshot.active}
            hubIndicators={hubSnapshot.hubs}
            showAxes={showAxes}
            onToggleAxes={() =>
              updateSearch({ axes: showAxes ? undefined : true })
            }
            showStability={showStability}
            inverted={inverted}
            orientationMode={orientationMode}
            onChangeOrientationMode={(nextMode) => {
              if (nextMode === "inverted" && gaitSnapshot.imuLeveling) {
                gaitController.setImuLeveling(false);
              }
              if (nextMode === "upright" && !gaitSnapshot.active) {
                gaitController.resetWorldOrigin();
              }
              updateSearch({
                orientation: nextMode === "upright" ? undefined : nextMode,
              });
            }}
            endControls={
              <IconButton
                variant="secondary"
                side="bottom"
                align="end"
                className="ml-1 md:hidden"
                label={m.controls_drawer_toggle()}
                aria-expanded={drawerOpen}
                aria-controls="body-pose-drawer"
                onClick={() => setDrawerOpen((open) => !open)}
              >
                <MenuIcon className="size-4" />
              </IconButton>
            }
          />
        </main>

        {drawerOpen && (
          <div
            aria-hidden="true"
            className="absolute inset-0 z-20 bg-black/50 md:hidden"
            onClick={() => setDrawerOpen(false)}
          />
        )}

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
              {!hubSnapshot.connected ? (
                <Badge variant="secondary">
                  {m.hubs_status_disconnected()}
                </Badge>
              ) : hubSnapshot.isHoming ? (
                <Badge variant="secondary">
                  {m.calibration_status_homing()}
                </Badge>
              ) : !hubSnapshot.allSlidersHomed ? (
                <Badge variant="secondary">
                  {m.calibration_status_unhomed()}
                </Badge>
              ) : gaitSnapshot.active ? (
                <Badge variant="secondary">{m.gait_status_walking()}</Badge>
              ) : sequenceSnapshot.active ? (
                <Badge variant="secondary">{m.sequence_status_running()}</Badge>
              ) : hasStagedChanges && !stagedSolution.feasible ? (
                <Badge variant="destructive">{m.pose_status_limited()}</Badge>
              ) : hubSnapshot.isMoving ? (
                <Badge variant="secondary">{m.pose_status_moving()}</Badge>
              ) : (
                <Badge
                  variant={
                    activePoseSolution.feasible ? "success" : "destructive"
                  }
                >
                  {activePoseSolution.feasible && (
                    <CheckIcon data-icon="inline-start" aria-hidden="true" />
                  )}
                  {activePoseSolution.feasible
                    ? m.pose_status_feasible()
                    : m.pose_status_limited()}
                </Badge>
              )}
              <IconButton
                side="bottom"
                align="end"
                className="md:hidden"
                label={m.common_close()}
                onClick={() => setDrawerOpen(false)}
              >
                <XIcon className="size-4" />
              </IconButton>
            </div>
          </div>

          {hubSnapshot.connected ? (
            <div className="flex min-h-0 flex-1 flex-col">
              <Tabs
                value={controlMode}
                onValueChange={(value) =>
                  handleControlModeChange(value as ControlMode)
                }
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

              {controlMode !== "sequence" && (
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
                            <Gamepad2Icon
                              className="size-3.5"
                              aria-hidden="true"
                            />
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
                    onValueChange={handleInputSourceChange}
                  />
                </div>
              )}

              {!hubSnapshot.allSlidersHomed ? (
                <HomingRequiredState />
              ) : controlMode === "sequence" ? (
                <SequencePanel
                  snapshot={sequenceSnapshot}
                  stability={stabilityAnalysis}
                  disabled={!hubSnapshot.connected}
                  lockedByGait={gaitSnapshot.active}
                  onStartSequence={handleStartSequence}
                  onStopSequence={() => sequenceController.requestStop()}
                  onSetSpeedScale={(scale) =>
                    sequenceController.setSpeedScale(scale)
                  }
                  onSetEffectsEnabled={(enabled) =>
                    sequenceController.setEffectsEnabled(enabled)
                  }
                />
              ) : inputSource === "gamepad" ? (
                <GamepadPanel
                  mode={controlMode}
                  gamepadState={gamepadState}
                  gaitSnapshot={gaitSnapshot}
                  stability={stabilityAnalysis}
                />
              ) : controlMode === "pose" ? (
                <BodyPosePanel
                  config={config}
                  pose={stagedPose}
                  connected={hubSnapshot.connected}
                  lockedByGait={gaitSnapshot.active}
                  lockedBySequence={sequenceSnapshot.active}
                  onStagePose={setStagedPose}
                  onSelectPreset={handleSelectPreset}
                />
              ) : (
                <GaitPanel
                  snapshot={gaitSnapshot}
                  selectedCommand={selectedGaitCommand}
                  stability={stabilityAnalysis}
                  disabled={!hubSnapshot.connected}
                  lockedBySequence={sequenceSnapshot.active}
                  onSetGaitType={(type) => gaitController.setGaitType(type)}
                  onSelectDirection={handleSelectDirection}
                  onSetImuLeveling={(enabled) =>
                    gaitController.setImuLeveling(enabled)
                  }
                  onSetSpeedScale={(scale) =>
                    gaitController.setSpeedScale(scale)
                  }
                />
              )}

              <div className="flex shrink-0 flex-col gap-2 border-t border-border px-4 py-3">
                <Button
                  variant="destructive"
                  size="lg"
                  className="w-full"
                  onClick={handleEmergencyStop}
                >
                  <OctagonXIcon className="size-4" />
                  {m.controls_emergency_stop()}
                </Button>

                {hubSnapshot.allSlidersHomed &&
                  (controlMode === "sequence" ? (
                    sequenceSnapshot.active ? (
                      <Button
                        variant="secondary"
                        size="lg"
                        className="w-full"
                        disabled={sequenceSnapshot.stopping}
                        onClick={() => sequenceController.requestStop()}
                      >
                        <SquareIcon className="size-4" aria-hidden="true" />
                        {sequenceSnapshot.stopping
                          ? m.sequence_stopping_button()
                          : m.common_stop()}
                      </Button>
                    ) : (
                      <Button
                        variant="secondary"
                        size="lg"
                        className="w-full"
                        disabled={gaitSnapshot.active}
                        onClick={handleResetPose}
                      >
                        <RotateCcwIcon className="size-4" />
                        {m.pose_reset_button()}
                      </Button>
                    )
                  ) : inputSource === "gamepad" ? (
                    gamepadState.inControl ? (
                      <Button
                        type="button"
                        variant="secondary"
                        size="lg"
                        className="w-full"
                        disabled={
                          (controlMode === "pose" && gaitSnapshot.active) ||
                          sequenceSnapshot.active
                        }
                        onClick={() => gamepadState.releaseControl()}
                      >
                        <SquareIcon className="size-4" aria-hidden="true" />
                        {m.gamepad_release_control_button()}
                      </Button>
                    ) : (
                      <Button
                        type="button"
                        variant="default"
                        size="lg"
                        className="w-full"
                        disabled={
                          (controlMode === "pose" && gaitSnapshot.active) ||
                          sequenceSnapshot.active ||
                          gamepadState.activeGamepad === null
                        }
                        onClick={() => gamepadState.takeControl()}
                      >
                        <PlayIcon
                          className="size-4 fill-current"
                          aria-hidden="true"
                        />
                        {m.gamepad_take_control_button()}
                      </Button>
                    )
                  ) : controlMode === "pose" ? (
                    hasStagedChanges ? (
                      <div className="flex items-center gap-2">
                        <Button
                          variant="default"
                          size="lg"
                          className="flex-1"
                          disabled={!stagedSolution.feasible}
                          onClick={handleApplyPose}
                        >
                          <CheckIcon className="size-4" />
                          {m.pose_apply_button()}
                        </Button>
                        <Button
                          variant="secondary"
                          size="lg"
                          onClick={handleCancelStagedPose}
                        >
                          {m.common_cancel()}
                        </Button>
                      </div>
                    ) : (
                      <Button
                        variant="secondary"
                        size="lg"
                        className="w-full"
                        disabled={
                          gaitSnapshot.active || sequenceSnapshot.active
                        }
                        onClick={handleResetPose}
                      >
                        <RotateCcwIcon className="size-4" />
                        {m.pose_reset_button()}
                      </Button>
                    )
                  ) : gaitSnapshot.active ? (
                    <Button
                      variant="secondary"
                      size="lg"
                      className="w-full"
                      disabled={gaitSnapshot.stopping}
                      onClick={() => gaitController.requestStop()}
                    >
                      <SquareIcon className="size-4" aria-hidden="true" />
                      {gaitSnapshot.stopping
                        ? m.gait_stopping_button()
                        : m.common_stop()}
                    </Button>
                  ) : (
                    <Button
                      variant="default"
                      size="lg"
                      className="w-full"
                      disabled={sequenceSnapshot.active}
                      onClick={handleStartGait}
                    >
                      <PlayIcon
                        className="size-4 fill-current"
                        aria-hidden="true"
                      />
                      {m.gait_start_button()}
                    </Button>
                  ))}
              </div>
            </div>
          ) : (
            <HubsRequiredState />
          )}
        </aside>
      </div>
    </div>
  );
}
