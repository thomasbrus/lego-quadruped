import DefaultLayout from "@/layouts/default";
import {
  Battery0Icon,
  Battery50Icon,
  Battery100Icon,
  ArrowLongUpIcon,
  ArrowLongDownIcon,
  ArrowLongLeftIcon,
  ArrowLongRightIcon,
  ArrowDownLeftIcon,
  ArrowUpRightIcon,
  ArrowUturnDownIcon,
  ArrowUturnUpIcon,
  ArrowUturnLeftIcon,
  ArrowUturnRightIcon,
  ArrowTurnRightUpIcon,
  ArrowTurnRightDownIcon,
} from "@heroicons/react/16/solid";
import { CubeIcon } from "@heroicons/react/24/outline";
import {
  Button,
  Card,
  CardBody,
  CardHeader,
  Chip,
  Divider,
  Dropdown,
  DropdownItem,
  DropdownMenu,
  DropdownTrigger,
  Slider,
  SliderProps,
  Tab,
  Table,
  TableBody,
  TableCell,
  TableColumn,
  TableHeader,
  TableRow,
  Tabs,
} from "@heroui/react";
import clsx from "clsx";

function Column({ children, className }: { className?: string; children: React.ReactNode }) {
  return <aside className={clsx("grow flex flex-col gap-6", className)}>{children}</aside>;
}

function Title({ children }: { children: React.ReactNode }) {
  return <h1 className="text-lg tracking-tight font-semibold">{children}</h1>;
}

function Panel({ title, children, actions }: { title: string; children: React.ReactNode; actions?: React.ReactNode }) {
  return (
    <Card>
      <CardHeader className="flex gap-3 justify-between">
        <Title>{title}</Title>
        {actions && <div className="flex gap-2 -my-1">{actions}</div>}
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

function HubsPanel() {
  const items = [
    { name: "Technic Hub A", batteryLevel: 98 },
    { name: "Technic Hub B", batteryLevel: 48 },
    { name: "Technic Hub C", batteryLevel: 18 },
  ];

  function batteryLevelColor(batteryLevel: number) {
    if (batteryLevel > 50) return "success";
    if (batteryLevel > 25) return "warning";
    return "danger";
  }

  function batteryLevelIcon(batteryLevel: number) {
    let Component;

    if (batteryLevel > 50) {
      Component = Battery100Icon;
    } else if (batteryLevel > 25) {
      Component = Battery50Icon;
    } else {
      Component = Battery0Icon;
    }

    return <Component className="w-4 ml-1" />;
  }

  return (
    <Panel
      title="Hubs"
      actions={
        <Button variant="faded" size="sm" color="danger">
          Shutdown
        </Button>
      }
    >
      <Table hideHeader removeWrapper aria-label="Hubs">
        <TableHeader>
          <TableColumn>Name</TableColumn>
          <TableColumn>Status</TableColumn>
          <TableColumn>Actions</TableColumn>
        </TableHeader>
        <TableBody items={items}>
          {({ name, batteryLevel }) => (
            <TableRow key={name}>
              <TableCell>{name}</TableCell>
              <TableCell>
                <Chip
                  className="capitalize"
                  color={batteryLevelColor(batteryLevel)}
                  size="sm"
                  variant="dot"
                  endContent={batteryLevelIcon(batteryLevel)}
                >
                  {batteryLevel}%
                </Chip>
              </TableCell>
              <TableCell className="w-px">
                <Button variant="faded" size="sm">
                  Disconnect
                </Button>
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>
    </Panel>
  );
}

function PoseControlPanel() {
  const sliderProps: SliderProps = {
    color: "foreground",
    showSteps: true,
    step: 10,
    defaultValue: 0,
    minValue: -100,
    maxValue: 100,
    getValue: (value) => `${value}%`,
  };

  return (
    <Panel
      title="Pose control"
      actions={
        <Button variant="faded" size="sm">
          Reset
        </Button>
      }
    >
      <Tabs>
        <Tab key="presets" title="Presets">
          <div className="grid grid-cols-4 gap-4">
            <Button variant="solid" size="sm">
              Up
            </Button>
            <Button variant="solid" size="sm">
              Down
            </Button>
            <Button variant="solid" size="sm">
              Tilt up
            </Button>
            <Button variant="solid" size="sm">
              Tilt down
            </Button>
            <Button variant="solid" size="sm">
              Lean left
            </Button>
            <Button variant="solid" size="sm">
              Lean right
            </Button>
            <Button variant="solid" size="sm">
              Turn left
            </Button>
            <Button variant="solid" size="sm">
              Turn right
            </Button>
            <Button variant="solid" size="sm">
              Left
            </Button>
            <Button variant="solid" size="sm">
              Right
            </Button>
            <Button variant="solid" size="sm">
              Forward
            </Button>
            <Button variant="solid" size="sm">
              Backward
            </Button>
          </div>
        </Tab>
        <Tab key="position" title="Positiion">
          <div className="grid gap-4">
            <Slider
              {...sliderProps}
              label="Down/Up"
              endContent={
                <span className="inline-flex gap-1">
                  <ArrowLongDownIcon className="w-4" />
                  <ArrowLongUpIcon className="w-4" />
                </span>
              }
            />
            <Slider
              {...sliderProps}
              label="Left/Right"
              endContent={
                <span className="inline-flex gap-1">
                  <ArrowUpRightIcon className="w-4" />
                  <ArrowDownLeftIcon className="w-4" />
                </span>
              }
            />
            <Slider
              {...sliderProps}
              label="Backward/Forward"
              endContent={
                <span className="inline-flex gap-1">
                  <ArrowLongLeftIcon className="w-4" />
                  <ArrowLongRightIcon className="w-4" />
                </span>
              }
            />
            <Button variant="solid" size="sm">
              Apply
            </Button>
          </div>
        </Tab>
        <Tab key="rotation" title="Rotation">
          <div className="grid gap-4">
            <Slider
              {...sliderProps}
              label="Tilt down/up"
              endContent={
                <span className="inline-flex gap-1">
                  <ArrowTurnRightDownIcon className="w-4" />
                  <ArrowTurnRightUpIcon className="w-4" />
                </span>
              }
            />
            <Slider
              {...sliderProps}
              label="Lean left/right"
              endContent={
                <span className="inline-flex gap-1">
                  <ArrowUturnDownIcon className="w-4" />
                  <ArrowUturnUpIcon className="w-4" />
                </span>
              }
            />
            <Slider
              {...sliderProps}
              label="Turn left/right"
              endContent={
                <span className="inline-flex gap-1">
                  <ArrowUturnLeftIcon className="w-4" />
                  <ArrowUturnRightIcon className="w-4" />
                </span>
              }
            />
            <Button variant="solid" size="sm">
              Apply
            </Button>
          </div>
        </Tab>
      </Tabs>
    </Panel>
  );
}

export default function IndexPage() {
  return (
    <DefaultLayout>
      <div className="flex gap-6">
        <Column className="max-w-md shrink-0">
          <HubsPanel />
          <Panel title="Motors">...</Panel>
          <Panel title="Settings">...</Panel>
        </Column>
        <Column className="grow">
          <header className="flex gap-2 justify-end">
            <Dropdown placement="bottom">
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
          <PoseControlPanel />
          <Panel title="Motion control">...</Panel>
        </Column>
      </div>
    </DefaultLayout>
  );
}
