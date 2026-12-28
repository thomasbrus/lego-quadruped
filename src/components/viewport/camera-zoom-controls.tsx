import { MinusIcon, PlusIcon, RotateCcwIcon } from "lucide-react";

import { IconButton } from "@/components/ui/icon-button";
import { m } from "@/paraglide/messages";

interface CameraZoomControlsProps {
  onZoomOut: () => void;
  onZoomIn: () => void;
  onReset: () => void;
}

export function CameraZoomControls({
  onZoomOut,
  onZoomIn,
  onReset,
}: CameraZoomControlsProps) {
  return (
    <>
      <IconButton
        variant="secondary"
        side="bottom"
        align="end"
        label={m.viewport_camera_zoom_out()}
        onClick={onZoomOut}
      >
        <MinusIcon className="size-3.5" />
      </IconButton>
      <IconButton
        variant="secondary"
        side="bottom"
        align="end"
        label={m.viewport_camera_zoom_in()}
        onClick={onZoomIn}
      >
        <PlusIcon className="size-3.5" />
      </IconButton>
      <IconButton
        variant="secondary"
        side="bottom"
        align="end"
        label={m.viewport_camera_reset()}
        onClick={onReset}
      >
        <RotateCcwIcon className="size-3.5" />
      </IconButton>
    </>
  );
}
