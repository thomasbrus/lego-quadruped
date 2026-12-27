import { createFileRoute } from "@tanstack/react-router";
import { cn } from "cn";
import { CheckIcon, MenuIcon, XIcon } from "lucide-react";
import { useEffect, useState } from "react";

import { BodyPosePanel } from "@/components/controls/body-pose-panel";
import { AppHeader } from "@/components/layout/app-header";
import {
  validatePreviewDisplaySearch,
  type PreviewDisplaySearch,
} from "@/components/parts/preview-search";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Text } from "@/components/ui/text";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { RobotViewport } from "@/components/viewport/robot-viewport";
import { m } from "@/paraglide/messages";
import {
  DEFAULT_ROBOT_CONFIG,
  computeNominalWorldFeet,
  createNeutralBodyPose,
  solveRobotBodyPose,
  type BodyPose,
} from "@/robot";

export const Route = createFileRoute("/")({
  validateSearch: validatePreviewDisplaySearch,
  component: HomePage,
});

function HomePage() {
  const config = DEFAULT_ROBOT_CONFIG;
  const nominalFeet = computeNominalWorldFeet(config);
  const search = Route.useSearch();
  const navigate = Route.useNavigate();

  const showAxes = search.axes ?? true;

  const [bodyPose, setBodyPose] = useState<BodyPose>(() =>
    createNeutralBodyPose(config)
  );
  const [drawerOpen, setDrawerOpen] = useState(false);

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

  const solution = solveRobotBodyPose(config, bodyPose, nominalFeet);

  const handleResetPose = () => {
    setBodyPose(createNeutralBodyPose(config));
  };

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-background text-foreground">
      <AppHeader />

      <div className="relative flex min-h-0 flex-1">
        <main className="relative flex min-h-0 flex-1">
          <RobotViewport
            config={config}
            solution={solution}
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
              <Badge variant={solution.feasible ? "success" : "destructive"}>
                {solution.feasible && (
                  <CheckIcon data-icon="inline-start" aria-hidden="true" />
                )}
                {solution.feasible
                  ? m.pose_status_feasible()
                  : m.pose_status_limited()}
              </Badge>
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

          <div className="min-h-0 flex-1 overflow-y-auto p-4">
            <BodyPosePanel
              config={config}
              pose={bodyPose}
              solution={solution}
              onChangePose={setBodyPose}
              onResetPose={handleResetPose}
            />
          </div>
        </aside>
      </div>
    </div>
  );
}
