import { createFileRoute } from "@tanstack/react-router";
import { cn } from "cn";
import { CheckIcon, MenuIcon, OctagonXIcon, XIcon } from "lucide-react";
import { useEffect, useState } from "react";

import { BodyPosePanel } from "@/components/controls/body-pose-panel";
import { HubsPanel } from "@/components/controls/hubs-panel";
import { AppHeader } from "@/components/layout/app-header";
import {
  validatePreviewDisplaySearch,
  type PreviewDisplaySearch,
} from "@/components/parts/preview-search";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Text } from "@/components/ui/text";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { RobotViewport } from "@/components/viewport/robot-viewport";
import { useDualHub, type HardwareHighlight } from "@/hubs";
import { m } from "@/paraglide/messages";
import {
  DEFAULT_ROBOT_CONFIG,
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
  validateSearch: validatePreviewDisplaySearch,
  component: HomePage,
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

function isSameHighlight(
  a: HardwareHighlight | null,
  b: HardwareHighlight
): boolean {
  if (!a || a.kind !== b.kind || a.hubId !== b.hubId) return false;
  if (a.kind === "port" && b.kind === "port") {
    return a.port === b.port;
  }
  return true;
}

function HomePage() {
  const config = DEFAULT_ROBOT_CONFIG;
  const nominalFeet = computeNominalWorldFeet(config);
  const search = Route.useSearch();
  const navigate = Route.useNavigate();

  const showAxes = search.axes ?? true;

  const [initialMotors] = useState(() => {
    const neutral = createNeutralBodyPose(config);
    return extractMotorsByLeg(solveRobotBodyPose(config, neutral, nominalFeet));
  });

  const { controller, snapshot: hubSnapshot } = useDualHub(initialMotors);

  const [commandedPose, setCommandedPose] = useState<BodyPose>(() =>
    createNeutralBodyPose(config)
  );
  const [stagedPose, setStagedPose] = useState<BodyPose>(() =>
    createNeutralBodyPose(config)
  );
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [hoveredHighlight, setHoveredHighlight] =
    useState<HardwareHighlight | null>(null);
  const [pinnedHighlight, setPinnedHighlight] =
    useState<HardwareHighlight | null>(null);

  const activeHighlight = hoveredHighlight ?? pinnedHighlight;

  const handleTogglePinHighlight = (target: HardwareHighlight) => {
    setPinnedHighlight((prev) =>
      isSameHighlight(prev, target) ? null : target
    );
  };

  const updateSearch = (patch: Partial<PreviewDisplaySearch>) => {
    void navigate({
      search: (prev) => ({ ...prev, ...patch }),
      replace: true,
    });
  };

  useEffect(() => {
    if (!drawerOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setDrawerOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [drawerOpen]);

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
    setStagedPose(nextPose);
    setCommandedPose(nextPose);
    const nextSolution = solveRobotBodyPose(config, nextPose, nominalFeet);
    controller.moveToTargets(extractMotorsByLeg(nextSolution));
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
            highlight={activeHighlight}
            showAxes={showAxes}
            onToggleAxes={() =>
              updateSearch({ axes: showAxes ? false : undefined })
            }
            endControls={
              <Tooltip>
                <TooltipTrigger
                  render={
                    <Button
                      variant="secondary"
                      size="icon-sm"
                      className="ml-1 md:hidden"
                      aria-label={m.pose_controls_toggle()}
                      aria-expanded={drawerOpen}
                      aria-controls="body-pose-drawer"
                      onClick={() => setDrawerOpen((open) => !open)}
                    />
                  }
                >
                  <MenuIcon className="size-4" />
                </TooltipTrigger>
                <TooltipContent side="bottom" align="end">
                  {m.pose_controls_toggle()}
                </TooltipContent>
              </Tooltip>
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
          aria-label={m.pose_panel_title()}
          className={cn(
            "flex w-88 shrink-0 flex-col border-l border-border bg-card",
            drawerOpen
              ? "max-md:absolute max-md:inset-y-0 max-md:right-0 max-md:z-30 max-md:max-w-[calc(100vw-2.5rem)] max-md:shadow-xl"
              : "max-md:hidden"
          )}
        >
          <div className="flex shrink-0 items-center justify-between gap-2 border-b border-border px-4 py-3">
            <Text as="h2" variant="heading">
              {m.pose_panel_title()}
            </Text>
            <div className="flex items-center gap-2">
              {hasStagedChanges && !stagedSolution.feasible ? (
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
              <Tooltip>
                <TooltipTrigger
                  render={
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      className="md:hidden"
                      aria-label={m.common_close()}
                      onClick={() => setDrawerOpen(false)}
                    />
                  }
                >
                  <XIcon className="size-4" />
                </TooltipTrigger>
                <TooltipContent side="bottom" align="end">
                  {m.common_close()}
                </TooltipContent>
              </Tooltip>
            </div>
          </div>

          <div className="shrink-0 border-b border-border px-4 py-3">
            <Button
              variant="destructive"
              size="lg"
              className="w-full"
              disabled={!hubSnapshot.connected}
              onClick={handleEmergencyStop}
            >
              <OctagonXIcon className="size-4" />
              {m.pose_emergency_stop()}
            </Button>
          </div>

          <Tabs
            defaultValue="pose"
            onValueChange={(nextTab) => {
              if (nextTab !== "hubs") {
                setHoveredHighlight(null);
                setPinnedHighlight(null);
              }
            }}
            className="flex min-h-0 flex-1 flex-col gap-0"
          >
            <div className="shrink-0 border-b border-border px-4 py-2">
              <TabsList className="w-full">
                <TabsTrigger value="pose">{m.pose_tab_pose()}</TabsTrigger>
                <TabsTrigger value="hubs">{m.pose_tab_hubs()}</TabsTrigger>
              </TabsList>
            </div>

            <TabsContent
              value="pose"
              className="min-h-0 flex-1 overflow-y-auto p-4"
            >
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
            </TabsContent>

            <TabsContent
              value="hubs"
              className="min-h-0 flex-1 overflow-y-auto p-4"
            >
              <HubsPanel
                snapshot={hubSnapshot}
                activeHighlight={activeHighlight}
                pinnedHighlight={pinnedHighlight}
                onHoverHighlight={setHoveredHighlight}
                onTogglePinHighlight={handleTogglePinHighlight}
              />
            </TabsContent>
          </Tabs>
        </aside>
      </div>
    </div>
  );
}
