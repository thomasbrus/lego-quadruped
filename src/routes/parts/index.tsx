import { Link, createFileRoute } from "@tanstack/react-router";
import { ChevronRightIcon, ExternalLinkIcon } from "lucide-react";

import { CatalogListLayout } from "@/components/catalog/catalog-list-layout";
import { CatalogSpecs } from "@/components/catalog/catalog-specs";
import { PartPreviewCanvas } from "@/components/parts/part-preview-canvas";
import { Separator } from "@/components/ui/separator";
import { Text } from "@/components/ui/text";
import {
  validateViewportDisplaySearch,
  type ViewportDisplaySearch,
} from "@/components/viewport/viewport-search";
import { m } from "@/paraglide/messages";
import { PARTS_CATALOG, type PartDefinition } from "@/parts";

export const Route = createFileRoute("/parts/")({
  validateSearch: validateViewportDisplaySearch,
  component: PartsPage,
});

function PartCard({
  part,
  showAxes,
}: {
  part: PartDefinition;
  showAxes: boolean;
}) {
  const name = part.getName();
  const specRows = part.specs.map((spec) => ({
    id: spec.id,
    label: spec.getLabel(),
    value: spec.value,
  }));

  return (
    <article className="flex flex-col overflow-hidden rounded-lg border border-border bg-card">
      <PartPreviewCanvas
        cameraStorageKey={`part-card:${part.id}`}
        partName={name}
        buildMesh={part.buildMesh}
        showAxes={showAxes}
        gridMode="hole-centers"
      />

      <div className="group/card relative flex flex-1 flex-col gap-3 p-4 transition-colors hover:bg-accent/40">
        <div className="flex items-center justify-between gap-2">
          <Link
            to="/parts/$partId"
            params={{ partId: part.id }}
            className="flex min-w-0 items-center gap-1 rounded-sm after:absolute after:inset-0 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          >
            <Text
              as="h3"
              variant="heading"
              className="transition-colors group-hover/card:text-primary"
            >
              {name}
            </Text>
          </Link>

          <div className="flex shrink-0 items-center gap-1">
            <a
              href={part.bricklinkUrl}
              target="_blank"
              rel="noreferrer"
              title={m.parts_bricklink_link()}
              className="relative z-10 inline-flex shrink-0 items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-foreground transition-colors hover:bg-accent"
            >
              #{part.partNumber}
              <ExternalLinkIcon className="size-3" />
            </a>
            <ChevronRightIcon className="size-4 shrink-0 text-muted-foreground transition-transform group-hover/card:translate-x-0.5 group-hover/card:text-foreground" />
          </div>
        </div>

        <Separator />

        <CatalogSpecs rows={specRows} />
      </div>
    </article>
  );
}

function PartsPage() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();

  const showAxes = search.axes ?? true;

  const updateSearch = (patch: Partial<ViewportDisplaySearch>) => {
    void navigate({
      search: (prev) => ({ ...prev, ...patch }),
      replace: true,
    });
  };

  return (
    <CatalogListLayout
      title={m.parts_page_title()}
      showAxes={showAxes}
      onToggleAxes={() => updateSearch({ axes: showAxes ? false : undefined })}
    >
      <section className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
        {PARTS_CATALOG.map((part) => (
          <PartCard key={part.id} part={part} showAxes={showAxes} />
        ))}
      </section>
    </CatalogListLayout>
  );
}
