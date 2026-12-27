import { getSubmodelUsage, QUADRUPED_ASSEMBLY } from "@/assembly";
import { Text } from "@/components/ui/text";
import { m } from "@/paraglide/messages";
import { getSubmodelDimensions, type SubmodelDefinition } from "@/submodels";

interface SubmodelSpecsProps {
  submodel: SubmodelDefinition;
  layout?: "list" | "grid";
}

export function SubmodelSpecs({
  submodel,
  layout = "list",
}: SubmodelSpecsProps) {
  const usage = getSubmodelUsage(QUADRUPED_ASSEMBLY, submodel.id);
  const [x, y, z] = getSubmodelDimensions(submodel);

  const rows: Array<{ id: string; label: string; value: string }> = [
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

  if (layout === "grid") {
    return (
      <dl className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {rows.map((row) => (
          <div key={row.id} className="flex flex-col gap-0.5">
            <Text as="dt" variant="body" tone="muted">
              {row.label}
            </Text>
            <Text as="dd" variant="mono" tone="default">
              {row.value}
            </Text>
          </div>
        ))}
      </dl>
    );
  }

  return (
    <dl className="flex flex-col gap-1.5">
      {rows.map((row) => (
        <div key={row.id} className="flex items-center justify-between gap-2">
          <Text as="dt" variant="body" tone="muted">
            {row.label}
          </Text>
          <Text as="dd" variant="mono" tone="default">
            {row.value}
          </Text>
        </div>
      ))}
    </dl>
  );
}
