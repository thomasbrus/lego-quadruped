import { Axis3dIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { m } from "@/paraglide/messages";

interface AxesToggleButtonProps {
  showAxes: boolean;
  onToggle: () => void;
  inactiveVariant?: "outline" | "ghost";
}

export function AxesToggleButton({
  showAxes,
  onToggle,
  inactiveVariant = "outline",
}: AxesToggleButtonProps) {
  return (
    <Button
      variant={showAxes ? "secondary" : inactiveVariant}
      size="sm"
      aria-pressed={showAxes}
      onClick={onToggle}
    >
      <Axis3dIcon className="size-3.5" />
      {m.parts_toggle_axes()}
    </Button>
  );
}
