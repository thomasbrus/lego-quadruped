import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "cn";
import type { ReactNode } from "react";

const segmentedControlVariants = cva("inline-flex items-center rounded-2xl", {
  variants: {
    variant: {
      default: "bg-muted",
      outline: "border border-border bg-transparent",
    },
    size: {
      default: "h-8 p-[3px]",
      sm: "h-7 p-0.5",
    },
    fullWidth: {
      true: "flex w-full",
      false: "",
    },
  },
  defaultVariants: {
    variant: "default",
    size: "default",
    fullWidth: false,
  },
});

const segmentedControlOptionVariants = cva(
  "inline-flex h-full items-center justify-center gap-1.5 rounded-2xl border border-transparent text-sm font-medium whitespace-nowrap transition-all focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none disabled:pointer-events-none disabled:opacity-50",
  {
    variants: {
      variant: {
        default: "",
        outline: "",
      },
      size: {
        default: "px-2.5",
        sm: "px-2",
      },
      active: {
        true: "",
        false: "text-muted-foreground hover:text-foreground",
      },
      fullWidth: {
        true: "flex-1",
        false: "",
      },
    },
    compoundVariants: [
      {
        variant: "default",
        active: true,
        className: "border-muted bg-foreground/10 text-foreground",
      },
      {
        variant: "outline",
        active: true,
        className: "bg-muted text-foreground",
      },
    ],
    defaultVariants: {
      variant: "default",
      size: "default",
      active: false,
      fullWidth: false,
    },
  }
);

export interface SegmentedControlOption<T extends string> {
  readonly value: T;
  readonly label: ReactNode;
  readonly disabled?: boolean;
}

export interface SegmentedControlProps<T extends string> extends VariantProps<
  typeof segmentedControlVariants
> {
  value: T;
  options: readonly SegmentedControlOption<T>[];
  onValueChange: (value: T) => void;
  "aria-label": string;
  fullWidth?: boolean;
  className?: string;
}

export function SegmentedControl<T extends string>({
  value,
  options,
  onValueChange,
  "aria-label": ariaLabel,
  variant = "default",
  size = "default",
  fullWidth = false,
  className,
}: SegmentedControlProps<T>) {
  return (
    <div
      role="group"
      aria-label={ariaLabel}
      className={cn(
        segmentedControlVariants({ variant, size, fullWidth }),
        className
      )}
    >
      {options.map((option) => {
        const active = value === option.value;
        return (
          <button
            key={option.value}
            type="button"
            disabled={option.disabled}
            aria-pressed={active}
            onClick={() => onValueChange(option.value)}
            className={segmentedControlOptionVariants({
              variant,
              size,
              active,
              fullWidth,
            })}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
