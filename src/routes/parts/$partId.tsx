import { createFileRoute } from "@tanstack/react-router";

import {
  CatalogDetailView,
  CatalogNotFoundView,
} from "@/components/catalog/catalog-detail-view";
import type { CatalogSpecRow } from "@/components/catalog/catalog-specs";
import { BricklinkLink } from "@/components/parts/bricklink-link";
import { getPartCategoryLabel } from "@/components/parts/part-category-label";
import { PartSubmodelsTable } from "@/components/parts/part-submodels-table";
import {
  validateViewportDisplaySearch,
  type ViewportDisplaySearch,
} from "@/components/viewport/viewport-search";
import { m } from "@/paraglide/messages";
import { getPartById } from "@/parts";

export const Route = createFileRoute("/parts/$partId")({
  head: ({ params }) => {
    const part = getPartById(params.partId);
    return {
      meta: [
        {
          title: m.app_page_title({
            page: part ? part.getName() : m.parts_not_found_title(),
            app: m.app_name(),
          }),
        },
      ],
    };
  },
  validateSearch: validateViewportDisplaySearch,
  component: PartDetailPage,
});

function PartDetailPage() {
  const { partId } = Route.useParams();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const part = getPartById(partId);

  const showAxes = search.axes ?? true;

  const updateSearch = (patch: Partial<ViewportDisplaySearch>) => {
    void navigate({
      search: (prev) => ({ ...prev, ...patch }),
      replace: true,
    });
  };

  if (!part) {
    return (
      <CatalogNotFoundView
        title={m.parts_not_found_title()}
        description={m.parts_not_found_description()}
        backTo="/parts"
        backLabel={m.parts_back_to_list()}
      />
    );
  }

  const specs: CatalogSpecRow[] = [
    {
      id: "category",
      label: m.parts_spec_category(),
      value: getPartCategoryLabel(part.category),
    },
    ...part.specs.map((spec) => ({
      id: spec.id,
      label: spec.getLabel(),
      value: spec.value,
    })),
  ];

  return (
    <CatalogDetailView
      name={part.getName()}
      backTo="/parts"
      backLabel={m.parts_back_to_list()}
      cameraStorageKey={`part-detail:${part.id}`}
      buildMesh={part.buildMesh}
      gridMode="hole-centers"
      showAxes={showAxes}
      onToggleAxes={() => updateSearch({ axes: showAxes ? false : undefined })}
      specs={specs}
      headerActions={
        <BricklinkLink
          href={part.bricklinkUrl}
          partNumber={part.partNumber}
          variant="outline"
        />
      }
    >
      <PartSubmodelsTable part={part} />
    </CatalogDetailView>
  );
}
