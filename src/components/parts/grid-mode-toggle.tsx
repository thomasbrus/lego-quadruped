import { CheckIcon, ChevronDownIcon, Grid2x2Icon } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { m } from "@/paraglide/messages";

import type { PreviewGridMode } from "./part-preview-scene";

interface GridModeToggleProps {
  value: PreviewGridMode;
  onChange: (mode: PreviewGridMode) => void;
}

const GRID_MODES: readonly {
  mode: PreviewGridMode;
  getLabel: () => string;
}[] = [
  { mode: "hole-centers", getLabel: () => m.parts_grid_mode_hole_centers() },
  { mode: "stud-edges", getLabel: () => m.parts_grid_mode_stud_edges() },
];

export function GridModeToggle({ value, onChange }: GridModeToggleProps) {
  const [open, setOpen] = useState(false);

  const activeLabel =
    value === "stud-edges"
      ? m.parts_grid_mode_stud_edges()
      : m.parts_grid_mode_hole_centers();

  const handleSelect = (mode: PreviewGridMode) => {
    onChange(mode);
    setOpen(false);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger render={<Button variant="outline" size="sm" />}>
        <Grid2x2Icon data-icon="inline-start" className="size-3.5" />
        {m.parts_grid_trigger({ mode: activeLabel })}
        <ChevronDownIcon data-icon="inline-end" className="size-3.5" />
      </PopoverTrigger>
      <PopoverContent side="bottom" align="end" className="w-44">
        <div className="flex flex-col gap-1">
          {GRID_MODES.map(({ mode, getLabel }) => {
            const active = value === mode;
            return (
              <Button
                key={mode}
                variant={active ? "secondary" : "ghost"}
                size="sm"
                className="justify-between"
                aria-pressed={active}
                onClick={() => handleSelect(mode)}
              >
                {getLabel()}
                {active && <CheckIcon className="size-3.5" />}
              </Button>
            );
          })}
        </div>
      </PopoverContent>
    </Popover>
  );
}
