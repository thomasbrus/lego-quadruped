import { ExternalLinkIcon } from "lucide-react";

import { Separator } from "@/components/ui/separator";
import { Text } from "@/components/ui/text";
import { m } from "@/paraglide/messages";
import { PARTS_CATALOG, type PartCategory } from "@/parts";
import type { SubmodelDefinition } from "@/submodels";

const PARTS_BY_ID = new Map(PARTS_CATALOG.map((part) => [part.id, part]));

function getPartCategoryLabel(category: PartCategory): string {
  switch (category) {
    case "axle":
      return m.parts_category_axle();
    case "pin":
      return m.parts_category_pin();
    case "liftarm":
      return m.parts_category_liftarm();
    case "frame":
      return m.parts_category_frame();
    case "gear":
      return m.parts_category_gear();
    case "motor":
      return m.parts_category_motor();
    case "hub":
      return m.parts_category_hub();
    case "turntable":
      return m.parts_category_turntable();
    case "connector":
      return m.parts_category_connector();
    case "wheel":
      return m.parts_category_wheel();
    case "tire":
      return m.parts_category_tire();
  }
}

interface SubmodelPartRow {
  partId: string;
  name: string;
  categoryLabel: string | null;
  partNumber: string;
  bricklinkUrl: string | null;
  count: number;
}

function summarizeSubmodelParts(
  submodel: SubmodelDefinition
): SubmodelPartRow[] {
  const counts = new Map<string, number>();
  for (const placement of submodel.parts) {
    counts.set(placement.partId, (counts.get(placement.partId) ?? 0) + 1);
  }

  return Array.from(counts.entries()).map(([partId, count]) => {
    const part = PARTS_BY_ID.get(partId);
    return {
      partId,
      name: part ? part.getName() : partId,
      categoryLabel: part ? getPartCategoryLabel(part.category) : null,
      partNumber: part ? part.partNumber : partId,
      bricklinkUrl: part ? part.bricklinkUrl : null,
      count,
    };
  });
}

interface SubmodelPartsTableProps {
  submodel: SubmodelDefinition;
}

export function SubmodelPartsTable({ submodel }: SubmodelPartsTableProps) {
  const rows = summarizeSubmodelParts(submodel);

  if (rows.length === 0) {
    return null;
  }

  return (
    <section className="flex flex-col overflow-hidden rounded-lg border border-border bg-card">
      <div className="flex items-center justify-between gap-2 px-4 py-3">
        <Text as="h3" variant="heading">
          {m.submodels_parts_heading()}
        </Text>
        <Text variant="mono" tone="default">
          {m.submodels_parts_total_count({ count: submodel.parts.length })}
        </Text>
      </div>

      <Separator />

      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left">
          <thead>
            <tr className="border-b border-border bg-muted/40">
              <th scope="col" className="px-4 py-2.5">
                <Text as="span" variant="label" tone="muted">
                  {m.submodels_parts_col_part()}
                </Text>
              </th>
              <th scope="col" className="px-4 py-2.5">
                <Text as="span" variant="label" tone="muted">
                  {m.submodels_parts_col_category()}
                </Text>
              </th>
              <th scope="col" className="px-4 py-2.5">
                <Text as="span" variant="label" tone="muted">
                  {m.submodels_parts_col_number()}
                </Text>
              </th>
              <th scope="col" className="px-4 py-2.5 text-right">
                <Text as="span" variant="label" tone="muted">
                  {m.submodels_parts_col_qty()}
                </Text>
              </th>
            </tr>
          </thead>

          <tbody className="divide-y divide-border">
            {rows.map((row) => (
              <tr key={row.partId}>
                <td className="px-4 py-3">
                  <Text as="span" variant="body" tone="default">
                    {row.name}
                  </Text>
                </td>
                <td className="px-4 py-3">
                  {row.categoryLabel ? (
                    <Text as="span" variant="body" tone="muted">
                      {row.categoryLabel}
                    </Text>
                  ) : null}
                </td>
                <td className="px-4 py-3">
                  {row.bricklinkUrl ? (
                    <a
                      href={row.bricklinkUrl}
                      target="_blank"
                      rel="noreferrer"
                      title={m.parts_bricklink_link()}
                      className="inline-flex items-center gap-1 rounded-md px-2 py-1 font-mono text-xs font-medium text-foreground transition-colors hover:bg-accent"
                    >
                      #{row.partNumber}
                      <ExternalLinkIcon className="size-3" />
                    </a>
                  ) : (
                    <Text as="span" variant="mono" tone="default">
                      #{row.partNumber}
                    </Text>
                  )}
                </td>
                <td className="px-4 py-3 text-right">
                  <Text as="span" variant="mono" tone="default">
                    {row.count}
                  </Text>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
