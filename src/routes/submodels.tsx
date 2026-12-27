import { createFileRoute } from "@tanstack/react-router";
import { BoxIcon, Grid3x3Icon, RotateCwIcon } from "lucide-react";
import { useState } from "react";

import { AppHeader } from "@/components/layout/app-header";
import { PartPreviewCanvas } from "@/components/parts/part-preview-canvas";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Text } from "@/components/ui/text";
import { m } from "@/paraglide/messages";
import { PARTS_CATALOG } from "@/parts";
import { SUBMODELS_CATALOG, type SubmodelDefinition } from "@/submodels";

export const Route = createFileRoute("/submodels")({
  component: SubmodelsPage,
});

const PARTS_BY_ID = new Map(PARTS_CATALOG.map((part) => [part.id, part]));

function summarizeSubmodelParts(submodel: SubmodelDefinition) {
  const counts = new Map<string, number>();
  for (const placement of submodel.parts) {
    counts.set(placement.partId, (counts.get(placement.partId) ?? 0) + 1);
  }

  return Array.from(counts.entries()).map(([partId, count]) => {
    const part = PARTS_BY_ID.get(partId);
    const label = part ? part.getName() : partId;
    return {
      partId,
      label: count > 1 ? `${count} × ${label}` : label,
    };
  });
}

function SubmodelCard({
  submodel,
  autoRotate,
  showGrid,
  showFrame,
}: {
  submodel: SubmodelDefinition;
  autoRotate: boolean;
  showGrid: boolean;
  showFrame: boolean;
}) {
  const name = submodel.getName();
  const { x, y, z } = submodel.dimensions;
  const partSummaries = summarizeSubmodelParts(submodel);

  return (
    <article className="flex flex-col overflow-hidden rounded-lg border border-border bg-card">
      <PartPreviewCanvas
        partName={name}
        buildMesh={submodel.buildMesh}
        autoRotate={autoRotate}
        showGrid={showGrid}
        showFrame={showFrame}
      />

      <div className="flex flex-1 flex-col gap-3 p-4">
        <Text as="h3" variant="heading">
          {name}
        </Text>

        <Separator />

        <dl className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between gap-2">
            <Text as="dt" variant="body" tone="muted">
              {m.submodels_spec_dimensions()}
            </Text>
            <Text as="dd" variant="mono" tone="default">
              {`${x} × ${z} × ${y} ${m.common_studs()}`}
            </Text>
          </div>

          {partSummaries.length > 0 && (
            <div className="flex items-start justify-between gap-2">
              <Text as="dt" variant="body" tone="muted">
                {m.submodels_spec_parts()}
              </Text>
              <dd className="flex flex-col items-end gap-0.5 text-right">
                {partSummaries.map((item) => (
                  <Text key={item.partId} variant="body" tone="default">
                    {item.label}
                  </Text>
                ))}
              </dd>
            </div>
          )}
        </dl>
      </div>
    </article>
  );
}

function SubmodelsPage() {
  const [autoRotate, setAutoRotate] = useState(true);
  const [showGrid, setShowGrid] = useState(true);
  const [showFrame, setShowFrame] = useState(true);

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <AppHeader />

      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-6 py-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <Text as="h2" variant="title">
            {m.submodels_page_title()}
          </Text>

          <div className="flex items-center gap-2">
            <Button
              variant={showFrame ? "secondary" : "outline"}
              size="sm"
              aria-pressed={showFrame}
              onClick={() => setShowFrame((v) => !v)}
            >
              <BoxIcon className="size-3.5" />
              {m.submodels_toggle_frame()}
            </Button>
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

        {SUBMODELS_CATALOG.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-border p-12 text-center">
            <Text as="h3" variant="heading">
              {m.submodels_empty_title()}
            </Text>
            <Text variant="body" tone="muted">
              {m.submodels_empty_description()}
            </Text>
          </div>
        ) : (
          <section className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
            {SUBMODELS_CATALOG.map((submodel) => (
              <SubmodelCard
                key={submodel.id}
                submodel={submodel}
                autoRotate={autoRotate}
                showGrid={showGrid}
                showFrame={showFrame}
              />
            ))}
          </section>
        )}
      </main>
    </div>
  );
}
