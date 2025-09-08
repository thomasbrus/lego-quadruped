import { Divider, Spacer } from "@heroui/react";
import clsx from "clsx";
import { HubsPanel } from "./hubs";
import { MessagesPanel } from "./messages";
import { CanvasPanel } from "./canvas";
import { MotorsPanel } from "./motors";
import { PoseControlPanel } from "./pose-control";
import { SettingsPanel } from "./settings";

export function Dashboard() {
  return (
    <div className="flex h-full divide-x divide-neutral-700">
      <Column className="max-w-md shrink-0 max-xl:hidden">
        <HubsPanel />
        <Divider />
        <MessagesPanel />
      </Column>
      <Column className="relative">
        <CanvasPanel className="absolute inset-0" />
      </Column>
      <Column className="max-w-md shrink-0 max-md:hidden">
        <PoseControlPanel />
        <Divider />
        <MotorsPanel />
        <Divider />
        <SettingsPanel />
        <Spacer y={12} />
      </Column>
    </div>
  );
}

function Column({ children, className }: { className?: string; children: React.ReactNode }) {
  return <main className={clsx("px-px bg-neutral-900 overflow-auto w-full", className)}>{children}</main>;
}
