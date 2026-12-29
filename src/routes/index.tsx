import { Link, createFileRoute } from "@tanstack/react-router";
import { cn } from "cn";
import {
  CheckIcon,
  ChevronRightIcon,
  CpuIcon,
  MenuIcon,
  OctagonXIcon,
  UnfoldHorizontalIcon,
  XIcon,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { DEFAULT_ROBOT_CONFIG } from "@/assembly";
import { BodyPosePanel } from "@/components/controls/body-pose-panel";
import { GaitPanel } from "@/components/controls/gait-panel";
import { HubsPanel } from "@/components/controls/hubs-panel";
import { AppHeader } from "@/components/layout/app-header";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { IconButton } from "@/components/ui/icon-button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Text } from "@/components/ui/text";
import { RobotViewport } from "@/components/viewport/robot-viewport";
import {
  validateViewportDisplaySearch,
  type ViewportDisplaySearch,
} from "@/components/viewport/viewport-search";
import {
  getAverageHubImu,
  isSameHardwareHighlight,
  resolveDisplayMotorsByLeg,
  useDualHub,
  type HardwareHighlight,
} from "@/hubs";
import { m } from "@/paraglide/messages";
import {
  LEG_IDS,
  analyzeRobotStability,
  computeNominalWorldFeet,
  createNeutralBodyPose,
  isGaitCommandZero,
  resolveBodyPosePreset,
  solveRobotBodyPose,
  solveRobotFromMotorAngles,
  type BodyPose,
  type BodyPosePreset,
  type GaitCommand,
  type LegId,
  type LegMotorAngles,
  type RobotPoseSolution,
} from "@/robot";

export const Route = createFileRoute("/")({
  validateSearch: validateViewportDisplaySearch,
  component: RobotPage,
});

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

  const showAxes = search.axes ?? true;
  const showStability = search.stability ?? false;

  const {
    controller,
    snapshot: hubSnapshot,
    gaitController,
    gaitSnapshot,
  } = useDualHub();

  const activeWorldFeet = gaitSnapshot.worldFootAnchors;
  const activeGroundedFeet = gaitSnapshot.active
    ? gaitSnapshot.groundedFeet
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
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [selectedHighlight, setSelectedHighlight] =
    useState<HardwareHighlight | null>(null);
  const wasGaitActiveRef = useRef(gaitSnapshot.active);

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

  const handleToggleHighlight = (target: HardwareHighlight) => {
    setSelectedHighlight((prev) =>
      isSameHardwareHighlight(prev, target) ? null : target
    );
  };

  const updateSearch = (patch: Partial<ViewportDisplaySearch>) => {
    void navigate({
      search: (prev) => ({ ...prev, ...patch }),
      replace: true,
    });
  };

  useEffect(() => {
    if (!drawerOpen && !selectedHighlight) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (drawerOpen) {
        setDrawerOpen(false);
      } else {
        setSelectedHighlight(null);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [drawerOpen, selectedHighlight]);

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
  const stagedSolution = solveRobotBodyPose(config, stagedPose, nominalFeet);
  const commandedSolution = solveRobotBodyPose(
    config,
    commandedPose,
    nominalFeet
  );

  const hasStagedChanges =
    !gaitSnapshot.active && !areBodyPosesEqual(stagedPose, commandedPose);

  const ghostSolution = hasStagedChanges ? stagedSolution : null;

  const sampleLiveSolution = hubSnapshot.isMoving
    ? () => {
        const liveGait = gaitController.getSnapshot();
        return solveRobotFromMotorAngles(
          config,
          resolveDisplayMotorsByLeg(
            config,
            hubSnapshot,
            controller.getInterpolatedMotors()
          ),
          liveGait.worldFootAnchors,
          {
            groundedFeet: liveGait.active ? liveGait.groundedFeet : undefined,
          }
        );
      }
    : undefined;

  const executePose = (nextPose: BodyPose) => {
    if (
      !hubSnapshot.connected ||
      !hubSnapshot.allSlidersHomed ||
      gaitSnapshot.active
    ) {
      return;
    }
    gaitController.resetWorldOrigin();
    setStagedPose(nextPose);
    setCommandedPose(nextPose);
    const nextSolution = solveRobotBodyPose(config, nextPose, nominalFeet);
    controller.moveToTargets(extractMotorsByLeg(nextSolution));
  };

  const handleSelectDirection = (command: GaitCommand) => {
    if (!hubSnapshot.connected || !hubSnapshot.allSlidersHomed) return;
    setStagedPose(commandedPose);
    gaitController.start(command);
  };

  const handleNextPhase = () => {
    if (!hubSnapshot.connected || !hubSnapshot.allSlidersHomed) return;
    setStagedPose(commandedPose);
    const fallbackCommand: GaitCommand = isGaitCommandZero(gaitSnapshot.command)
      ? { vx: 1, vy: 0, yawRate: 0 }
      : gaitSnapshot.command;
    gaitController.triggerNextPhase(fallbackCommand);
  };

  const handleSelectPreset = (preset: BodyPosePreset) => {
    executePose(resolveBodyPosePreset(config, preset));
  };

  const handleApplyPose = () => {
    if (!stagedSolution.feasible) return;
    executePose(stagedPose);
  };

  const handleCancelStagedPose = () => {
    setStagedPose(commandedPose);
  };

  const handleResetPose = () => {
    executePose(createNeutralBodyPose(config));
  };

  const handleEmergencyStop = () => {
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
            highlight={hubSnapshot.connected ? selectedHighlight : null}
            onClearHighlight={() => setSelectedHighlight(null)}
            showAxes={showAxes}
            onToggleAxes={() =>
              updateSearch({ axes: showAxes ? false : undefined })
            }
            showStability={showStability}
            onToggleStability={() =>
              updateSearch({ stability: showStability ? undefined : true })
            }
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
                <Badge variant="secondary">
                  {gaitSnapshot.awaitingStep
                    ? m.gait_status_paused()
                    : m.gait_status_walking()}
                </Badge>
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
            <>
              <div className="shrink-0 border-b border-border px-4 py-3">
                <Button
                  variant="destructive"
                  size="lg"
                  className="w-full"
                  onClick={handleEmergencyStop}
                >
                  <OctagonXIcon className="size-4" />
                  {m.controls_emergency_stop()}
                </Button>
              </div>

              <Tabs
                defaultValue="pose"
                className="flex min-h-0 flex-1 flex-col gap-0"
              >
                <div className="shrink-0 border-b border-border px-4 py-2">
                  <TabsList className="w-full">
                    <TabsTrigger value="pose">
                      {m.controls_tab_pose()}
                    </TabsTrigger>
                    <TabsTrigger value="gait">
                      {m.controls_tab_gait()}
                    </TabsTrigger>
                    <TabsTrigger value="hubs">
                      {m.controls_tab_hubs()}
                    </TabsTrigger>
                  </TabsList>
                </div>

                <TabsContent
                  value="pose"
                  className="flex min-h-0 flex-1 flex-col data-hidden:hidden"
                >
                  {hubSnapshot.allSlidersHomed ? (
                    <BodyPosePanel
                      config={config}
                      pose={stagedPose}
                      hasStagedChanges={hasStagedChanges}
                      isStagedFeasible={stagedSolution.feasible}
                      connected={hubSnapshot.connected}
                      lockedByGait={gaitSnapshot.active}
                      onStagePose={setStagedPose}
                      onSelectPreset={handleSelectPreset}
                      onApplyPose={handleApplyPose}
                      onCancelStagedPose={handleCancelStagedPose}
                      onResetPose={handleResetPose}
                    />
                  ) : (
                    <HomingRequiredState />
                  )}
                </TabsContent>

                <TabsContent
                  value="gait"
                  className="flex min-h-0 flex-1 flex-col data-hidden:hidden"
                >
                  {hubSnapshot.allSlidersHomed ? (
                    <GaitPanel
                      snapshot={gaitSnapshot}
                      stability={stabilityAnalysis}
                      disabled={!hubSnapshot.connected}
                      onSetGaitType={(type) => gaitController.setGaitType(type)}
                      onSelectDirection={handleSelectDirection}
                      onSetExecutionMode={(mode) =>
                        gaitController.setExecutionMode(mode)
                      }
                      onSetImuLeveling={(enabled) =>
                        gaitController.setImuLeveling(enabled)
                      }
                      onSetSpeedScale={(scale) =>
                        gaitController.setSpeedScale(scale)
                      }
                      onNextPhase={handleNextPhase}
                      onRequestStop={() => gaitController.requestStop()}
                    />
                  ) : (
                    <HomingRequiredState />
                  )}
                </TabsContent>

                <TabsContent
                  value="hubs"
                  className="min-h-0 flex-1 overflow-y-auto p-4"
                >
                  <HubsPanel
                    snapshot={hubSnapshot}
                    selectedHighlight={selectedHighlight}
                    onToggleHighlight={handleToggleHighlight}
                  />
                </TabsContent>
              </Tabs>
            </>
          ) : (
            <HubsRequiredState />
          )}
        </aside>
      </div>
    </div>
  );
}
