import { cn } from "cn";
import type { ReactNode } from "react";

import { getLegLabel, getMotorSizeLabel } from "@/components/hubs/hub-labels";
import { Text } from "@/components/ui/text";
import type { MotorSize, PortTelemetryState } from "@/hubs";
import { m } from "@/paraglide/messages";
import type { LegId } from "@/robot";

interface PortBadgeProps {
  port: string;
  size?: "sm" | "md";
}

export function PortBadge({ port, size = "md" }: PortBadgeProps) {
  return (
    <Text
      variant="mono"
      weight="semibold"
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded bg-muted",
        size === "sm" ? "size-5" : "size-6"
      )}
    >
      {port}
    </Text>
  );
}

interface MotorSizeChipProps {
  motorSize: MotorSize;
}

export function MotorSizeChip({ motorSize }: MotorSizeChipProps) {
  return (
    <Text
      variant="caption"
      className="shrink-0 rounded bg-muted/70 px-1.5 py-0.5"
    >
      {getMotorSizeLabel(motorSize)}
    </Text>
  );
}

interface MotorAngleReadoutProps {
  port: PortTelemetryState;
  connected?: boolean;
}

export function MotorAngleReadout({
  port,
  connected = true,
}: MotorAngleReadoutProps) {
  const showTarget =
    port.targetAngleDeg !== null &&
    Math.abs(port.targetAngleDeg - port.angleDeg) > 1;

  return (
    <>
      {!port.stalled && Math.abs(port.speedDegPerSec) >= 1 && (
        <Text variant="mono" tone="primary">
          {Math.round(port.speedDegPerSec)}
          {m.common_deg_per_sec()}
        </Text>
      )}
      <Text variant="mono">
        {connected
          ? `${Math.round(port.angleDeg)}${m.common_deg()}${
              showTarget ? ` → ${port.targetAngleDeg}${m.common_deg()}` : ""
            }`
          : m.hubs_not_available()}
      </Text>
    </>
  );
}

interface LegPortGroupProps {
  legId: LegId;
  compact?: boolean;
  children: ReactNode;
}

export function LegPortGroup({
  legId,
  compact = false,
  children,
}: LegPortGroupProps) {
  return (
    <div className={cn("flex flex-col", compact ? "gap-1" : "gap-1.5")}>
      <Text variant="label" tone="muted">
        {getLegLabel(legId)}
      </Text>
      <div className="flex flex-col divide-y divide-border/60 overflow-hidden rounded-md border border-border/70 bg-background/60 *:first:rounded-t-[calc(var(--radius-md)-1px)] *:last:rounded-b-[calc(var(--radius-md)-1px)]">
        {children}
      </div>
    </div>
  );
}
