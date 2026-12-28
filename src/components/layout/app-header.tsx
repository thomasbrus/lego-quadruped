import { Link } from "@tanstack/react-router";
import { cn } from "cn";
import { BlocksIcon, BoxIcon, CpuIcon, ShapesIcon } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Text } from "@/components/ui/text";
import { HUB_IDS, useDualHub, type HubTransportMode } from "@/hubs";
import { m } from "@/paraglide/messages";

const MODE_OPTIONS: readonly {
  readonly value: HubTransportMode;
  readonly getLabel: () => string;
}[] = [
  { value: "simulated", getLabel: () => m.hubs_mode_simulated() },
  { value: "hardware", getLabel: () => m.hubs_mode_hardware() },
];

function HubModeControl() {
  const { controller, snapshot } = useDualHub();

  return (
    <div
      role="group"
      aria-label={m.hubs_mode_label()}
      className="inline-flex h-8 items-center rounded-2xl bg-muted p-[3px]"
    >
      {MODE_OPTIONS.map((option) => {
        const active = snapshot.mode === option.value;
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={active}
            onClick={() => {
              void controller.setMode(option.value);
            }}
            className={cn(
              "inline-flex h-full items-center justify-center rounded-2xl border border-transparent px-2.5 text-sm font-medium whitespace-nowrap transition-all focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none",
              active
                ? "bg-background text-foreground dark:border-input dark:bg-input/30"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            {option.getLabel()}
          </button>
        );
      })}
    </div>
  );
}

export function AppHeader() {
  const { snapshot } = useDualHub();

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

      <HubModeControl />
    </header>
  );
}
