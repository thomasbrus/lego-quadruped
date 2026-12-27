import { Axis3dIcon, MinusIcon, PlusIcon, RotateCcwIcon } from "lucide-react";
import { type ReactNode, useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Text } from "@/components/ui/text";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import type { HardwareHighlight } from "@/hubs";
import {
  clearHmrCameraState,
  readHmrCameraState,
  subscribeBeforeReload,
  writeHmrCameraState,
} from "@/lib/hmr-camera-state";
import { m } from "@/paraglide/messages";
import type { RobotConfig, RobotPoseSolution } from "@/robot";

import { CameraProjectionControl } from "./camera-projection-control";
import {
  CameraViewPopover,
  type DirectionalCameraView,
} from "./camera-view-popover";
import {
  RobotScene,
  parseRobotCameraState,
  type RobotProjectionMode,
} from "./robot-scene";

const ROBOT_CAMERA_STORAGE_KEY = "robot-viewport";

interface ViewportActionButtonProps {
  label: string;
  onClick: () => void;
  children: ReactNode;
}

function ViewportActionButton({
  label,
  onClick,
  children,
}: ViewportActionButtonProps) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            variant="secondary"
            size="icon-sm"
            aria-label={label}
            onClick={onClick}
          />
        }
      >
        {children}
      </TooltipTrigger>
      <TooltipContent side="bottom" align="end">
        {label}
      </TooltipContent>
    </Tooltip>
  );
}

interface RobotViewportProps {
  config: RobotConfig;
  solution: RobotPoseSolution;
  ghostSolution?: RobotPoseSolution | null;
  sampleLiveSolution?: () => RobotPoseSolution | null;
  highlight?: HardwareHighlight | null;
  showAxes: boolean;
  onToggleAxes: () => void;
  endControls?: ReactNode;
}

export function RobotViewport({
  config,
  solution,
  ghostSolution = null,
  sampleLiveSolution,
  highlight = null,
  showAxes,
  onToggleAxes,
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
    clearHmrCameraState(ROBOT_CAMERA_STORAGE_KEY);
  };

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const savedCameraState = readHmrCameraState(
      ROBOT_CAMERA_STORAGE_KEY,
      parseRobotCameraState
    );

    try {
      const scene = new RobotScene(el, config, {
        showAxes,
        initialCameraState: savedCameraState ?? undefined,
        onCameraChange: (state) =>
          writeHmrCameraState(ROBOT_CAMERA_STORAGE_KEY, state),
      });
      sceneRef.current = scene;
      setProjectionMode(savedCameraState?.projectionMode ?? "perspective");
      scene.update(solution);
      scene.updateGhost(ghostSolution);
      scene.setLiveSolutionSampler(sampleLiveSolution ?? null);
      scene.setHardwareHighlight(highlight);

      const persistCurrentState = () => {
        if (scene.hasCustomCameraState()) {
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

      <div className="pointer-events-none absolute inset-x-2.5 top-2.5 flex flex-wrap items-start justify-between gap-2">
        <div className="pointer-events-auto flex items-center gap-1 rounded-lg border border-border bg-card/90 p-1">
          <CameraViewPopover onSelectView={handleSelectView} />
          <Separator
            orientation="vertical"
            className="mx-0.5 h-4 data-vertical:self-center"
          />
          <CameraProjectionControl
            value={projectionMode}
            onChange={handleChangeProjection}
          />
          <Separator
            orientation="vertical"
            className="mx-0.5 h-4 data-vertical:self-center"
          />
          <Button
            variant={showAxes ? "secondary" : "ghost"}
            size="sm"
            aria-pressed={showAxes}
            onClick={onToggleAxes}
          >
            <Axis3dIcon className="size-3.5" />
            {m.parts_toggle_axes()}
          </Button>
        </div>

        <div className="pointer-events-auto ml-auto flex items-center gap-1">
          <ViewportActionButton
            label={m.viewport_camera_zoom_out()}
            onClick={() => sceneRef.current?.zoomOut()}
          >
            <MinusIcon className="size-3.5" />
          </ViewportActionButton>
          <ViewportActionButton
            label={m.viewport_camera_zoom_in()}
            onClick={() => sceneRef.current?.zoomIn()}
          >
            <PlusIcon className="size-3.5" />
          </ViewportActionButton>
          <ViewportActionButton
            label={m.viewport_camera_reset()}
            onClick={handleResetCamera}
          >
            <RotateCcwIcon className="size-3.5" />
          </ViewportActionButton>
          {endControls}
        </div>
      </div>
    </div>
  );
}
