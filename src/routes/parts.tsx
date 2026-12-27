import { createFileRoute } from "@tanstack/react-router";
import { Axis3dIcon, ExternalLinkIcon } from "lucide-react";

import { AppHeader } from "@/components/layout/app-header";
import { GridModeToggle } from "@/components/parts/grid-mode-toggle";
import { PartPreviewCanvas } from "@/components/parts/part-preview-canvas";
import type { PreviewGridMode } from "@/components/parts/part-preview-scene";
import {
  validatePreviewDisplaySearch,
  type PreviewDisplaySearch,
} from "@/components/parts/preview-search";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Text } from "@/components/ui/text";
import { m } from "@/paraglide/messages";
import { PARTS_CATALOG, type PartDefinition } from "@/parts";

export const Route = createFileRoute("/parts")({
  validateSearch: validatePreviewDisplaySearch,
  component: PartsPage,
});

function PartCard({
  part,
  showAxes,
  gridMode,
}: {
  part: PartDefinition;
  showAxes: boolean;
  gridMode: PreviewGridMode;
}) {
  const name = part.getName();

  return (
    <article className="flex flex-col overflow-hidden rounded-lg border border-border bg-card">
      <PartPreviewCanvas
        cameraStorageKey={`part-card:${part.id}`}
        partName={name}
        buildMesh={part.buildMesh}
        showAxes={showAxes}
        gridMode={gridMode}
      />

      <div className="flex flex-1 flex-col gap-3 p-4">
        <div className="flex items-center justify-between gap-2">
          <Text as="h3" variant="heading">
            {name}
          </Text>

          <a
            href={part.bricklinkUrl}
            target="_blank"
            rel="noreferrer"
            title={m.parts_bricklink_link()}
            className="inline-flex shrink-0 items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-foreground transition-colors hover:bg-accent"
          >
            #{part.partNumber}
            <ExternalLinkIcon className="size-3" />
          </a>
        </div>

        <Separator />

        <dl className="flex flex-col gap-1.5">
          {part.specs.map((spec) => (
            <div
              key={spec.id}
              className="flex items-center justify-between gap-2"
            >
              <Text as="dt" variant="body" tone="muted">
                {spec.getLabel()}
              </Text>
              <Text as="dd" variant="mono" tone="default">
                {spec.value}
              </Text>
            </div>
          ))}
        </dl>
      </div>
    </article>
  );
}

function PartsPage() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();

  const showAxes = search.axes ?? true;
  const gridMode: PreviewGridMode = search.grid ?? "hole-centers";

  const updateSearch = (patch: Partial<PreviewDisplaySearch>) => {
    void navigate({
      search: (prev) => ({ ...prev, ...patch }),
      replace: true,
    });
  };

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <AppHeader />

      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-6 py-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <Text as="h2" variant="title">
            {m.parts_page_title()}
          </Text>

          <div className="flex flex-wrap items-center gap-2">
            <GridModeToggle
              value={gridMode}
              onChange={(mode) =>
                updateSearch({
                  grid: mode === "hole-centers" ? undefined : mode,
                })
              }
            />
            <Button
              variant={showAxes ? "secondary" : "outline"}
              size="sm"
              aria-pressed={showAxes}
              onClick={() =>
                updateSearch({ axes: showAxes ? false : undefined })
              }
            >
              <Axis3dIcon className="size-3.5" />
              {m.parts_toggle_axes()}
            </Button>
          </div>
        </div>

        <section className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
          {PARTS_CATALOG.map((part) => (
            <PartCard
              key={part.id}
              part={part}
              showAxes={showAxes}
              gridMode={gridMode}
            />
          ))}
        </section>
      </main>
    </div>
  );
}
