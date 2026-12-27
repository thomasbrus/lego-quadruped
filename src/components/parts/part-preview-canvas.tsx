import { cn } from "cn";
import { MinusIcon, PlusIcon, RotateCcwIcon } from "lucide-react";
import { type ReactNode, useEffect, useRef, useState } from "react";
import type * as THREE from "three";

import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Text } from "@/components/ui/text";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { CameraProjectionControl } from "@/components/viewport/camera-projection-control";
import {
  CameraViewPopover,
  type DirectionalCameraView,
} from "@/components/viewport/camera-view-popover";
import {
  clearHmrCameraState,
  readHmrCameraState,
  subscribeBeforeReload,
  writeHmrCameraState,
} from "@/lib/hmr-camera-state";
import { m } from "@/paraglide/messages";

import {
  PartPreviewScene,
  parsePreviewCameraState,
  type PreviewGridMode,
  type PreviewProjectionMode,
} from "./part-preview-scene";

interface CanvasActionButtonProps {
  label: string;
  onClick: () => void;
  children: ReactNode;
}

function CanvasActionButton({
  label,
  onClick,
  children,
}: CanvasActionButtonProps) {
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

interface PartPreviewCanvasProps {
  cameraStorageKey?: string;
  partName: string;
  buildMesh: () => THREE.Group;
  showAxes: boolean;
  gridMode?: PreviewGridMode;
  showViewControls?: boolean;
  enableZoom?: boolean;
  enablePan?: boolean;
  className?: string;
}

export function PartPreviewCanvas({
  cameraStorageKey,
  partName,
  buildMesh,
  showAxes,
  gridMode = "stud-edges",
  showViewControls = false,
  enableZoom = false,
  enablePan = false,
  className,
}: PartPreviewCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<PartPreviewScene | null>(null);
  const [webglUnavailable, setWebglUnavailable] = useState(false);
  const [projectionMode, setProjectionMode] =
    useState<PreviewProjectionMode>("perspective");

  const handleSelectView = (view: DirectionalCameraView) => {
    sceneRef.current?.setCameraView(view);
    setProjectionMode("orthographic");
  };

  const handleChangeProjection = (next: PreviewProjectionMode) => {
    sceneRef.current?.setProjectionMode(next);
    setProjectionMode(next);
  };

  const handleResetCamera = () => {
    sceneRef.current?.resetCamera();
    setProjectionMode("perspective");
    if (cameraStorageKey) {
      clearHmrCameraState(cameraStorageKey);
    }
  };

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const savedCameraState = cameraStorageKey
      ? readHmrCameraState(cameraStorageKey, parsePreviewCameraState)
      : null;

    try {
      const scene = new PartPreviewScene(el, buildMesh, {
        showAxes,
        gridMode,
        enableZoom,
        enablePan,
        initialCameraState: savedCameraState ?? undefined,
        onCameraChange: cameraStorageKey
          ? (state) => writeHmrCameraState(cameraStorageKey, state)
          : undefined,
      });
      sceneRef.current = scene;
      setProjectionMode(savedCameraState?.projectionMode ?? "perspective");

      const persistCurrentState = () => {
        if (cameraStorageKey && scene.hasCustomCameraState()) {
          writeHmrCameraState(cameraStorageKey, scene.getCameraState());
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
    // Mount scene once per part builder; display toggles update imperatively below.
  }, [buildMesh, enableZoom, enablePan, cameraStorageKey]);

  useEffect(() => {
    sceneRef.current?.setAxesVisible(showAxes);
  }, [showAxes]);

  useEffect(() => {
    sceneRef.current?.setGridMode(gridMode);
  }, [gridMode]);

  return (
    <div
      className={cn(
        "relative h-64 w-full overflow-hidden bg-[#141518]",
        className
      )}
    >
      <div
        ref={containerRef}
        className="h-full w-full"
        aria-label={m.parts_canvas_label({ name: partName })}
      />

      {webglUnavailable && (
        <div className="absolute inset-0 flex items-center justify-center p-4 text-center">
          <Text tone="muted">{m.viewport_webgl_unavailable()}</Text>
        </div>
      )}

      {showViewControls && (
        <div className="absolute top-2.5 left-2.5 flex items-center gap-1 rounded-lg border border-border bg-card/90 p-1">
          <CameraViewPopover onSelectView={handleSelectView} />
          <Separator
            orientation="vertical"
            className="mx-0.5 h-4 data-vertical:self-center"
          />
          <CameraProjectionControl
            value={projectionMode}
            onChange={handleChangeProjection}
          />
        </div>
      )}

      <div className="absolute top-2.5 right-2.5 flex items-center gap-1">
        <CanvasActionButton
          label={m.viewport_camera_zoom_out()}
          onClick={() => sceneRef.current?.zoomOut()}
        >
          <MinusIcon className="size-3.5" />
        </CanvasActionButton>
        <CanvasActionButton
          label={m.viewport_camera_zoom_in()}
          onClick={() => sceneRef.current?.zoomIn()}
        >
          <PlusIcon className="size-3.5" />
        </CanvasActionButton>
        <CanvasActionButton
          label={m.viewport_camera_reset()}
          onClick={handleResetCamera}
        >
          <RotateCcwIcon className="size-3.5" />
        </CanvasActionButton>
      </div>
    </div>
  );
}
