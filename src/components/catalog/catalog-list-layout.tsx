import type { ReactNode } from "react";

import { PageShell } from "@/components/layout/page-shell";
import { Text } from "@/components/ui/text";
import { AxesToggleButton } from "@/components/viewport/axes-toggle-button";

interface CatalogListLayoutProps {
  title: string;
  showAxes: boolean;
  onToggleAxes: () => void;
  children: ReactNode;
}

export function CatalogListLayout({
  title,
  showAxes,
  onToggleAxes,
  children,
}: CatalogListLayoutProps) {
  return (
    <PageShell className="gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <Text as="h2" variant="title">
          {title}
        </Text>

        <div className="flex flex-wrap items-center gap-2">
          <AxesToggleButton showAxes={showAxes} onToggle={onToggleAxes} />
        </div>
      </div>

      {children}
    </PageShell>
  );
}
