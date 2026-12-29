import { cn } from "cn";
import { useEffect, useRef, useState } from "react";
import type * as THREE from "three";

import { Text } from "@/components/ui/text";
import { CameraToolbar } from "@/components/viewport/camera-toolbar";
import type { DirectionalCameraView } from "@/components/viewport/camera-view-popover";
import { CameraZoomControls } from "@/components/viewport/camera-zoom-controls";
import { m } from "@/paraglide/messages";

import { PartPreviewScene, type PreviewGridMode } from "./part-preview-scene";

interface PartPreviewCanvasProps {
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
      const scene = new PartPreviewScene(el, buildMesh, {
        showAxes,
        gridMode,
        enableZoom,
        enablePan,
      });
      sceneRef.current = scene;

      return () => {
        scene.dispose();
        sceneRef.current = null;
      };
    } catch {
      setWebglUnavailable(true);
      return undefined;
    }
    // Mount scene once per part builder; display toggles update imperatively below.
  }, [buildMesh, enableZoom, enablePan]);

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
        <CameraToolbar
          onSelectView={handleSelectView}
          className="absolute top-2.5 left-2.5"
        />
      )}

      <div className="absolute top-2.5 right-2.5 flex items-center gap-1">
        <CameraZoomControls
          onZoomOut={() => sceneRef.current?.zoomOut()}
          onZoomIn={() => sceneRef.current?.zoomIn()}
          onReset={handleResetCamera}
        />
      </div>
    </div>
  );
}
