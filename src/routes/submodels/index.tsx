import { createFileRoute } from "@tanstack/react-router";

import { CatalogCard } from "@/components/catalog/catalog-card";
import { CatalogListLayout } from "@/components/catalog/catalog-list-layout";
import { getSubmodelSpecRows } from "@/components/submodels/submodel-specs";
import { Text } from "@/components/ui/text";
import {
  validateViewportDisplaySearch,
  type ViewportDisplaySearch,
} from "@/components/viewport/viewport-search";
import { m } from "@/paraglide/messages";
import { SUBMODELS_CATALOG, type SubmodelDefinition } from "@/submodels";

export const Route = createFileRoute("/submodels/")({
  head: () => ({
    meta: [
      {
        title: m.app_page_title({
          page: m.submodels_page_title(),
          app: m.app_name(),
        }),
      },
    ],
  }),
  validateSearch: validateViewportDisplaySearch,
  component: SubmodelsPage,
});

function SubmodelCard({
  submodel,
  showAxes,
}: {
  submodel: SubmodelDefinition;
  showAxes: boolean;
}) {
  return (
    <CatalogCard
      name={submodel.getName()}
      link={{
        to: "/submodels/$submodelId",
        params: { submodelId: submodel.id },
      }}
      cameraStorageKey={`submodel-card:${submodel.id}`}
      buildMesh={submodel.buildMesh}
      showAxes={showAxes}
      gridMode="stud-edges"
      specs={getSubmodelSpecRows(submodel)}
    />
  );
}

function SubmodelsPage() {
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
      title={m.submodels_page_title()}
      showAxes={showAxes}
      onToggleAxes={() => updateSearch({ axes: showAxes ? false : undefined })}
    >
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
            />
          ))}
        </section>
      )}
    </CatalogListLayout>
  );
}
