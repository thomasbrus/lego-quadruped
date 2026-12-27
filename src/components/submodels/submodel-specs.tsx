import { Text } from "@/components/ui/text";
import { m } from "@/paraglide/messages";
import { PARTS_CATALOG } from "@/parts";
import type { SubmodelDefinition } from "@/submodels";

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

interface SubmodelSpecsProps {
  submodel: SubmodelDefinition;
}

export function SubmodelSpecs({ submodel }: SubmodelSpecsProps) {
  const { x, y, z } = submodel.dimensions;
  const partSummaries = summarizeSubmodelParts(submodel);

  return (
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
  );
}
