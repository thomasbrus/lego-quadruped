import type { ReactNode } from "react";

import { Separator } from "@/components/ui/separator";
import { Text } from "@/components/ui/text";

interface CatalogTableCardProps {
  heading: string;
  countLabel: string;
  children: ReactNode;
}

export function CatalogTableCard({
  heading,
  countLabel,
  children,
}: CatalogTableCardProps) {
  return (
    <section className="flex flex-col overflow-hidden rounded-lg border border-border bg-card">
      <div className="flex items-center justify-between gap-2 px-4 py-3">
        <Text as="h3" variant="heading">
          {heading}
        </Text>
        <Text variant="mono" tone="default">
          {countLabel}
        </Text>
      </div>

      <Separator />

      {children}
    </section>
  );
}
