import DefaultLayout from "@/layouts/default";
import { Grid, OrbitControls, Stage } from "@react-three/drei";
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
  DropdownSection,
  DropdownTrigger,
  NumberInput,
  Slider,
  Tab,
  Table,
  TableBody,
  TableCell,
  TableColumn,
  TableHeader,
  TableRow,
  Tabs,
} from "@heroui/react";
import { Canvas } from "@react-three/fiber";
import clsx from "clsx";
import { Skeleton } from "@/components/skeleton";
import { Suspense } from "react";
import { CuboidCollider, Physics, RigidBody } from "@react-three/rapier";
import { degToRad } from "three/src/math/MathUtils.js";
function Column({ children, className }: { className?: string; children: React.ReactNode }) {
  return <aside className={clsx("grow flex flex-col px-px bg-neutral-900", className)}>{children}</aside>;
}

function Panel({ title, children, actions }: { title: string; children: React.ReactNode; actions?: React.ReactNode }) {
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

type Message = { direction: "incoming" | "outgoing"; content: string; timestamp: Date };

function MessagesTable({ messages }: { messages: Message[] }) {
  return (
    <Table hideHeader removeWrapper aria-label="Messages">
      <TableHeader>
        <TableColumn>Direction</TableColumn>
        <TableColumn>Timestamp</TableColumn>
        <TableColumn>Content</TableColumn>
      </TableHeader>
      <TableBody items={messages}>
        {({ direction, content }) => (
          <TableRow key={content}>
            <TableCell>
              {
                {
                  incoming: (
                    <Chip size="sm" color="primary" variant="flat">
                      Incoming
                    </Chip>
                  ),
                  outgoing: (
                    <Chip size="sm" color="secondary" variant="flat">
                      Outgoing
                    </Chip>
                  ),
                }[direction]
              }
            </TableCell>
            <TableCell>{new Date().toLocaleTimeString()}</TableCell>
            <TableCell className="w-full">{content}</TableCell>
          </TableRow>
        )}
      </TableBody>
    </Table>
  );
}

function MessagesPanel() {
  const messages: Message[] = [
    { direction: "incoming", content: "Hello, World!", timestamp: new Date() },
    { direction: "outgoing", content: "Hi, there!", timestamp: new Date() },
    { direction: "incoming", content: "How are you?", timestamp: new Date() },
    { direction: "outgoing", content: "I'm good, thanks!", timestamp: new Date() },
  ];

  return (
    <Panel title="Messages">
      <Tabs fullWidth>
        <Tab key="all" title="All">
          <MessagesTable messages={messages} />
        </Tab>
        <Tab key="incoming" title="Incoming">
          <MessagesTable messages={messages.filter(({ direction }) => direction === "incoming")} />
        </Tab>
        <Tab key="outgoing" title="Outgoing">
          <MessagesTable messages={messages.filter(({ direction }) => direction === "outgoing")} />
        </Tab>
      </Tabs>
    </Panel>
  );
}

const Floor = () => {
  return (
    <>
      <Grid cellColor="white" cellSize={1} sectionSize={5} sectionColor="black" infiniteGrid fadeStrength={2} fadeDistance={120} />
      <CuboidCollider position={[0, 0, 0]} args={[100, 0, 100]} />
    </>
  );
};

function CanvasPanel({ className }: { className?: string }) {
  return (
    <main className={className}>
      <Canvas camera={{ position: [40, 35, 30] }}>
        <Suspense>
          <Stage adjustCamera={false} center={{ disable: true }}>
            <Physics>
              <RigidBody position={[0, 20, 0]} rotation={[degToRad(2), 0, degToRad(3)]}>
                <Skeleton />
              </RigidBody>
              <Floor />
            </Physics>
          </Stage>
          <OrbitControls minDistance={17} maxDistance={75} dampingFactor={0.25} target={[0, 17 / 2, 0]} />
        </Suspense>
      </Canvas>
    </main>
  );
}

function ViewportDropdown({ className }: { className?: string }) {
  const viewports = [
    { name: "Reset", shortcut: "0" },
    { name: "Front", shortcut: "1" },
    { name: "Back", shortcut: "2" },
    { name: "Left", shortcut: "3" },
    { name: "Right", shortcut: "4" },
    { name: "Top", shortcut: "5" },
    { name: "Bottom", shortcut: "6" },
  ];

  return (
    <Dropdown placement="bottom">
      <DropdownTrigger>
        <Button variant="bordered" isIconOnly className={className}>
          <CubeIcon className="w-6" />
        </Button>
      </DropdownTrigger>
      <DropdownMenu>
        <DropdownSection showDivider title="Viewport">
          {viewports.map((viewport) => (
            <DropdownItem key={viewport.name.toLowerCase()} shortcut={viewport.shortcut}>
              {viewport.name}
            </DropdownItem>
          ))}
        </DropdownSection>
      </DropdownMenu>
    </Dropdown>
  );
}

function PoseSlider({ label, icons }: { label: string; icons: React.ReactNode[] }) {
  return (
    <Slider
      color="foreground"
      showSteps
      step={10}
      defaultValue={0}
      minValue={-100}
      maxValue={100}
      getValue={(value) => `${value}%`}
      label={label}
      endContent={<span className="inline-flex gap-1">{icons}</span>}
    />
  );
}

function PoseControlPanel() {
  return (
    <Panel
      title="Pose control"
      actions={
        <Button variant="faded" size="sm">
          Reset
        </Button>
      }
    >
      <Tabs fullWidth>
        <Tab key="presets" title="Presets">
          <div className="grid grid-cols-4 gap-3">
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
            <PoseSlider label="Down/Up" icons={[<ArrowLongDownIcon className="w-4" />, <ArrowLongUpIcon className="w-4" />]} />
            <PoseSlider label="Left/Right" icons={[<ArrowDownLeftIcon className="w-4" />, <ArrowUpRightIcon className="w-4" />]} />
            <PoseSlider label="Backward/Forward" icons={[<ArrowLongLeftIcon className="w-4" />, <ArrowLongRightIcon className="w-4" />]} />
            <Button variant="solid" size="sm">
              Apply
            </Button>
          </div>
        </Tab>
        <Tab key="rotation" title="Rotation">
          <div className="grid gap-4">
            <PoseSlider
              label="Tilt down/up"
              icons={[<ArrowTurnRightDownIcon className="w-4" />, <ArrowTurnRightUpIcon className="w-4" />]}
            />
            <PoseSlider label="Lean left/right" icons={[<ArrowUturnDownIcon className="w-4" />, <ArrowUturnUpIcon className="w-4" />]} />
            <PoseSlider label="Turn left/right" icons={[<ArrowUturnLeftIcon className="w-4" />, <ArrowUturnRightIcon className="w-4" />]} />
            <Button variant="solid" size="sm">
              Apply
            </Button>
          </div>
        </Tab>
      </Tabs>
    </Panel>
  );
}

function MotorsTable() {
  const motors = [{ port: "A" }, { port: "B" }, { port: "C" }, { port: "D" }];

  return (
    <Table hideHeader removeWrapper aria-label="Motors">
      <TableHeader>
        <TableColumn>Name</TableColumn>
        <TableColumn>Actions</TableColumn>
      </TableHeader>
      <TableBody items={motors}>
        {({ port }) => (
          <TableRow key={port.toLocaleLowerCase()}>
            <TableCell>Port {port}</TableCell>
            <TableCell>
              <div className="flex gap-2">
                <NumberInput
                  className="justify-end"
                  aria-label="Target angle"
                  placeholder="Target angle"
                  variant="flat"
                  size="sm"
                  minValue={-180}
                  maxValue={180}
                  labelPlacement="outside-left"
                />
                <Button variant="faded" size="sm">
                  Apply
                </Button>
              </div>
            </TableCell>
          </TableRow>
        )}
      </TableBody>
    </Table>
  );
}

function InputAngles() {
  return (
    <Panel
      title="Input angles"
      actions={
        <Button variant="faded" size="sm">
          Reset
        </Button>
      }
    >
      <Tabs fullWidth>
        <Tab key="center" title="Center">
          <MotorsTable />
        </Tab>
        <Tab key="front" title="Front">
          <MotorsTable />
        </Tab>
        <Tab key="back" title="Back">
          <MotorsTable />
        </Tab>
      </Tabs>
    </Panel>
  );
}

export default function IndexPage() {
  return (
    <DefaultLayout>
      <div className="flex h-full divide-x divide-neutral-700">
        <Column className="max-w-md shrink-0 max-md:hidden">
          <HubsPanel />
          <Divider />
          <MessagesPanel />
        </Column>
        <Column className="grow shrink relative">
          <ViewportDropdown className="absolute top-3 right-3" />
          <CanvasPanel className="absolute inset-0" />
        </Column>
        <Column className="max-w-md shrink-0">
          <PoseControlPanel />
          <Divider />
          <InputAngles />
        </Column>
      </div>
    </DefaultLayout>
  );
}
