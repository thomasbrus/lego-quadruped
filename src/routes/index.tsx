import { createFileRoute } from "@tanstack/react-router";
import { BoxIcon, CrosshairIcon, SlidersHorizontalIcon } from "lucide-react";
import { useState } from "react";

import { BodyPosePanel } from "@/components/controls/body-pose-panel";
import { GeometryPanel } from "@/components/controls/geometry-panel";
import {
  SingleLegPanel,
  type SingleLegMode,
} from "@/components/controls/single-leg-panel";
import { AppHeader } from "@/components/layout/app-header";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { RobotViewport } from "@/components/viewport/robot-viewport";
import { m } from "@/paraglide/messages";
import {
  DEFAULT_ROBOT_CONFIG,
  LEG_IDS,
  computeNominalWorldFeet,
  createNeutralBodyPose,
  solveRobotBodyPose,
  type BodyPose,
  type LegId,
  type LegJointState,
  type Vec3,
} from "@/robot";

type CockpitTab = "pose" | "leg" | "geometry";

interface HomeSearch {
  tab?: CockpitTab;
  leg?: LegId;
  mode?: SingleLegMode;
}

const VALID_TABS: ReadonlySet<string> = new Set<CockpitTab>([
  "pose",
  "leg",
  "geometry",
]);
const VALID_LEGS: ReadonlySet<string> = new Set<LegId>(LEG_IDS);

function validateHomeSearch(search: Record<string, unknown>): HomeSearch {
  const tab =
    typeof search.tab === "string" &&
    VALID_TABS.has(search.tab) &&
    search.tab !== "pose"
      ? (search.tab as CockpitTab)
      : undefined;
  const leg =
    typeof search.leg === "string" &&
    VALID_LEGS.has(search.leg) &&
    search.leg !== "FL"
      ? (search.leg as LegId)
      : undefined;
  const mode = search.mode === "fk" ? "fk" : undefined;

  return {
    ...(tab !== undefined ? { tab } : {}),
    ...(leg !== undefined ? { leg } : {}),
    ...(mode !== undefined ? { mode } : {}),
  };
}

export const Route = createFileRoute("/")({
  validateSearch: validateHomeSearch,
  component: HomePage,
});

