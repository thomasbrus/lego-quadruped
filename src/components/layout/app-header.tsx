import { Link } from "@tanstack/react-router";
import { BlocksIcon, BoxIcon, ShapesIcon } from "lucide-react";

import { Text } from "@/components/ui/text";
import { m } from "@/paraglide/messages";

export function AppHeader() {
  return (
    <header className="flex h-12 shrink-0 items-center justify-between border-b border-border bg-card px-4">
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
            {m.nav_simulation()}
          </Link>
          <Link
            to="/parts"
            activeOptions={{ includeSearch: false }}
            className="inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground [&.active]:bg-accent [&.active]:text-foreground"
          >
            <ShapesIcon className="size-3.5" />
            {m.nav_parts()}
          </Link>
          <Link
            to="/submodels"
            activeOptions={{ includeSearch: false }}
            className="inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground [&.active]:bg-accent [&.active]:text-foreground"
          >
            <BlocksIcon className="size-3.5" />
            {m.nav_submodels()}
          </Link>
        </nav>
      </div>
    </header>
  );
}
