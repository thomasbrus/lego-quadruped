import { Link } from "@tanstack/react-router";
import { ChevronRightIcon } from "lucide-react";
import type { ReactNode } from "react";
import type * as THREE from "three";

import { PartPreviewCanvas } from "@/components/parts/part-preview-canvas";
import type { PreviewGridMode } from "@/components/parts/part-preview-scene";
import { Separator } from "@/components/ui/separator";
import { Text } from "@/components/ui/text";

import { CatalogSpecs, type CatalogSpecRow } from "./catalog-specs";

type CatalogCardLink =
  | { to: "/parts/$partId"; params: { partId: string } }
  | { to: "/submodels/$submodelId"; params: { submodelId: string } };

interface CatalogCardProps {
  name: string;
  link: CatalogCardLink;
  cameraStorageKey: string;
  buildMesh: () => THREE.Group;
  showAxes: boolean;
  gridMode: PreviewGridMode;
  specs: readonly CatalogSpecRow[];
  headerAction?: ReactNode;
}

export function CatalogCard({
  name,
  link,
  cameraStorageKey,
  buildMesh,
  showAxes,
  gridMode,
  specs,
  headerAction,
}: CatalogCardProps) {
  return (
    <article className="flex flex-col overflow-hidden rounded-lg border border-border bg-card">
      <PartPreviewCanvas
        cameraStorageKey={cameraStorageKey}
        partName={name}
        buildMesh={buildMesh}
        showAxes={showAxes}
        gridMode={gridMode}
      />

      {headerAction ? (
        <div className="group/card relative flex flex-1 flex-col gap-3 p-4 transition-colors hover:bg-accent/40">
          <div className="flex items-center justify-between gap-2">
            <Link
              {...link}
              className="flex min-w-0 items-center gap-1 rounded-sm after:absolute after:inset-0 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              <Text
                as="h3"
                variant="heading"
                className="transition-colors group-hover/card:text-primary"
              >
                {name}
              </Text>
            </Link>

            <div className="flex shrink-0 items-center gap-1">
              {headerAction}
              <ChevronRightIcon className="size-4 shrink-0 text-muted-foreground transition-transform group-hover/card:translate-x-0.5 group-hover/card:text-foreground" />
            </div>
          </div>

          <Separator />

          <CatalogSpecs rows={specs} />
        </div>
      ) : (
        <Link
          {...link}
          className="group flex flex-1 flex-col gap-3 p-4 transition-colors hover:bg-accent/40 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none focus-visible:ring-inset"
        >
          <div className="flex items-center justify-between gap-2">
            <Text
              as="h3"
              variant="heading"
              className="transition-colors group-hover:text-primary"
            >
              {name}
            </Text>
            <ChevronRightIcon className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-foreground" />
          </div>

          <Separator />

          <CatalogSpecs rows={specs} />
        </Link>
      )}
    </article>
  );
}
