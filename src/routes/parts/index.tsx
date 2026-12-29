import { createFileRoute } from "@tanstack/react-router";

import { CatalogCard } from "@/components/catalog/catalog-card";
import { CatalogListLayout } from "@/components/catalog/catalog-list-layout";
import { BricklinkLink } from "@/components/parts/bricklink-link";
import {
  validateViewportDisplaySearch,
  type ViewportDisplaySearch,
} from "@/components/viewport/viewport-search";
import { m } from "@/paraglide/messages";
import { PARTS_CATALOG, type PartDefinition } from "@/parts";

export const Route = createFileRoute("/parts/")({
  head: () => ({
    meta: [
      {
        title: m.app_page_title({
          page: m.parts_page_title(),
          app: m.app_name(),
        }),
      },
    ],
  }),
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
  const specRows = part.specs.map((spec) => ({
    id: spec.id,
    label: spec.getLabel(),
    value: spec.value,
  }));

  return (
    <CatalogCard
      name={part.getName()}
      link={{ to: "/parts/$partId", params: { partId: part.id } }}
      cameraStorageKey={`part-card:${part.id}`}
      buildMesh={part.buildMesh}
      showAxes={showAxes}
      gridMode="hole-centers"
      specs={specRows}
      headerAction={
        <BricklinkLink
          href={part.bricklinkUrl}
          partNumber={part.partNumber}
          className="relative z-10"
        />
      }
    />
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
