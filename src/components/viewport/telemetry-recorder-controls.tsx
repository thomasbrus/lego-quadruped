import { CircleIcon, SquareIcon, XIcon, ZapIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { IconButton } from "@/components/ui/icon-button";
import { Text } from "@/components/ui/text";
import type { TelemetryRecorderState } from "@/hooks/use-telemetry-recorder";
import { m } from "@/paraglide/messages";

function formatElapsed(ms: number): string {
  const totalSec = Math.floor(ms / 1000);
  const mins = String(Math.floor(totalSec / 60)).padStart(2, "0");
  const secs = String(totalSec % 60).padStart(2, "0");
  return `${mins}:${secs}`;
}

export interface TelemetryRecorderControlsProps {
  readonly recorder: TelemetryRecorderState;
}

export function TelemetryRecorderControls({
  recorder,
}: TelemetryRecorderControlsProps) {
  if (!recorder.isRecording) {
    return (
      <IconButton
        variant="secondary"
        side="bottom"
        align="end"
        label={m.recorder_start()}
        onClick={recorder.start}
      >
        <CircleIcon className="size-3.5 fill-destructive text-destructive" />
      </IconButton>
    );
  }

  return (
    <div className="inline-flex items-center gap-1 rounded-lg border border-border bg-card/90 py-0.5 pr-0.5 pl-2 shadow-sm">
      <span
        aria-hidden="true"
        className="size-2 animate-pulse rounded-full bg-destructive"
      />
      <Text variant="mono" className="mr-1 text-foreground">
        {formatElapsed(recorder.elapsedMs)}
      </Text>
      <Button
        variant="secondary"
        size="sm"
        title={m.recorder_sync_tooltip()}
        onClick={recorder.triggerSyncPulse}
      >
        <ZapIcon className="size-3.5" />
        {recorder.syncMarkCount > 0
          ? m.recorder_sync_count({ count: recorder.syncMarkCount })
          : m.recorder_sync()}
      </Button>
      <IconButton
        variant="secondary"
        side="bottom"
        align="end"
        label={m.recorder_save()}
        onClick={recorder.stopAndDownload}
      >
        <SquareIcon className="size-3 fill-current" />
      </IconButton>
      <IconButton
        variant="ghost"
        side="bottom"
        align="end"
        label={m.recorder_discard()}
        onClick={recorder.discard}
      >
        <XIcon className="size-3.5" />
      </IconButton>
    </div>
  );
}
