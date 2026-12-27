import { useHotkeys, type NumberKey } from "@tanstack/react-hotkeys";
import { ChevronDownIcon } from "lucide-react";
import { useState } from "react";

import type { PreviewCameraView } from "@/components/parts/part-preview-scene";
import { Button } from "@/components/ui/button";
import { Kbd } from "@/components/ui/kbd";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { m } from "@/paraglide/messages";

export type DirectionalCameraView = Exclude<PreviewCameraView, "iso">;

const CAMERA_VIEWS: readonly {
  view: DirectionalCameraView;
  hotkey: NumberKey;
  getLabel: () => string;
}[] = [
  { view: "front", hotkey: "1", getLabel: () => m.viewport_camera_front() },
  { view: "back", hotkey: "2", getLabel: () => m.viewport_camera_back() },
  { view: "left", hotkey: "3", getLabel: () => m.viewport_camera_left() },
  { view: "right", hotkey: "4", getLabel: () => m.viewport_camera_right() },
  { view: "top", hotkey: "5", getLabel: () => m.viewport_camera_top() },
  { view: "bottom", hotkey: "6", getLabel: () => m.viewport_camera_bottom() },
];

interface CameraViewPopoverProps {
  onSelectView: (view: DirectionalCameraView) => void;
}

export function CameraViewPopover({ onSelectView }: CameraViewPopoverProps) {
  const [open, setOpen] = useState(false);

  const handleSelectView = (view: DirectionalCameraView) => {
    onSelectView(view);
    setOpen(false);
  };

  useHotkeys(
    CAMERA_VIEWS.map(({ view, hotkey }) => ({
      hotkey,
      callback: () => handleSelectView(view),
    }))
  );

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger render={<Button variant="ghost" size="sm" />}>
        {m.viewport_camera_views()}
        <ChevronDownIcon data-icon="inline-end" className="size-3.5" />
      </PopoverTrigger>
      <PopoverContent side="bottom" align="start" className="w-56">
        <div className="grid grid-cols-2 gap-1">
          {CAMERA_VIEWS.map(({ view, hotkey, getLabel }) => (
            <Button
              key={view}
              variant="ghost"
              size="sm"
              aria-keyshortcuts={hotkey}
              className="justify-between"
              onClick={() => handleSelectView(view)}
            >
              <span>{getLabel()}</span>
              <Kbd aria-hidden="true">{hotkey}</Kbd>
            </Button>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
}
