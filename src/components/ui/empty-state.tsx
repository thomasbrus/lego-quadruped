import { cn } from "cn";
import type { ReactNode } from "react";

import { Text } from "@/components/ui/text";

interface EmptyStateProps {
  icon: ReactNode;
  title: string;
  description: string;
  children?: ReactNode;
  className?: string;
}

export function EmptyState({
  icon,
  title,
  description,
  children,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        "flex flex-1 flex-col items-center justify-center gap-4 p-6 text-center",
        className
      )}
    >
      <div className="flex size-10 items-center justify-center rounded-full bg-muted">
        {icon}
      </div>
      <div className="flex flex-col gap-1">
        <Text as="h3" variant="heading">
          {title}
        </Text>
        <Text variant="body" tone="muted">
          {description}
        </Text>
      </div>
      {children}
    </div>
  );
}
