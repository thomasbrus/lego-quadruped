import { cn } from "cn";

import { Badge } from "@/components/ui/badge";
import { Text } from "@/components/ui/text";
import { m } from "@/paraglide/messages";
import type { StabilityStatus } from "@/robot";

export interface StatusSetting {
  readonly label: string;
  readonly value: string;
  readonly numeric?: boolean;
}

export interface StatusCardProps {
  statusText: string;
  stability: StabilityStatus;
  settings?: readonly StatusSetting[];
  fault?: string | null;
}

export function StatusCard({
  statusText,
  stability,
  settings,
  fault,
}: StatusCardProps) {
  return (
    <div className="flex flex-col gap-2 rounded-lg border border-border bg-muted/30 p-3">
      <div className="flex items-center justify-between gap-2">
        <Text variant="label">{statusText}</Text>
        <Badge variant={stability === "stable" ? "success" : "destructive"}>
          {stability === "stable"
            ? m.viewport_stability_stable()
            : m.viewport_stability_unstable()}
        </Badge>
      </div>

      {settings && settings.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 border-t border-border/60 pt-2">
          {settings.map((setting) => (
            <Badge key={setting.label} variant="secondary">
              <span className="font-normal text-muted-foreground">
                {setting.label}
              </span>
              <span
                className={cn(
                  "font-semibold",
                  setting.numeric && "tabular-nums"
                )}
              >
                {setting.value}
              </span>
            </Badge>
          ))}
        </div>
      )}

      {fault && (
        <Text variant="body" tone="destructive">
          {fault}
        </Text>
      )}
    </div>
  );
}
