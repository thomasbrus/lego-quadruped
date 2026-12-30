import { Link } from "@tanstack/react-router";
import {
  BlocksIcon,
  BoxIcon,
  CpuIcon,
  OctagonXIcon,
  PowerIcon,
  ShapesIcon,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { Separator } from "@/components/ui/separator";
import { Text } from "@/components/ui/text";
import { HUB_IDS, useDualHub, type HubTransportMode } from "@/hubs";
import { m } from "@/paraglide/messages";

const MODE_OPTIONS: readonly {
  readonly value: HubTransportMode;
  readonly getLabel: () => string;
}[] = [
  { value: "simulation", getLabel: () => m.hubs_mode_simulation() },
  { value: "hardware", getLabel: () => m.hubs_mode_hardware() },
];

function HubModeControl() {
  const { controller, snapshot } = useDualHub();

  return (
    <SegmentedControl
      aria-label={m.hubs_mode_label()}
      variant="outline"
      size="sm"
      value={snapshot.mode}
      options={MODE_OPTIONS.map((option) => ({
        value: option.value,
        label: option.getLabel(),
      }))}
      onValueChange={(mode) => {
        void controller.setMode(mode);
      }}
    />
  );
}

export function AppHeader() {
  const { controller, snapshot } = useDualHub();
  const hasConnectedHubs = snapshot.connectedHubCount > 0;

  return (
    <header className="flex h-12 shrink-0 items-center justify-between gap-4 border-b border-border bg-card px-4">
      <div className="flex items-center gap-4">
        <Link
          to="/"
          className="flex items-center gap-2 rounded-md transition-opacity hover:opacity-80 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        >
          <img
            src="/favicon.svg"
            alt=""
            aria-hidden="true"
            className="size-6 shrink-0"
          />
          <Text as="h1" variant="title">
            {m.app_name()}
          </Text>
        </Link>

        <nav
          aria-label={m.nav_primary_label()}
          className="flex items-center gap-1"
        >
          <Link
            to="/"
            activeOptions={{ exact: true, includeSearch: false }}
            className="inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground [&.active]:bg-accent [&.active]:text-foreground"
          >
            <BoxIcon className="size-3.5" />
            {m.nav_robot()}
          </Link>
          <Link
            to="/setup"
            activeOptions={{ includeSearch: false }}
            className="inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground [&.active]:bg-accent [&.active]:text-foreground"
          >
            <CpuIcon className="size-3.5" />
            {m.nav_setup()}
            <Badge
              variant={snapshot.connected ? "success" : "secondary"}
              className="px-1.5 py-0 text-xs tabular-nums"
            >
              {m.hubs_connected_count({
                connected: snapshot.connectedHubCount,
                total: HUB_IDS.length,
              })}
            </Badge>
          </Link>
          <Link
            to="/submodels"
            activeOptions={{ includeSearch: false }}
            className="inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground [&.active]:bg-accent [&.active]:text-foreground"
          >
            <BlocksIcon className="size-3.5" />
            {m.nav_submodels()}
          </Link>
          <Link
            to="/parts"
            activeOptions={{ includeSearch: false }}
            className="inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground [&.active]:bg-accent [&.active]:text-foreground"
          >
            <ShapesIcon className="size-3.5" />
            {m.nav_parts()}
          </Link>
        </nav>
      </div>

      <div className="flex items-center gap-3">
        <HubModeControl />
        {hasConnectedHubs && (
          <>
            <Separator
              orientation="vertical"
              className="h-4 data-vertical:self-center"
            />
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => void controller.shutdownAll()}
              >
                <PowerIcon className="size-3.5" aria-hidden="true" />
                {m.hubs_shutdown_button()}
              </Button>
              <Button
                variant="destructive"
                size="sm"
                onClick={() => controller.emergencyStop()}
              >
                <OctagonXIcon className="size-3.5" aria-hidden="true" />
                {m.controls_emergency_stop()}
              </Button>
            </div>
          </>
        )}
      </div>
    </header>
  );
}
