import { cn } from "cn";
import {
  ChevronDownIcon,
  MinusIcon,
  PlusIcon,
  RotateCcwIcon,
} from "lucide-react";
import { type ReactNode, useEffect, useRef, useState } from "react";
import type * as THREE from "three";

import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Separator } from "@/components/ui/separator";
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

import {
  PartPreviewScene,
  parsePreviewCameraState,
  type PreviewCameraView,
  type PreviewGridMode,
  type PreviewProjectionMode,
} from "./part-preview-scene";

const CAMERA_VIEWS: readonly {
  view: Exclude<PreviewCameraView, "iso">;
  getLabel: () => string;
}[] = [
  { view: "front", getLabel: () => m.viewport_camera_front() },
  { view: "back", getLabel: () => m.viewport_camera_back() },
  { view: "left", getLabel: () => m.viewport_camera_left() },
  { view: "right", getLabel: () => m.viewport_camera_right() },
  { view: "top", getLabel: () => m.viewport_camera_top() },
  { view: "bottom", getLabel: () => m.viewport_camera_bottom() },
];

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
  showFrame?: boolean;
  gridMode?: PreviewGridMode;
  showViewControls?: boolean;
  enableZoom?: boolean;
  className?: string;
}

export function PartPreviewCanvas({
  cameraStorageKey,
  partName,
  buildMesh,
  showAxes,
  showFrame = true,
  gridMode = "hole-centers",
  showViewControls = false,
  enableZoom = false,
  className,
}: PartPreviewCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<PartPreviewScene | null>(null);
  const [webglUnavailable, setWebglUnavailable] = useState(false);
  const [projectionMode, setProjectionMode] =
    useState<PreviewProjectionMode>("perspective");
  const [viewsOpen, setViewsOpen] = useState(false);

  const handleSelectView = (view: Exclude<PreviewCameraView, "iso">) => {
    sceneRef.current?.setCameraView(view);
    setProjectionMode("orthographic");
    setViewsOpen(false);
  };

  const handleToggleOrtho = () => {
    const next: PreviewProjectionMode =
      projectionMode === "orthographic" ? "perspective" : "orthographic";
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
        showFrame,
        gridMode,
        enableZoom,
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
  }, [buildMesh, enableZoom, cameraStorageKey]);

  useEffect(() => {
    sceneRef.current?.setAxesVisible(showAxes);
  }, [showAxes]);

  useEffect(() => {
    sceneRef.current?.setFrameVisible(showFrame);
  }, [showFrame]);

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
          <Popover open={viewsOpen} onOpenChange={setViewsOpen}>
            <PopoverTrigger render={<Button variant="ghost" size="sm" />}>
              {m.viewport_camera_views()}
              <ChevronDownIcon data-icon="inline-end" className="size-3.5" />
            </PopoverTrigger>
            <PopoverContent side="bottom" align="start" className="w-40">
              <div className="grid grid-cols-2 gap-1">
                {CAMERA_VIEWS.map(({ view, getLabel }) => (
                  <Button
                    key={view}
                    variant="ghost"
                    size="sm"
                    className="justify-start"
                    onClick={() => handleSelectView(view)}
                  >
                    {getLabel()}
                  </Button>
                ))}
              </div>
            </PopoverContent>
          </Popover>
          <Separator
            orientation="vertical"
            className="mx-0.5 h-4 data-vertical:self-center"
          />
          <Button
            variant={projectionMode === "orthographic" ? "secondary" : "ghost"}
            size="sm"
            aria-pressed={projectionMode === "orthographic"}
            onClick={handleToggleOrtho}
          >
            {m.viewport_camera_ortho()}
          </Button>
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
