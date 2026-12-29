import { CpuIcon, XIcon } from "lucide-react";
import { type ReactNode, useEffect, useRef, useState } from "react";

import {
  getHubTitle,
  getLegLabel,
  getRoleLabel,
} from "@/components/hubs/hub-labels";
import { PortBadge } from "@/components/hubs/hub-telemetry";
import { Badge } from "@/components/ui/badge";
import { IconButton } from "@/components/ui/icon-button";
import { Text } from "@/components/ui/text";
import type { HardwareHighlight } from "@/hubs";
import {
  clearHmrCameraState,
  readHmrCameraState,
  subscribeBeforeReload,
  writeHmrCameraState,
  type Vec3Tuple,
} from "@/lib/hmr-camera-state";
import { m } from "@/paraglide/messages";
import {
  analyzeRobotStability,
  type LegId,
  type RobotConfig,
  type RobotPoseSolution,
  type StabilityStatus,
} from "@/robot";

import { AxesToggleButton } from "./axes-toggle-button";
import { CameraToolbar } from "./camera-toolbar";
import type { DirectionalCameraView } from "./camera-view-popover";
import { CameraZoomControls } from "./camera-zoom-controls";
import {
  RobotScene,
  parseRobotCameraState,
  type RobotProjectionMode,
} from "./robot-scene";
import { StabilityToggleButton } from "./stability-toggle-button";

const ROBOT_CAMERA_STORAGE_KEY = "robot-viewport";

function ViewportHighlightPill({
  highlight,
  onClear,
}: {
  highlight: HardwareHighlight;
  onClear?: () => void;
}) {
  return (
    <div className="pointer-events-none absolute inset-x-2.5 bottom-3 flex justify-center">
      <div className="pointer-events-auto inline-flex max-w-full items-center gap-2 rounded-lg border border-border bg-card/90 py-1 pr-1 pl-2.5 shadow-sm">
        {highlight.kind === "hub" ? (
          <>
            <CpuIcon
              className="size-3.5 shrink-0 text-primary"
              aria-hidden="true"
            />
            <Text variant="label" className="truncate">
              {getHubTitle(highlight.hubId)}
            </Text>
          </>
        ) : (
          <>
            <PortBadge port={highlight.port} size="sm" />
            <Text variant="label" className="truncate">
              {m.viewport_highlight_port({
                hub: getHubTitle(highlight.hubId),
                leg: getLegLabel(highlight.legId),
                role: getRoleLabel(highlight.role),
              })}
            </Text>
          </>
        )}
        {onClear && (
          <IconButton
            side="top"
            align="center"
            label={m.viewport_highlight_clear()}
            onClick={onClear}
          >
            <XIcon className="size-3.5" />
          </IconButton>
        )}
      </div>
    </div>
  );
}

function getStabilityStatusLabel(status: StabilityStatus): string {
  switch (status) {
    case "stable":
      return m.viewport_stability_stable();
    case "marginal":
      return m.viewport_stability_marginal();
    case "unstable":
      return m.viewport_stability_unstable();
  }
}

function getStabilityBadgeVariant(
  status: StabilityStatus
): "success" | "secondary" | "destructive" {
  switch (status) {
    case "stable":
      return "success";
    case "marginal":
      return "secondary";
    case "unstable":
      return "destructive";
  }
}

function StabilityStatusPill({
  status,
  marginStuds,
}: {
  status: StabilityStatus;
  marginStuds: number;
}) {
  const formattedMargin = Number.isFinite(marginStuds)
    ? marginStuds.toFixed(1)
    : "—";

  return (
    <div className="pointer-events-none absolute bottom-3 left-3 flex items-center gap-2 rounded-lg border border-border bg-card/90 px-2.5 py-1.5 shadow-sm">
      <Badge variant={getStabilityBadgeVariant(status)}>
        {getStabilityStatusLabel(status)}
      </Badge>
      <Text variant="mono">
        {m.viewport_stability_margin({ margin: formattedMargin })}
      </Text>
    </div>
  );
}

interface RobotViewportProps {
  config: RobotConfig;
  solution: RobotPoseSolution;
  ghostSolution?: RobotPoseSolution | null;
  sampleLiveSolution?: () => RobotPoseSolution | null;
  groundedFeet?: Record<LegId, boolean> | null;
  followRobot?: boolean;
  highlight?: HardwareHighlight | null;
  onClearHighlight?: () => void;
  showAxes?: boolean;
  onToggleAxes?: () => void;
  showStability?: boolean;
  onToggleStability?: () => void;
  inverted?: boolean;
  defaultTarget?: Vec3Tuple;
  defaultCameraPos?: Vec3Tuple;
  persistCamera?: boolean;
  showToolbar?: boolean;
  endControls?: ReactNode;
}

