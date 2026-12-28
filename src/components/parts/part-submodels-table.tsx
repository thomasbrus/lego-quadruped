import { Link } from "@tanstack/react-router";

import { getSubmodelUsage, QUADRUPED_ASSEMBLY } from "@/assembly";
import { Separator } from "@/components/ui/separator";
import { Text } from "@/components/ui/text";
import { m } from "@/paraglide/messages";
import type { PartDefinition } from "@/parts";
import { SUBMODELS_CATALOG } from "@/submodels";

interface PartSubmodelRow {
  submodelId: string;
  name: string;
  usageLabel: string | null;
  count: number;
}

function summarizePartSubmodels(part: PartDefinition): PartSubmodelRow[] {
  const rows: PartSubmodelRow[] = [];

  for (const submodel of SUBMODELS_CATALOG) {
    let count = 0;
    for (const placement of submodel.parts) {
      if (placement.partId === part.id) {
        count += 1;
      }
    }

    if (count === 0) continue;

    const usage = getSubmodelUsage(QUADRUPED_ASSEMBLY, submodel.id);
    const usageLabel = usage
      ? usage.section === "chassis"
        ? m.submodels_usage_chassis({ count: usage.count })
        : m.submodels_usage_legs({ count: usage.count })
      : null;

    rows.push({
      submodelId: submodel.id,
      name: submodel.getName(),
      usageLabel,
      count,
    });
  }

  return rows;
}

interface PartSubmodelsTableProps {
  part: PartDefinition;
}

export function PartSubmodelsTable({ part }: PartSubmodelsTableProps) {
  const rows = summarizePartSubmodels(part);

  if (rows.length === 0) {
    return null;
  }

  const countLabel =
    rows.length === 1
      ? m.parts_submodels_count_one()
      : m.parts_submodels_count({ count: rows.length });

  return (
    <section className="flex flex-col overflow-hidden rounded-lg border border-border bg-card">
      <div className="flex items-center justify-between gap-2 px-4 py-3">
        <Text as="h3" variant="heading">
          {m.parts_submodels_heading()}
        </Text>
        <Text variant="mono" tone="default">
          {countLabel}
        </Text>
      </div>

      <Separator />

      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left">
          <thead>
            <tr className="border-b border-border bg-muted/40">
              <th scope="col" className="px-4 py-2.5">
                <Text as="span" variant="label" tone="muted">
                  {m.parts_submodels_col_submodel()}
                </Text>
              </th>
              <th scope="col" className="px-4 py-2.5">
                <Text as="span" variant="label" tone="muted">
                  {m.parts_submodels_col_usage()}
                </Text>
              </th>
              <th scope="col" className="px-4 py-2.5 text-right">
                <Text as="span" variant="label" tone="muted">
                  {m.parts_submodels_col_qty()}
                </Text>
              </th>
            </tr>
          </thead>

          <tbody className="divide-y divide-border">
            {rows.map((row) => (
              <tr key={row.submodelId}>
                <td className="px-4 py-3">
                  <Link
                    to="/submodels/$submodelId"
                    params={{ submodelId: row.submodelId }}
                    className="rounded-sm text-sm font-medium text-foreground underline-offset-4 transition-colors hover:text-primary hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                  >
                    {row.name}
                  </Link>
                </td>
                <td className="px-4 py-3">
                  {row.usageLabel ? (
                    <Text as="span" variant="body" tone="muted">
                      {row.usageLabel}
                    </Text>
                  ) : null}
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
