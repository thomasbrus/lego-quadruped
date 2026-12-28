import { Axis3dIcon } from "lucide-react";
import type { ReactNode } from "react";

import { AppHeader } from "@/components/layout/app-header";
import { Button } from "@/components/ui/button";
import { Text } from "@/components/ui/text";
import { m } from "@/paraglide/messages";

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
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <AppHeader />

      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-6 py-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <Text as="h2" variant="title">
            {title}
          </Text>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant={showAxes ? "secondary" : "outline"}
              size="sm"
              aria-pressed={showAxes}
              onClick={onToggleAxes}
            >
              <Axis3dIcon className="size-3.5" />
              {m.parts_toggle_axes()}
            </Button>
          </div>
        </div>

        {children}
      </main>
    </div>
  );
}
