import { cn } from "cn";
import type { ReactNode } from "react";

import { Separator } from "@/components/ui/separator";

import {
  CameraViewPopover,
  type DirectionalCameraView,
} from "./camera-view-popover";

interface CameraToolbarProps {
  onSelectView: (view: DirectionalCameraView) => void;
  children?: ReactNode;
  className?: string;
}

export function CameraToolbar({
  onSelectView,
  children,
  className,
}: CameraToolbarProps) {
  return (
    <div
      className={cn(
        "flex items-center gap-1 rounded-lg border border-border bg-card/90 p-1",
        className
      )}
    >
      <CameraViewPopover onSelectView={onSelectView} />
      {children && (
        <>
          <Separator
            orientation="vertical"
            className="mx-0.5 h-4 data-vertical:self-center"
          />
          {children}
        </>
      )}
    </div>
  );
}
