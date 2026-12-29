import { createFileRoute } from "@tanstack/react-router";

import {
  CatalogDetailView,
  CatalogNotFoundView,
} from "@/components/catalog/catalog-detail-view";
import { SubmodelPartsTable } from "@/components/submodels/submodel-parts-table";
import { getSubmodelSpecRows } from "@/components/submodels/submodel-specs";
import {
  validateViewportDisplaySearch,
  type ViewportDisplaySearch,
} from "@/components/viewport/viewport-search";
import { m } from "@/paraglide/messages";
import { getSubmodelById } from "@/submodels";

export const Route = createFileRoute("/submodels/$submodelId")({
  head: ({ params }) => {
    const submodel = getSubmodelById(params.submodelId);
    return {
      meta: [
        {
          title: m.app_page_title({
            page: submodel ? submodel.getName() : m.submodels_not_found_title(),
            app: m.app_name(),
          }),
        },
      ],
    };
  },
  validateSearch: validateViewportDisplaySearch,
  component: SubmodelDetailPage,
});

function SubmodelDetailPage() {
  const { submodelId } = Route.useParams();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const submodel = getSubmodelById(submodelId);

  const showAxes = search.axes ?? true;

  const updateSearch = (patch: Partial<ViewportDisplaySearch>) => {
    void navigate({
      search: (prev) => ({ ...prev, ...patch }),
      replace: true,
    });
  };

  if (!submodel) {
    return (
      <CatalogNotFoundView
        title={m.submodels_not_found_title()}
        description={m.submodels_not_found_description()}
        backTo="/submodels"
        backLabel={m.submodels_back_to_list()}
      />
    );
  }

  return (
    <CatalogDetailView
      name={submodel.getName()}
      backTo="/submodels"
      backLabel={m.submodels_back_to_list()}
      cameraStorageKey={`submodel-detail:${submodel.id}`}
      buildMesh={submodel.buildMesh}
      gridMode="stud-edges"
      showAxes={showAxes}
      onToggleAxes={() => updateSearch({ axes: showAxes ? false : undefined })}
      specs={getSubmodelSpecRows(submodel)}
    >
      <SubmodelPartsTable submodel={submodel} />
    </CatalogDetailView>
  );
}
