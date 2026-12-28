import { cn } from "cn";
import { ExternalLinkIcon } from "lucide-react";

import { buttonVariants } from "@/components/ui/button";
import { m } from "@/paraglide/messages";

interface BricklinkLinkProps {
  href: string;
  partNumber: string;
  variant?: "inline" | "outline";
  className?: string;
}

export function BricklinkLink({
  href,
  partNumber,
  variant = "inline",
  className,
}: BricklinkLinkProps) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      title={m.parts_bricklink_link()}
      className={cn(
        variant === "outline"
          ? buttonVariants({ variant: "outline", size: "sm" })
          : "inline-flex shrink-0 items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-foreground transition-colors hover:bg-accent",
        className
      )}
    >
      #{partNumber}
      <ExternalLinkIcon
        className={variant === "outline" ? "size-3.5" : "size-3"}
      />
    </a>
  );
}
