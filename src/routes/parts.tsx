import { createFileRoute } from "@tanstack/react-router";
import { ExternalLinkIcon, Grid3x3Icon, RotateCwIcon } from "lucide-react";
import { useState } from "react";

import { AppHeader } from "@/components/layout/app-header";
import { PartPreviewCanvas } from "@/components/parts/part-preview-canvas";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Text } from "@/components/ui/text";
import { m } from "@/paraglide/messages";
import { PARTS_CATALOG, type PartCategory, type PartDefinition } from "@/parts";

export const Route = createFileRoute("/parts")({
  component: PartsPage,
});

function getCategoryLabel(category: PartCategory): string {
  switch (category) {
    case "gear":
      return m.parts_category_gear();
    case "motor":
      return m.parts_category_motor();
    case "hub":
      return m.parts_category_hub();
    case "turntable":
      return m.parts_category_turntable();
  }
}

function PartCard({
  part,
  autoRotate,
  showGrid,
}: {
  part: PartDefinition;
  autoRotate: boolean;
  showGrid: boolean;
}) {
  const name = part.getName();
  const categoryLabel = getCategoryLabel(part.category);

  return (
    <article className="flex flex-col overflow-hidden rounded-lg border border-border bg-card">
      <PartPreviewCanvas
        partName={name}
        buildMesh={part.buildMesh}
        autoRotate={autoRotate}
        showGrid={showGrid}
      />

      <div className="flex flex-1 flex-col gap-3 p-4">
        <div className="flex items-start justify-between gap-2">
          <div className="flex flex-col gap-1">
            <Text as="h3" variant="heading">
              {name}
            </Text>
            <div className="flex items-center gap-1.5">
              <Badge variant="secondary">#{part.partNumber}</Badge>
              <Badge variant="outline">{categoryLabel}</Badge>
            </div>
          </div>

          <a
            href={part.bricklinkUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-foreground transition-colors hover:bg-accent"
          >
            {m.parts_bricklink_link()}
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
  const [autoRotate, setAutoRotate] = useState(true);
  const [showGrid, setShowGrid] = useState(true);

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <AppHeader
        rightSlot={
          <Badge variant="secondary">
            {m.parts_count_badge({ count: String(PARTS_CATALOG.length) })}
          </Badge>
        }
      />

      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-6 py-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <Text as="h2" variant="title">
            {m.parts_page_title()}
          </Text>

          <div className="flex items-center gap-2">
            <Button
              variant={autoRotate ? "secondary" : "outline"}
              size="sm"
              aria-pressed={autoRotate}
              onClick={() => setAutoRotate((v) => !v)}
            >
              <RotateCwIcon className="size-3.5" />
              {m.parts_toggle_autorotate()}
            </Button>
            <Button
              variant={showGrid ? "secondary" : "outline"}
              size="sm"
              aria-pressed={showGrid}
              onClick={() => setShowGrid((v) => !v)}
            >
              <Grid3x3Icon className="size-3.5" />
              {m.parts_toggle_grid()}
            </Button>
          </div>
        </div>

        <section className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
          {PARTS_CATALOG.map((part) => (
            <PartCard
              key={part.id}
              part={part}
              autoRotate={autoRotate}
              showGrid={showGrid}
            />
          ))}
        </section>
      </main>
    </div>
  );
}
