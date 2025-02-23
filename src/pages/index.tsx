import DefaultLayout from "@/layouts/default";
import { CubeIcon } from "@heroicons/react/24/outline";
import { Button, Card, CardBody, CardHeader, Divider, Dropdown, DropdownItem, DropdownMenu, DropdownTrigger } from "@heroui/react";
import clsx from "clsx";

function Column({ children, className }: { className?: string; children: React.ReactNode }) {
  return <aside className={clsx("grow flex flex-col gap-6", className)}>{children}</aside>;
}

function Title({ children }: { children: React.ReactNode }) {
  return <h1 className="text-xl tracking-tight font-semibold">{children}</h1>;
}

function Panel({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <Card>
      <CardHeader className="flex gap-3">
        <Title>{title}</Title>
      </CardHeader>
      <Divider />
      <CardBody>{children}</CardBody>
    </Card>
  );
}

const viewports = [
  { name: "Reset", shortcut: "0" },
  { name: "Front", shortcut: "1" },
  { name: "Back", shortcut: "2" },
  { name: "Left", shortcut: "3" },
  { name: "Right", shortcut: "4" },
  { name: "Top", shortcut: "5" },
  { name: "Bottom", shortcut: "6" },
];

export default function IndexPage() {
  return (
    <DefaultLayout>
      <div className="flex gap-6">
        <Column className="max-w-md shrink-0">
          <Panel title="Hubs">...</Panel>
          <Panel title="Motors">...</Panel>
          <Panel title="Settings">...</Panel>
        </Column>
        <Column className="grow">
          <header className="flex gap-2 justify-end">
            <Dropdown placement="bottom-center">
              <DropdownTrigger>
                <Button variant="bordered" isIconOnly>
                  <CubeIcon className="w-6" />
                </Button>
              </DropdownTrigger>
              <DropdownMenu>
                {viewports.map((viewport) => (
                  <DropdownItem key={viewport.name.toLowerCase()} shortcut={viewport.shortcut}>
                    {viewport.name}
                  </DropdownItem>
                ))}
              </DropdownMenu>
            </Dropdown>
          </header>
        </Column>
        <Column className="max-w-md shrink-0">
          <Panel title="Pose control">...</Panel>
          <Panel title="Motion control">...</Panel>
        </Column>
      </div>
    </DefaultLayout>
  );
}
