import { Link, createFileRoute } from "@tanstack/react-router";
import { ArrowLeftIcon, Axis3dIcon, BoxIcon } from "lucide-react";

import { AppHeader } from "@/components/layout/app-header";
import { GridModeToggle } from "@/components/parts/grid-mode-toggle";
import { PartPreviewCanvas } from "@/components/parts/part-preview-canvas";
import type { PreviewGridMode } from "@/components/parts/part-preview-scene";
import {
  validateSubmodelDisplaySearch,
  type SubmodelDisplaySearch,
} from "@/components/parts/preview-search";
import { SubmodelSpecs } from "@/components/submodels/submodel-specs";
import { Button, buttonVariants } from "@/components/ui/button";
import { Text } from "@/components/ui/text";
import { m } from "@/paraglide/messages";
import { getSubmodelById } from "@/submodels";

export const Route = createFileRoute("/submodels/$submodelId")({
  validateSearch: validateSubmodelDisplaySearch,
  component: SubmodelDetailPage,
});

function SubmodelDetailPage() {
  const { submodelId } = Route.useParams();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const submodel = getSubmodelById(submodelId);

  const showAxes = search.axes ?? true;
  const showFrame = search.frame ?? true;
  const gridMode: PreviewGridMode = search.grid ?? "hole-centers";

  const updateSearch = (patch: Partial<SubmodelDisplaySearch>) => {
    void navigate({
      search: (prev) => ({ ...prev, ...patch }),
      replace: true,
    });
  };

  if (!submodel) {
    return (
      <div className="flex min-h-screen flex-col bg-background text-foreground">
        <AppHeader />

        <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col items-center justify-center gap-3 px-6 py-12 text-center">
          <Text as="h2" variant="title">
            {m.submodels_not_found_title()}
          </Text>
          <Text variant="body" tone="muted">
            {m.submodels_not_found_description()}
          </Text>
          <Link
            to="/submodels"
            className={buttonVariants({ variant: "outline", size: "default" })}
          >
            <ArrowLeftIcon className="size-4" />
            {m.submodels_back_to_list()}
          </Link>
        </main>
      </div>
    );
  }

  const name = submodel.getName();

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <AppHeader />

      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-5 px-6 py-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <Link
              to="/submodels"
              className={buttonVariants({ variant: "outline", size: "sm" })}
            >
              <ArrowLeftIcon className="size-3.5" />
              {m.submodels_back_to_list()}
            </Link>

            <Text as="h2" variant="title">
              {name}
            </Text>
          </div>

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

        <section className="flex flex-col overflow-hidden rounded-lg border border-border bg-card">
          <PartPreviewCanvas
            cameraStorageKey={`submodel-detail:${submodel.id}`}
            partName={name}
            buildMesh={submodel.buildMesh}
            showAxes={showAxes}
            showFrame={showFrame}
            gridMode={gridMode}
            showViewControls
            enableZoom
            className="h-[60vh] max-h-[760px] min-h-96"
          />

          <div className="p-4">
            <SubmodelSpecs submodel={submodel} />
          </div>
        </section>
      </main>
    </div>
  );
}
