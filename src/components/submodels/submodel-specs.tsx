import { getSubmodelUsage, QUADRUPED_ASSEMBLY } from "@/assembly";
import {
  CatalogSpecs,
  type CatalogSpecRow,
} from "@/components/catalog/catalog-specs";
import { m } from "@/paraglide/messages";
import { getSubmodelDimensions, type SubmodelDefinition } from "@/submodels";

export function getSubmodelSpecRows(
  submodel: SubmodelDefinition
): CatalogSpecRow[] {
  const usage = getSubmodelUsage(QUADRUPED_ASSEMBLY, submodel.id);
  const [x, y, z] = getSubmodelDimensions(submodel);

  const rows: CatalogSpecRow[] = [
    {
      id: "parts",
      label: m.submodels_spec_parts(),
      value: String(submodel.parts.length),
    },
  ];

  if (usage) {
    rows.push({
      id: "used-in",
      label: m.submodels_spec_used_in(),
      value:
        usage.section === "chassis"
          ? m.submodels_usage_chassis({ count: usage.count })
          : m.submodels_usage_legs({ count: usage.count }),
    });
  }

  rows.push({
    id: "dimensions",
    label: m.submodels_spec_dimensions(),
    value: m.submodels_dimensions_value({ x, y, z }),
  });

  return rows;
}

interface SubmodelSpecsProps {
  submodel: SubmodelDefinition;
  layout?: "list" | "grid";
}

export function SubmodelSpecs({
  submodel,
  layout = "list",
}: SubmodelSpecsProps) {
  return <CatalogSpecs rows={getSubmodelSpecRows(submodel)} layout={layout} />;
}
