import DefaultLayout from "@/layouts/default";
import { Divider } from "@heroui/react";
import { CanvasPanel } from "@/components/canvas";
import { PosePanel } from "@/components/pose";
import { MotorsPanel } from "@/components/motors";
import { MessagesPanel } from "@/components/messages";
import { HubsPanel } from "@/components/hubs";
import { Column } from "@/components/dashboard";

export default function IndexPage() {
  return (
    <DefaultLayout>
      <div className="flex h-full divide-x divide-neutral-700">
        <Column className="max-w-md shrink-0 max-md:hidden">
          <HubsPanel />
          <Divider />
          <MessagesPanel />
        </Column>
        <Column className="grow relative">
          <CanvasPanel className="absolute inset-0" />
        </Column>
        <Column className="max-w-md shrink-0 max-lg:hidden">
          <PosePanel />
          <Divider />
          <MotorsPanel />
        </Column>
      </div>
    </DefaultLayout>
  );
}
