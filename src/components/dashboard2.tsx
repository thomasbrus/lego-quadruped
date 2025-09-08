import { Card, CardBody, CardHeader, Divider, Spacer } from "@heroui/react";
import clsx from "clsx";
import { HubsPanel } from "./hubs2";
import { MessagesPanel } from "./messages";
import { CanvasPanel } from "./canvas2";
import { MotorsPanel } from "./motors2";
import { PoseControlPanel } from "./pose-control2";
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

export function Panel({ title, children, actions }: { title: string; children: React.ReactNode; actions?: React.ReactNode }) {
  return (
    <Card radius="none" shadow="none">
      <CardHeader className="flex gap-3 justify-between">
        <h1 className="text-lg tracking-tight font-semibold">{title}</h1>
        {actions && <div className="flex gap-2 -my-1">{actions}</div>}
      </CardHeader>
      <Divider />
      <CardBody>{children}</CardBody>
    </Card>
  );
}