export function RobotViewport({
  config,
  solution,
  ghostSolution = null,
  sampleLiveSolution,
  groundedFeet = null,
  followRobot = false,
  highlight = null,
  onClearHighlight,
  showAxes = true,
  onToggleAxes,
  showStability = false,
  onToggleStability,
  inverted = false,
  defaultTarget,
  defaultCameraPos,
  persistCamera = true,
  showToolbar = true,
  endControls,
}: RobotViewportProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<RobotScene | null>(null);
  const [webglUnavailable, setWebglUnavailable] = useState(false);
  const [projectionMode, setProjectionMode] =
    useState<RobotProjectionMode>("perspective");

  const handleSelectView = (view: DirectionalCameraView) => {
    sceneRef.current?.setCameraView(view);
    setProjectionMode("orthographic");
  };

  const handleChangeProjection = (next: RobotProjectionMode) => {
    sceneRef.current?.setProjectionMode(next);
    setProjectionMode(next);
  };

  const handleResetCamera = () => {
    sceneRef.current?.resetCamera();
    setProjectionMode("perspective");
    if (persistCamera) {
      clearHmrCameraState(ROBOT_CAMERA_STORAGE_KEY);
    }
  };

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const savedCameraState = persistCamera
      ? readHmrCameraState(ROBOT_CAMERA_STORAGE_KEY, parseRobotCameraState)
      : null;

    try {
      const scene = new RobotScene(el, config, {
        showAxes,
        showStability,
        inverted,
        followRobot,
        defaultTarget,
        defaultCameraPos,
        initialCameraState: savedCameraState ?? undefined,
        onCameraChange: persistCamera
          ? (state) => writeHmrCameraState(ROBOT_CAMERA_STORAGE_KEY, state)
          : undefined,
      });
      sceneRef.current = scene;
      setProjectionMode(savedCameraState?.projectionMode ?? "perspective");
      scene.setGroundedFeet(groundedFeet);
      scene.update(solution);
      scene.updateGhost(ghostSolution);
      scene.setLiveSolutionSampler(sampleLiveSolution ?? null);
      scene.setHardwareHighlight(highlight);

      const persistCurrentState = () => {
        if (persistCamera && scene.hasCustomCameraState()) {
          writeHmrCameraState(ROBOT_CAMERA_STORAGE_KEY, scene.getCameraState());
        }
      };
      const unsubscribeReload = subscribeBeforeReload(persistCurrentState);

      return () => {
        unsubscribeReload();
        persistCurrentState();
        scene.dispose();
        sceneRef.current = null;
      };
    } catch {
      setWebglUnavailable(true);
      return undefined;
    }
    // Mount scene once per config; solution and display updates run imperatively below.
  }, [config]);

  useEffect(() => {
    sceneRef.current?.update(solution);
  }, [solution]);

  useEffect(() => {
    sceneRef.current?.updateGhost(ghostSolution);
  }, [ghostSolution]);

  useEffect(() => {
    sceneRef.current?.setLiveSolutionSampler(sampleLiveSolution ?? null);
  }, [sampleLiveSolution]);

  useEffect(() => {
    sceneRef.current?.setAxesVisible(showAxes);
  }, [showAxes]);

  useEffect(() => {
    sceneRef.current?.setStabilityVisible(showStability);
  }, [showStability]);

  useEffect(() => {
    sceneRef.current?.setGroundedFeet(groundedFeet);
  }, [groundedFeet]);

  useEffect(() => {
    sceneRef.current?.setFollowRobot(followRobot);
  }, [followRobot]);

  useEffect(() => {
    sceneRef.current?.setInverted(inverted);
  }, [inverted]);

  useEffect(() => {
    sceneRef.current?.setHardwareHighlight(highlight);
  }, [highlight]);

  const stabilityAnalysis =
    showStability && !inverted
      ? analyzeRobotStability(config, solution, {
          groundedFeet: groundedFeet ?? undefined,
        })
      : null;

  return (
    <div className="relative flex h-full min-h-0 w-full min-w-0 flex-1 overflow-hidden bg-[#141518]">
      <div
        ref={containerRef}
        className="absolute inset-0"
        aria-label={m.viewport_canvas_label()}
      />

      {webglUnavailable && (
        <div className="absolute inset-0 flex items-center justify-center p-6">
          <Text tone="muted">{m.viewport_webgl_unavailable()}</Text>
        </div>
      )}

      {showToolbar && (
        <div className="pointer-events-none absolute inset-x-2.5 top-2.5 flex flex-wrap items-start justify-between gap-2">
          <CameraToolbar
            projectionMode={projectionMode}
            onSelectView={handleSelectView}
            onChangeProjection={handleChangeProjection}
            className="pointer-events-auto"
          >
            {onToggleAxes && (
              <AxesToggleButton
                showAxes={showAxes}
                onToggle={onToggleAxes}
                inactiveVariant="ghost"
              />
            )}
            {onToggleStability && (
              <StabilityToggleButton
                showStability={showStability}
                onToggle={onToggleStability}
                inactiveVariant="ghost"
              />
            )}
          </CameraToolbar>

          <div className="pointer-events-auto ml-auto flex items-center gap-1">
            <CameraZoomControls
              onZoomOut={() => sceneRef.current?.zoomOut()}
              onZoomIn={() => sceneRef.current?.zoomIn()}
              onReset={handleResetCamera}
            />
            {endControls}
          </div>
        </div>
      )}

      {stabilityAnalysis && (
        <StabilityStatusPill
          status={stabilityAnalysis.status}
          marginStuds={stabilityAnalysis.marginStuds}
        />
      )}

      {highlight && (
        <ViewportHighlightPill
          highlight={highlight}
          onClear={onClearHighlight}
        />
      )}
    </div>
  );
}
