import { Text } from "@/components/ui/text";

export interface CatalogSpecRow {
  id: string;
  label: string;
  value: string;
}

interface CatalogSpecsProps {
  rows: readonly CatalogSpecRow[];
  layout?: "list" | "grid";
}

export function CatalogSpecs({ rows, layout = "list" }: CatalogSpecsProps) {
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
