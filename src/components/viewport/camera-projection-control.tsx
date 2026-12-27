import { useHotkey, type NumberKey } from "@tanstack/react-hotkeys";

import { Button } from "@/components/ui/button";
import { Kbd } from "@/components/ui/kbd";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { m } from "@/paraglide/messages";

export type CameraProjectionMode = "perspective" | "orthographic";

const PROJECTION_HOTKEY: NumberKey = "0";

interface CameraProjectionControlProps {
  value: CameraProjectionMode;
  onChange: (mode: CameraProjectionMode) => void;
}

export function CameraProjectionControl({
  value,
  onChange,
}: CameraProjectionControlProps) {
  const isOrtho = value === "orthographic";

  const handleToggle = () => {
    onChange(isOrtho ? "perspective" : "orthographic");
  };

  useHotkey(PROJECTION_HOTKEY, handleToggle);

  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            variant={isOrtho ? "secondary" : "ghost"}
            size="sm"
            aria-pressed={isOrtho}
            aria-keyshortcuts={PROJECTION_HOTKEY}
            onClick={handleToggle}
          />
        }
      >
        {m.viewport_camera_ortho()}
      </TooltipTrigger>
      <TooltipContent side="bottom" align="start">
        <span>
          {isOrtho
            ? m.viewport_camera_perspective_view()
            : m.viewport_camera_ortho_view()}
        </span>
        <Kbd aria-hidden="true">{PROJECTION_HOTKEY}</Kbd>
      </TooltipContent>
    </Tooltip>
  );
}
