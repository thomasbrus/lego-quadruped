import { CrosshairIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { m } from "@/paraglide/messages";

interface StabilityToggleButtonProps {
  showStability: boolean;
  onToggle: () => void;
  inactiveVariant?: "outline" | "ghost";
}

export function StabilityToggleButton({
  showStability,
  onToggle,
  inactiveVariant = "outline",
}: StabilityToggleButtonProps) {
  return (
    <Button
      variant={showStability ? "secondary" : inactiveVariant}
      size="sm"
      aria-pressed={showStability}
      onClick={onToggle}
    >
      <CrosshairIcon className="size-3.5" />
      {m.viewport_toggle_stability()}
    </Button>
  );
}
