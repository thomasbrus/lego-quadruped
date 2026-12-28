import { Link } from "@tanstack/react-router";
import { ArrowLeftIcon, Axis3dIcon } from "lucide-react";
import type { ReactNode } from "react";
import type * as THREE from "three";

import { AppHeader } from "@/components/layout/app-header";
import { PartPreviewCanvas } from "@/components/parts/part-preview-canvas";
import type { PreviewGridMode } from "@/components/parts/part-preview-scene";
import { Button, buttonVariants } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Text } from "@/components/ui/text";
import { m } from "@/paraglide/messages";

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
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <AppHeader />

      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col items-center justify-center gap-3 px-6 py-12 text-center">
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
      </main>
    </div>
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
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <AppHeader />

      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-5 px-6 py-6">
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
      </main>
    </div>
  );
}
