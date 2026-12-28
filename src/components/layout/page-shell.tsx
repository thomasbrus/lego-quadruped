import { cn } from "cn";
import type { ReactNode } from "react";

import { AppHeader } from "@/components/layout/app-header";

interface PageShellProps {
  children: ReactNode;
  className?: string;
}

export function PageShell({ children, className }: PageShellProps) {
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <AppHeader />
      <main
        className={cn(
          "mx-auto flex w-full max-w-6xl flex-1 flex-col px-6 py-6",
          className
        )}
      >
        {children}
      </main>
    </div>
  );
}
