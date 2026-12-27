import { CompassIcon, RotateCcwIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { Text } from "@/components/ui/text";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  clearHmrCameraState,
  readHmrCameraState,
  subscribeBeforeReload,
  writeHmrCameraState,
} from "@/lib/hmr-camera-state";
import { m } from "@/paraglide/messages";
import type { LegId, RobotConfig, RobotPoseSolution } from "@/robot";

import {
  RobotScene,
  parseRobotCameraState,
  type CameraPreset,
} from "./robot-scene";

const ROBOT_CAMERA_STORAGE_KEY = "robot-viewport";

interface RobotViewportProps {
  config: RobotConfig;
  solution: RobotPoseSolution;
  selectedLeg: LegId | null;
}

export function RobotViewport({
  config,
  solution,
  selectedLeg,
}: RobotViewportProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<RobotScene | null>(null);
  const [webglUnavailable, setWebglUnavailable] = useState(false);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const savedCameraState = readHmrCameraState(
      ROBOT_CAMERA_STORAGE_KEY,
      parseRobotCameraState
    );

    try {
      const scene = new RobotScene(el, config, {
        initialCameraState: savedCameraState ?? undefined,
        onCameraChange: (state) =>
          writeHmrCameraState(ROBOT_CAMERA_STORAGE_KEY, state),
      });
      sceneRef.current = scene;
      scene.update(solution, selectedLeg);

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
    // Mount scene once per config; solution updates run imperatively below.
  }, [config]);

  useEffect(() => {
    sceneRef.current?.update(solution, selectedLeg);
  }, [solution, selectedLeg]);

  const setPreset = (preset: CameraPreset) => {
    sceneRef.current?.setCameraPreset(preset);
    if (preset === "iso") {
      clearHmrCameraState(ROBOT_CAMERA_STORAGE_KEY);
    }
  };

  return (
    <div className="relative flex h-full min-h-0 w-full flex-1 overflow-hidden bg-[#141518]">
      <div
        ref={containerRef}
        className="h-full w-full"
        aria-label={m.viewport_canvas_label()}
      />

      {webglUnavailable && (
        <div className="absolute inset-0 flex items-center justify-center p-6">
          <Text tone="muted">{m.viewport_webgl_unavailable()}</Text>
        </div>
      )}

      <div className="absolute top-3 left-3 flex items-center gap-1 rounded-lg border border-border bg-card/90 p-1">
        <Button variant="ghost" size="sm" onClick={() => setPreset("iso")}>
          {m.viewport_camera_iso()}
        </Button>
        <Button variant="ghost" size="sm" onClick={() => setPreset("front")}>
          {m.viewport_camera_front()}
        </Button>
        <Button variant="ghost" size="sm" onClick={() => setPreset("side")}>
          {m.viewport_camera_side()}
        </Button>
        <Button variant="ghost" size="sm" onClick={() => setPreset("top")}>
          {m.viewport_camera_top()}
        </Button>
        <Tooltip>
          <TooltipTrigger
            render={
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label={m.viewport_camera_reset()}
                onClick={() => setPreset("iso")}
              />
            }
          >
            <RotateCcwIcon className="size-3.5" />
          </TooltipTrigger>
          <TooltipContent side="bottom" align="end">
            {m.viewport_camera_reset()}
          </TooltipContent>
        </Tooltip>
      </div>

      <div className="pointer-events-none absolute bottom-3 left-3 flex items-center gap-2 rounded-lg border border-border bg-card/90 px-2.5 py-1.5">
        <CompassIcon className="size-3.5 text-primary" />
        <Text variant="caption" tone="default">
          {m.viewport_hint()}
        </Text>
      </div>
    </div>
  );
}
