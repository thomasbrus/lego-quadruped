import { Link, createFileRoute } from "@tanstack/react-router";
import { Axis3dIcon, BoxIcon, ChevronRightIcon } from "lucide-react";

import { AppHeader } from "@/components/layout/app-header";
import { GridModeToggle } from "@/components/parts/grid-mode-toggle";
import { PartPreviewCanvas } from "@/components/parts/part-preview-canvas";
import type { PreviewGridMode } from "@/components/parts/part-preview-scene";
import {
  validateSubmodelDisplaySearch,
  type SubmodelDisplaySearch,
} from "@/components/parts/preview-search";
import { SubmodelSpecs } from "@/components/submodels/submodel-specs";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Text } from "@/components/ui/text";
import { m } from "@/paraglide/messages";
import { SUBMODELS_CATALOG, type SubmodelDefinition } from "@/submodels";

export const Route = createFileRoute("/submodels/")({
  validateSearch: validateSubmodelDisplaySearch,
  component: SubmodelsPage,
});

function SubmodelCard({
  submodel,
  showAxes,
  showFrame,
  gridMode,
}: {
  submodel: SubmodelDefinition;
  showAxes: boolean;
  showFrame: boolean;
  gridMode: PreviewGridMode;
}) {
  const name = submodel.getName();

  return (
    <article className="flex flex-col overflow-hidden rounded-lg border border-border bg-card">
      <PartPreviewCanvas
        cameraStorageKey={`submodel-card:${submodel.id}`}
        partName={name}
        buildMesh={submodel.buildMesh}
        showAxes={showAxes}
        showFrame={showFrame}
        gridMode={gridMode}
      />

      <Link
        to="/submodels/$submodelId"
        params={{ submodelId: submodel.id }}
        className="group flex flex-1 flex-col gap-3 p-4 transition-colors hover:bg-accent/40 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none focus-visible:ring-inset"
      >
        <div className="flex items-center justify-between gap-2">
          <Text
            as="h3"
            variant="heading"
            className="transition-colors group-hover:text-primary"
          >
            {name}
          </Text>
          <ChevronRightIcon className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-foreground" />
        </div>

        <Separator />

        <SubmodelSpecs submodel={submodel} />
      </Link>
    </article>
  );
}

function SubmodelsPage() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();

  const showAxes = search.axes ?? true;
  const showFrame = search.frame ?? true;
  const gridMode: PreviewGridMode = search.grid ?? "hole-centers";

  const updateSearch = (patch: Partial<SubmodelDisplaySearch>) => {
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
            {m.submodels_page_title()}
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
              variant={showFrame ? "secondary" : "outline"}
              size="sm"
              aria-pressed={showFrame}
              onClick={() =>
                updateSearch({ frame: showFrame ? false : undefined })
              }
            >
              <BoxIcon className="size-3.5" />
              {m.submodels_toggle_frame()}
            </Button>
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
                showAxes={showAxes}
                showFrame={showFrame}
                gridMode={gridMode}
              />
            ))}
          </section>
        )}
      </main>
    </div>
  );
}
