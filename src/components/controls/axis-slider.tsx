import { RotateCcwIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { Text } from "@/components/ui/text";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { m } from "@/paraglide/messages";

interface AxisSliderProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  unit: string;
  defaultValue?: number;
  precision?: number;
  disabled?: boolean;
  onChange: (value: number) => void;
}

export function AxisSlider({
  label,
  value,
  min,
  max,
  step,
  unit,
  defaultValue,
  precision = 2,
  disabled = false,
  onChange,
}: AxisSliderProps) {
  const showReset =
    defaultValue !== undefined && Math.abs(value - defaultValue) > 1e-4;

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex min-h-6 items-center justify-between gap-2">
        <Text variant="label">{label}</Text>
        <div className="flex items-center gap-1">
          <Text variant="mono" tone="default">
            {value.toFixed(precision)}
            {unit ? ` ${unit}` : ""}
          </Text>
          {showReset && (
            <Tooltip>
              <TooltipTrigger
                render={
                  <Button
                    variant="ghost"
                    size="icon-xs"
                    disabled={disabled}
                    aria-label={m.common_reset()}
                    onClick={() => onChange(defaultValue)}
                  />
                }
              >
                <RotateCcwIcon className="size-3" />
              </TooltipTrigger>
              <TooltipContent side="left" align="center">
                {m.common_reset()}
              </TooltipContent>
            </Tooltip>
          )}
        </div>
      </div>
      <Slider
        aria-label={label}
        value={[value]}
        min={min}
        max={max}
        step={step}
        disabled={disabled}
        onValueChange={(next) => {
          const val = Array.isArray(next) ? next[0] : next;
          if (typeof val === "number") {
            onChange(val);
          }
        }}
      />
    </div>
  );
}