function HomePage() {
  const config = DEFAULT_ROBOT_CONFIG;
  const nominalFeet = computeNominalWorldFeet(config);
  const search = Route.useSearch();
  const navigate = Route.useNavigate();

  const activeTab: CockpitTab = search.tab ?? "pose";
  const activeLeg: LegId = search.leg ?? "FL";
  const singleLegMode: SingleLegMode = search.mode ?? "ik";

  const [bodyPose, setBodyPose] = useState<BodyPose>(() =>
    createNeutralBodyPose(config)
  );
  const [worldFeet, setWorldFeet] = useState<Record<LegId, Vec3>>(
    () => nominalFeet
  );
  const [jointOverrides, setJointOverrides] = useState<
    Partial<Record<LegId, LegJointState>>
  >({});

  const updateSearch = (patch: Partial<HomeSearch>) => {
    void navigate({
      search: (prev) => ({ ...prev, ...patch }),
      replace: true,
    });
  };

  const solution = solveRobotBodyPose(
    config,
    bodyPose,
    worldFeet,
    jointOverrides
  );

  const handleResetPose = () => {
    setBodyPose(createNeutralBodyPose(config));
    setWorldFeet(computeNominalWorldFeet(config));
    setJointOverrides({});
  };

  const handleSelectLegFromPose = (leg: LegId) => {
    updateSearch({
      tab: "leg",
      leg: leg === "FL" ? undefined : leg,
    });
  };

  const handleChangeSingleLegMode = (nextMode: SingleLegMode) => {
    updateSearch({ mode: nextMode === "ik" ? undefined : nextMode });
    if (nextMode === "fk") {
      setJointOverrides((prev) => ({
        ...prev,
        [activeLeg]: solution.legs[activeLeg].joints,
      }));
    } else {
      const achieved = solution.legs[activeLeg].achievedFootWorld;
      setWorldFeet((prev) => ({ ...prev, [activeLeg]: achieved }));
      setJointOverrides((prev) => {
        const next = { ...prev };
        delete next[activeLeg];
        return next;
      });
    }
  };

  const handleChangeFootTarget = (foot: Vec3) => {
    setWorldFeet((prev) => ({ ...prev, [activeLeg]: foot }));
    setJointOverrides((prev) => {
      if (!prev[activeLeg]) return prev;
      const next = { ...prev };
      delete next[activeLeg];
      return next;
    });
  };

  const handleChangeJoints = (joints: LegJointState) => {
    setJointOverrides((prev) => ({ ...prev, [activeLeg]: joints }));
  };

  const handleResetLeg = () => {
    setWorldFeet((prev) => ({ ...prev, [activeLeg]: nominalFeet[activeLeg] }));
    setJointOverrides((prev) => {
      const next = { ...prev };
      delete next[activeLeg];
      return next;
    });
  };

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-background text-foreground">
      <AppHeader
        rightSlot={
          <>
            <Badge variant="secondary">{m.header_sim_badge()}</Badge>
            <Badge variant={solution.allReachable ? "outline" : "destructive"}>
              {solution.allReachable
                ? m.header_status_reachable()
                : m.header_status_limited()}
            </Badge>
          </>
        }
      />

      <div className="flex min-h-0 flex-1 max-md:flex-col">
        <main className="relative flex min-h-0 flex-1">
          <RobotViewport
            config={config}
            solution={solution}
            selectedLeg={activeTab === "leg" ? activeLeg : null}
          />
        </main>

        <aside className="flex w-88 shrink-0 flex-col border-l border-border bg-card max-md:h-[46vh] max-md:w-full max-md:border-t max-md:border-l-0">
          <Tabs
            value={activeTab}
            onValueChange={(v) => {
              const nextTab = v as CockpitTab;
              updateSearch({ tab: nextTab === "pose" ? undefined : nextTab });
            }}
            className="flex min-h-0 flex-1 flex-col gap-0"
          >
            <div className="shrink-0 border-b border-border p-3">
              <TabsList className="w-full">
                <TabsTrigger value="pose">
                  <BoxIcon className="size-3.5" />
                  {m.tabs_body_pose()}
                </TabsTrigger>
                <TabsTrigger value="leg">
                  <CrosshairIcon className="size-3.5" />
                  {m.tabs_single_leg()}
                </TabsTrigger>
                <TabsTrigger value="geometry">
                  <SlidersHorizontalIcon className="size-3.5" />
                  {m.tabs_geometry()}
                </TabsTrigger>
              </TabsList>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto p-4">
              <TabsContent value="pose">
                <BodyPosePanel
                  config={config}
                  pose={bodyPose}
                  solution={solution}
                  onChangePose={setBodyPose}
                  onResetPose={handleResetPose}
                  onSelectLeg={handleSelectLegFromPose}
                />
              </TabsContent>

              <TabsContent value="leg">
                <SingleLegPanel
                  config={config}
                  activeLeg={activeLeg}
                  mode={singleLegMode}
                  nominalFootWorld={nominalFeet[activeLeg]}
                  targetFootWorld={worldFeet[activeLeg]}
                  solvedLeg={solution.legs[activeLeg]}
                  onSelectLeg={(leg) => {
                    updateSearch({ leg: leg === "FL" ? undefined : leg });
                    if (singleLegMode === "fk") {
                      setJointOverrides((prev) => ({
                        ...prev,
                        [leg]: prev[leg] ?? solution.legs[leg].joints,
                      }));
                    }
                  }}
                  onChangeMode={handleChangeSingleLegMode}
                  onChangeFootTarget={handleChangeFootTarget}
                  onChangeJoints={handleChangeJoints}
                  onResetLeg={handleResetLeg}
                />
              </TabsContent>

              <TabsContent value="geometry">
                <GeometryPanel config={config} />
              </TabsContent>
            </div>
          </Tabs>
        </aside>
      </div>
    </div>
  );
}
