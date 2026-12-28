import { Link } from "@tanstack/react-router";

import { getSubmodelUsage, QUADRUPED_ASSEMBLY } from "@/assembly";
import { CatalogTableCard } from "@/components/catalog/catalog-table-card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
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
    <CatalogTableCard
      heading={m.parts_submodels_heading()}
      countLabel={countLabel}
    >
      <Table>
        <TableHeader>
          <TableRow className="border-b border-border bg-muted/40">
            <TableHead>{m.parts_submodels_col_submodel()}</TableHead>
            <TableHead>{m.parts_submodels_col_usage()}</TableHead>
            <TableHead className="text-right">
              {m.parts_submodels_col_qty()}
            </TableHead>
          </TableRow>
        </TableHeader>

        <TableBody>
          {rows.map((row) => (
            <TableRow key={row.submodelId}>
              <TableCell>
                <Link
                  to="/submodels/$submodelId"
                  params={{ submodelId: row.submodelId }}
                  className="rounded-sm text-sm font-medium text-foreground underline-offset-4 transition-colors hover:text-primary hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                >
                  {row.name}
                </Link>
              </TableCell>
              <TableCell>
                {row.usageLabel ? (
                  <Text as="span" variant="body" tone="muted">
                    {row.usageLabel}
                  </Text>
                ) : null}
              </TableCell>
              <TableCell className="text-right">
                <Text as="span" variant="mono" tone="default">
                  {row.count}
                </Text>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </CatalogTableCard>
  );
}
