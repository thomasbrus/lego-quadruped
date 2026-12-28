import { Link, createFileRoute } from "@tanstack/react-router";
import { cn } from "cn";
import {
  CheckIcon,
  ChevronRightIcon,
  CpuIcon,
  HomeIcon,
  MenuIcon,
  OctagonXIcon,
  XIcon,
} from "lucide-react";
import { useEffect, useState } from "react";

import { DEFAULT_ROBOT_CONFIG } from "@/assembly";
import { BodyPosePanel } from "@/components/controls/body-pose-panel";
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
  isSameHardwareHighlight,
  useDualHub,
  type HardwareHighlight,
} from "@/hubs";
import { m } from "@/paraglide/messages";
import {
  LEG_IDS,
  computeNominalWorldFeet,
  createNeutralBodyPose,
  resolveBodyPosePreset,
  solveRobotBodyPose,
  solveRobotFromMotorAngles,
  type BodyPose,
  type BodyPosePreset,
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
        to="/hubs"
        className={cn(
          buttonVariants({ variant: "default", size: "lg" }),
          "w-full"
        )}
      >
        {m.controls_hubs_required_action()}
        <ChevronRightIcon className="size-4" aria-hidden="true" />
      </Link>
    </EmptyState>
  );
}

function HomingRequiredState({
  isHoming,
  onHomeSliders,
}: {
  isHoming: boolean;
  onHomeSliders: () => void;
}) {
  return (
    <EmptyState
      icon={
        <HomeIcon className="size-5 text-muted-foreground" aria-hidden="true" />
      }
      title={m.controls_homing_required_title()}
      description={m.controls_homing_required_description()}
    >
      <div className="flex w-full flex-col gap-2">
        <Button
          variant="default"
          size="lg"
          className="w-full"
          disabled={isHoming}
          onClick={onHomeSliders}
        >
          <HomeIcon className="size-4" aria-hidden="true" />
          {isHoming
            ? m.calibration_sliders_homing_button()
            : m.controls_homing_required_action()}
        </Button>
        <Link
          to="/hubs"
          className={cn(
            buttonVariants({ variant: "outline", size: "lg" }),
            "w-full"
          )}
        >
          {m.controls_homing_open_hubs()}
          <ChevronRightIcon className="size-4" aria-hidden="true" />
        </Link>
      </div>
    </EmptyState>
  );
}

function RobotPage() {
  const config = DEFAULT_ROBOT_CONFIG;
  const nominalFeet = computeNominalWorldFeet(config);
  const search = Route.useSearch();
  const navigate = Route.useNavigate();

  const showAxes = search.axes ?? true;

  const { controller, snapshot: hubSnapshot } = useDualHub();

  const [commandedPose, setCommandedPose] = useState<BodyPose>(() =>
    createNeutralBodyPose(config)
  );
  const [stagedPose, setStagedPose] = useState<BodyPose>(() =>
    createNeutralBodyPose(config)
  );
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [selectedHighlight, setSelectedHighlight] =
    useState<HardwareHighlight | null>(null);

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
    hubSnapshot.motorsByLeg,
    nominalFeet
  );
  const stagedSolution = solveRobotBodyPose(config, stagedPose, nominalFeet);
  const commandedSolution = solveRobotBodyPose(
    config,
    commandedPose,
    nominalFeet
  );

  const hasStagedChanges = !areBodyPosesEqual(stagedPose, commandedPose);

  const ghostSolution = hasStagedChanges ? stagedSolution : null;

  const sampleLiveSolution = hubSnapshot.isMoving
    ? () =>
        solveRobotFromMotorAngles(
          config,
          controller.getInterpolatedMotors(),
          nominalFeet
        )
    : undefined;

  const executePose = (nextPose: BodyPose) => {
    if (!hubSnapshot.connected || !hubSnapshot.allSlidersHomed) return;
    setStagedPose(nextPose);
    setCommandedPose(nextPose);
    const nextSolution = solveRobotBodyPose(config, nextPose, nominalFeet);
    controller.moveToTargets(extractMotorsByLeg(nextSolution));
  };

  const handleHomeSliders = async () => {
    await controller.homeSliders();
    const homedSolution = solveRobotFromMotorAngles(
      config,
      controller.getSnapshot().motorsByLeg,
      nominalFeet
    );
    setCommandedPose(homedSolution.bodyPose);
    setStagedPose(homedSolution.bodyPose);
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
    controller.emergencyStop();
    const stoppedSolution = solveRobotFromMotorAngles(
      config,
      controller.getSnapshot().motorsByLeg,
      nominalFeet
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
            highlight={hubSnapshot.connected ? selectedHighlight : null}
            onClearHighlight={() => setSelectedHighlight(null)}
            showAxes={showAxes}
            onToggleAxes={() =>
              updateSearch({ axes: showAxes ? false : undefined })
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
                      onStagePose={setStagedPose}
                      onSelectPreset={handleSelectPreset}
                      onApplyPose={handleApplyPose}
                      onCancelStagedPose={handleCancelStagedPose}
                      onResetPose={handleResetPose}
                    />
                  ) : (
                    <HomingRequiredState
                      isHoming={hubSnapshot.isHoming}
                      onHomeSliders={() => {
                        void handleHomeSliders();
                      }}
                    />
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
