import type { ComponentProps } from "react";

import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";

type TooltipPlacement = Pick<
  ComponentProps<typeof TooltipContent>,
  "side" | "align" | "sideOffset" | "alignOffset"
>;

interface IconButtonProps
  extends Omit<ComponentProps<typeof Button>, "aria-label">, TooltipPlacement {
  label: string;
}

export function IconButton({
  label,
  side = "bottom",
  align = "center",
  sideOffset,
  alignOffset,
  variant = "ghost",
  size = "icon-sm",
  children,
  ...buttonProps
}: IconButtonProps) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            variant={variant}
            size={size}
            aria-label={label}
            {...buttonProps}
          />
        }
      >
        {children}
      </TooltipTrigger>
      <TooltipContent
        side={side}
        align={align}
        sideOffset={sideOffset}
        alignOffset={alignOffset}
      >
        {label}
      </TooltipContent>
    </Tooltip>
  );
}
