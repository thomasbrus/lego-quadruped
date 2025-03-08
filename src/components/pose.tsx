import {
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
import { Button, Slider, Tab, Tabs } from "@heroui/react";
import { Panel } from "./dashboard";
import { useStore } from "@/store";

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

export function PosePanel() {
  const { setShoulderAngles, setFrontHipAngles, setBackHipAngles, resetAngles } = useStore();

  const poses = [
    {
      name: "Up",
      handlePress: () => {
        setShoulderAngles([0, 0, 0, 0]);
        setFrontHipAngles([100, 100, 100, 100]);
        setBackHipAngles([100, 100, 100, 100]);
      },
    },
    {
      name: "Down",
      handlePress: () => {
        setShoulderAngles([0, 0, 0, 0]);
        setFrontHipAngles([-100, -100, -100, -100]);
        setBackHipAngles([-100, -100, -100, -100]);
      },
    },
    {
      name: "Tilt up",
      handlePress: () => {
        setShoulderAngles([100, 100, 100, 100]);
        setFrontHipAngles([100, 100, 100, 100]);
        setBackHipAngles([-100, -100, -100, -100]);
      },
    },
    {
      name: "Tilt down",
      handlePress: () => {
        setShoulderAngles([-100, -100, -100, -100]);
        setFrontHipAngles([-100, -100, -100, -100]);
        setBackHipAngles([100, 100, 100, 100]);
      },
    },
    {
      name: "Lean left",
      handlePress: () => {},
    },
    { name: "Lean right", handlePress: () => {} },
    { name: "Turn left", handlePress: () => {} },
    { name: "Turn right", handlePress: () => {} },
    {
      name: "Left",
      handlePress: () => {
        setShoulderAngles([0, 0, 0, 0]);
        setFrontHipAngles([100, -100, 100, -100]);
        setBackHipAngles([100, -100, 100, -100]);
      },
    },
    {
      name: "Right",
      handlePress: () => {
        setShoulderAngles([0, 0, 0, 0]);
        setFrontHipAngles([-100, 100, -100, 100]);
        setBackHipAngles([-100, 100, -100, 100]);
      },
    },
    {
      name: "Forward",
      handlePress: () => {
        setShoulderAngles([100, 100, 100, 100]);
        setFrontHipAngles([100, 100, 100, 100]);
        setBackHipAngles([100, 100, 100, 100]);
      },
    },
    {
      name: "Backward",
      handlePress: () => {
        setShoulderAngles([-100, -100, -100, -100]);
        setFrontHipAngles([100, 100, 100, 100]);
        setBackHipAngles([100, 100, 100, 100]);
      },
    },
  ];

  return (
    <Panel
      title="Pose control"
      actions={
        <Button variant="faded" size="sm" onPress={resetAngles}>
          Reset
        </Button>
      }
    >
      <Tabs fullWidth>
        <Tab key="presets" title="Presets">
          <div className="grid grid-cols-4 gap-3">
            {poses.map((pose) => (
              <Button key={pose.name} variant="solid" size="sm" onPress={pose.handlePress}>
                {pose.name}
              </Button>
            ))}
          </div>
        </Tab>
        <Tab key="position" title="Position">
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
