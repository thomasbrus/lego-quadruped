import { Link } from "@tanstack/react-router";

import { CatalogTableCard } from "@/components/catalog/catalog-table-card";
import { BricklinkLink } from "@/components/parts/bricklink-link";
import { getPartCategoryLabel } from "@/components/parts/part-category-label";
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
import { PARTS_CATALOG } from "@/parts";
import type { SubmodelDefinition } from "@/submodels";

const PARTS_BY_ID = new Map(PARTS_CATALOG.map((part) => [part.id, part]));

interface SubmodelPartRow {
  partId: string;
  hasPartDetail: boolean;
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
      hasPartDetail: Boolean(part),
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
    <CatalogTableCard
      heading={m.submodels_parts_heading()}
      countLabel={m.submodels_parts_total_count({
        count: submodel.parts.length,
      })}
    >
      <Table>
        <TableHeader>
          <TableRow className="border-b border-border bg-muted/40">
            <TableHead>{m.submodels_parts_col_part()}</TableHead>
            <TableHead>{m.submodels_parts_col_category()}</TableHead>
            <TableHead>{m.submodels_parts_col_number()}</TableHead>
            <TableHead className="text-right">
              {m.submodels_parts_col_qty()}
            </TableHead>
          </TableRow>
        </TableHeader>

        <TableBody>
          {rows.map((row) => (
            <TableRow key={row.partId}>
              <TableCell>
                {row.hasPartDetail ? (
                  <Link
                    to="/parts/$partId"
                    params={{ partId: row.partId }}
                    className="rounded-sm text-sm font-medium text-foreground underline-offset-4 transition-colors hover:text-primary hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                  >
                    {row.name}
                  </Link>
                ) : (
                  <Text as="span" variant="body" tone="default">
                    {row.name}
                  </Text>
                )}
              </TableCell>
              <TableCell>
                {row.categoryLabel ? (
                  <Text as="span" variant="body" tone="muted">
                    {row.categoryLabel}
                  </Text>
                ) : null}
              </TableCell>
              <TableCell>
                {row.bricklinkUrl ? (
                  <BricklinkLink
                    href={row.bricklinkUrl}
                    partNumber={row.partNumber}
                    className="font-mono"
                  />
                ) : (
                  <Text as="span" variant="mono" tone="default">
                    #{row.partNumber}
                  </Text>
                )}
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
