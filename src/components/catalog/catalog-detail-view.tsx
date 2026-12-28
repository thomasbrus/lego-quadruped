import { Link } from "@tanstack/react-router";
import { ArrowLeftIcon } from "lucide-react";
import type { ReactNode } from "react";
import type * as THREE from "three";

import { PageShell } from "@/components/layout/page-shell";
import { PartPreviewCanvas } from "@/components/parts/part-preview-canvas";
import type { PreviewGridMode } from "@/components/parts/part-preview-scene";
import { buttonVariants } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Text } from "@/components/ui/text";
import { AxesToggleButton } from "@/components/viewport/axes-toggle-button";

import { CatalogSpecs, type CatalogSpecRow } from "./catalog-specs";

type CatalogListRoute = "/submodels" | "/parts";

interface CatalogNotFoundViewProps {
  title: string;
  description: string;
  backTo: CatalogListRoute;
  backLabel: string;
}

export function CatalogNotFoundView({
  title,
  description,
  backTo,
  backLabel,
}: CatalogNotFoundViewProps) {
  return (
    <PageShell className="items-center justify-center gap-3 py-12 text-center">
      <Text as="h2" variant="title">
        {title}
      </Text>
      <Text variant="body" tone="muted">
        {description}
      </Text>
      <Link
        to={backTo}
        className={buttonVariants({ variant: "outline", size: "default" })}
      >
        <ArrowLeftIcon className="size-4" />
        {backLabel}
      </Link>
    </PageShell>
  );
}

interface CatalogDetailViewProps {
  name: string;
  backTo: CatalogListRoute;
  backLabel: string;
  cameraStorageKey: string;
  buildMesh: () => THREE.Group;
  gridMode: PreviewGridMode;
  showAxes: boolean;
  onToggleAxes: () => void;
  specs: readonly CatalogSpecRow[];
  headerActions?: ReactNode;
  children?: ReactNode;
}

export function CatalogDetailView({
  name,
  backTo,
  backLabel,
  cameraStorageKey,
  buildMesh,
  gridMode,
  showAxes,
  onToggleAxes,
  specs,
  headerActions,
  children,
}: CatalogDetailViewProps) {
  return (
    <PageShell className="gap-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <Link
            to={backTo}
            className={buttonVariants({ variant: "outline", size: "sm" })}
          >
            <ArrowLeftIcon className="size-3.5" />
            {backLabel}
          </Link>

          <Text as="h2" variant="title">
            {name}
          </Text>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {headerActions}
          <AxesToggleButton showAxes={showAxes} onToggle={onToggleAxes} />
        </div>
      </div>

      <section className="flex flex-col overflow-hidden rounded-lg border border-border bg-card">
        <PartPreviewCanvas
          cameraStorageKey={cameraStorageKey}
          partName={name}
          buildMesh={buildMesh}
          showAxes={showAxes}
          gridMode={gridMode}
          showViewControls
          enableZoom
          enablePan
          className="h-[60vh] max-h-[760px] min-h-96"
        />

        <Separator />

        <div className="p-4">
          <CatalogSpecs rows={specs} layout="grid" />
        </div>
      </section>

      {children}
    </PageShell>
  );
}
