import { Radio } from "@base-ui/react/radio";
import { RadioGroup as RadioGroupPrimitive } from "@base-ui/react/radio-group";
import { cn } from "cn";

function RadioGroup<TValue = string>({
  className,
  ...props
}: RadioGroupPrimitive.Props<TValue>) {
  return (
    <RadioGroupPrimitive
      data-slot="radio-group"
      className={cn("grid gap-1.5", className)}
      {...props}
    />
  );
}

function RadioCard<TValue = string>({
  className,
  children,
  ...props
}: Radio.Root.Props<TValue>) {
  return (
    <Radio.Root
      data-slot="radio-card"
      className={cn(
        "group flex cursor-pointer items-center justify-between gap-2 rounded-2xl border border-border bg-transparent px-3 py-2 text-sm font-medium text-foreground transition-colors outline-none select-none hover:bg-muted focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/30 data-checked:border-muted data-checked:bg-foreground/10 data-checked:hover:bg-foreground/15 data-disabled:pointer-events-none data-disabled:opacity-50",
        className
      )}
      {...props}
    >
      <span className="flex min-w-0 items-center gap-1.5">{children}</span>
      <span
        aria-hidden="true"
        className="flex size-3.5 shrink-0 items-center justify-center rounded-full border border-muted-foreground/50 transition-colors group-data-checked:border-foreground"
      >
        <Radio.Indicator className="size-1.5 rounded-full bg-foreground" />
      </span>
    </Radio.Root>
  );
}

export { RadioCard, RadioGroup };
