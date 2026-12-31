import {
  CpuIcon,
  CrosshairIcon,
  UnfoldHorizontalIcon,
  XIcon,
} from "lucide-react";
import { type ReactNode, useEffect, useRef, useState } from "react";

import type { Vec3Tuple } from "@/assembly";
import {
  getHubTitle,
  getLegLabel,
  getRoleLabel,
} from "@/components/hubs/hub-labels";
import { PortBadge } from "@/components/hubs/hub-telemetry";
import { Button } from "@/components/ui/button";
import { IconButton } from "@/components/ui/icon-button";
import { Separator } from "@/components/ui/separator";
import { Text } from "@/components/ui/text";
import type { HardwareHighlight } from "@/hubs";
import { m } from "@/paraglide/messages";
import type {
  ImuTiltDeg,
  LegId,
  RobotConfig,
  RobotPoseSolution,
} from "@/robot";

import { AxesToggleButton } from "./axes-toggle-button";
import { CameraToolbar } from "./camera-toolbar";
import type { DirectionalCameraView } from "./camera-view-popover";
import { CameraZoomControls } from "./camera-zoom-controls";
import type { HubIndicatorsById } from "./hub-visuals";
import { RobotScene } from "./robot-scene";
import type { ViewportOrientationMode } from "./viewport-search";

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
        {highlight.kind === "hub" || highlight.kind === "hubs" ? (
          <>
            <CpuIcon
              className="size-3.5 shrink-0 text-primary"
              aria-hidden="true"
            />
            <Text variant="label" className="truncate">
              {highlight.kind === "hub"
                ? getHubTitle(highlight.hubId)
                : m.viewport_highlight_hubs()}
            </Text>
          </>
        ) : highlight.kind === "motors" ? (
          <>
            {highlight.group === "hips" ? (
              <CrosshairIcon
                className="size-3.5 shrink-0 text-primary"
                aria-hidden="true"
              />
            ) : (
              <UnfoldHorizontalIcon
                className="size-3.5 shrink-0 text-primary"
                aria-hidden="true"
              />
            )}
            <Text variant="label" className="truncate">
              {highlight.group === "hips"
                ? m.viewport_highlight_hips()
                : m.viewport_highlight_sliders()}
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

interface RobotViewportProps {
  config: RobotConfig;
  solution: RobotPoseSolution;
  ghostSolution?: RobotPoseSolution | null;
  sampleLiveSolution?: () => RobotPoseSolution | null;
  groundedFeet?: Record<LegId, boolean> | null;
  surfaceTilt?: ImuTiltDeg | null;
  followRobot?: boolean;
  hubIndicators?: HubIndicatorsById | null;
  highlight?: HardwareHighlight | null;
  onClearHighlight?: () => void;
  showAxes?: boolean;
  onToggleAxes?: () => void;
  showStability?: boolean;
  inverted?: boolean;
  orientationMode?: ViewportOrientationMode;
  onChangeOrientationMode?: (mode: ViewportOrientationMode) => void;
  defaultTarget?: Vec3Tuple;
  defaultCameraPos?: Vec3Tuple;
  minAspect?: number;
  showToolbar?: boolean;
  endControls?: ReactNode;
}

export function RobotViewport({
  config,
  solution,
  ghostSolution = null,
  sampleLiveSolution,
  groundedFeet = null,
  surfaceTilt = null,
  followRobot = false,
  hubIndicators = null,
  highlight = null,
  onClearHighlight,
  showAxes = true,
  onToggleAxes,
  showStability = false,
  inverted = false,
  orientationMode,
  onChangeOrientationMode,
  defaultTarget,
  defaultCameraPos,
  minAspect,
  showToolbar = true,
  endControls,
}: RobotViewportProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<RobotScene | null>(null);
  const [webglUnavailable, setWebglUnavailable] = useState(false);

  const handleSelectView = (view: DirectionalCameraView) => {
    sceneRef.current?.setCameraView(view);
  };

  const handleResetCamera = () => {
    sceneRef.current?.resetCamera();
  };

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    try {
      const scene = new RobotScene(el, config, {
        showAxes,
        showStability,
        inverted,
        followRobot,
        defaultTarget,
        defaultCameraPos,
        minAspect,
      });
      sceneRef.current = scene;
      scene.setGroundedFeet(groundedFeet);
      scene.setSurfaceTilt(surfaceTilt);
      scene.update(solution);
      scene.updateGhost(ghostSolution);
      scene.setLiveSolutionSampler(sampleLiveSolution ?? null);
      scene.setHubIndicators(hubIndicators);
      scene.setHardwareHighlight(highlight);

      return () => {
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
    sceneRef.current?.setSurfaceTilt(surfaceTilt);
  }, [surfaceTilt]);

  useEffect(() => {
    sceneRef.current?.setFollowRobot(followRobot);
  }, [followRobot]);

  useEffect(() => {
    sceneRef.current?.setInverted(inverted);
  }, [inverted]);

  useEffect(() => {
    sceneRef.current?.setHubIndicators(hubIndicators);
  }, [hubIndicators]);

  useEffect(() => {
    sceneRef.current?.setHardwareHighlight(highlight);
  }, [highlight]);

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
            onSelectView={handleSelectView}
            className="pointer-events-auto"
          >
            {orientationMode && onChangeOrientationMode && (
              <div
                role="group"
                aria-label={m.viewport_orientation_label()}
                className="flex items-center gap-0.5"
              >
                <Button
                  variant="ghost"
                  size="sm"
                  aria-pressed={orientationMode === "upright"}
                  onClick={() => onChangeOrientationMode("upright")}
                >
                  {m.viewport_orientation_upright()}
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  aria-pressed={orientationMode === "inverted"}
                  onClick={() => onChangeOrientationMode("inverted")}
                >
                  {m.viewport_orientation_inverted()}
                </Button>
              </div>
            )}
            {orientationMode && onChangeOrientationMode && onToggleAxes && (
              <Separator
                orientation="vertical"
                className="mx-0.5 h-4 data-vertical:self-center"
              />
            )}
            {onToggleAxes && (
              <AxesToggleButton
                showAxes={showAxes}
                onToggle={onToggleAxes}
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

      {highlight && (
        <ViewportHighlightPill
          highlight={highlight}
          onClear={onClearHighlight}
        />
      )}
    </div>
  );
}
