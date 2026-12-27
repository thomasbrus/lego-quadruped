import { RotateCcwIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type * as THREE from "three";

import { Button } from "@/components/ui/button";
import { Text } from "@/components/ui/text";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { m } from "@/paraglide/messages";

import { PartPreviewScene } from "./part-preview-scene";

interface PartPreviewCanvasProps {
  partName: string;
  buildMesh: () => THREE.Group;
  autoRotate: boolean;
  showGrid: boolean;
  showFrame?: boolean;
}

export function PartPreviewCanvas({
  partName,
  buildMesh,
  autoRotate,
  showGrid,
  showFrame = true,
}: PartPreviewCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<PartPreviewScene | null>(null);
  const [webglUnavailable, setWebglUnavailable] = useState(false);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    try {
      const scene = new PartPreviewScene(el, buildMesh, {
        autoRotate,
        showGrid,
        showFrame,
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
  }, [buildMesh]);

  useEffect(() => {
    sceneRef.current?.setAutoRotate(autoRotate);
  }, [autoRotate]);

  useEffect(() => {
    sceneRef.current?.setGridVisible(showGrid);
  }, [showGrid]);

  useEffect(() => {
    sceneRef.current?.setFrameVisible(showFrame);
  }, [showFrame]);

  return (
    <div className="relative h-64 w-full overflow-hidden bg-[#141518]">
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

      <div className="absolute top-2.5 right-2.5">
        <Tooltip>
          <TooltipTrigger
            render={
              <Button
                variant="secondary"
                size="icon-sm"
                aria-label={m.viewport_camera_reset()}
                onClick={() => sceneRef.current?.resetCamera()}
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
    </div>
  );
}
