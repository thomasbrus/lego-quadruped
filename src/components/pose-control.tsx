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
import { Pose } from "./poses";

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
  const { applyPose } = useStore();

  const zeroPose = Pose.zero();

  const presets = [
    { name: "Up", pose: Pose.up() },
    { name: "Down", pose: Pose.down() },
    { name: "Tilt up", pose: Pose.tiltUp() },
    { name: "Tilt down", pose: Pose.tiltDown() },
    { name: "Lean left", pose: zeroPose },
    { name: "Lean right", pose: zeroPose },
    { name: "Turn left", pose: zeroPose },
    { name: "Turn right", pose: zeroPose },
    { name: "Left", pose: Pose.left() },
    { name: "Right", pose: Pose.right() },
    { name: "Forward", pose: Pose.forward() },
    { name: "Backward", pose: Pose.backward() },
  ];

  return (
    <Panel
      title="Pose control"
      actions={
        <Button variant="faded" size="sm" onPress={() => applyPose(zeroPose)}>
          Reset
        </Button>
      }
    >
      <Tabs fullWidth>
        <Tab key="presets" title="Presets">
          <div className="grid grid-cols-4 gap-3">
            {presets.map((preset) => (
              <Button key={preset.name} variant="solid" size="sm" onPress={() => applyPose(preset.pose)}>
                {preset.name}
              </Button>
            ))}
          </div>
        </Tab>
        <Tab key="position" title="Position">
          <div className="grid gap-4">
            <PoseSlider
              key="down-up"
              label="Down/Up"
              icons={[<ArrowLongDownIcon className="w-4" />, <ArrowLongUpIcon className="w-4" />]}
            />
            <PoseSlider
              key="left-right"
              label="Left/Right"
              icons={[<ArrowDownLeftIcon className="w-4" />, <ArrowUpRightIcon className="w-4" />]}
            />
            <PoseSlider
              key="backward-forward"
              label="Backward/Forward"
              icons={[<ArrowLongLeftIcon className="w-4" />, <ArrowLongRightIcon className="w-4" />]}
            />
            <Button variant="solid" size="sm">
              Apply
            </Button>
          </div>
        </Tab>
        <Tab key="rotation" title="Rotation">
          <div className="grid gap-4">
            <PoseSlider
              key="tilt-down-up"
              label="Tilt down/up"
              icons={[<ArrowTurnRightDownIcon className="w-4" />, <ArrowTurnRightUpIcon className="w-4" />]}
            />
            <PoseSlider
              key="lean-left-right"
              label="Lean left/right"
              icons={[<ArrowUturnDownIcon className="w-4" />, <ArrowUturnUpIcon className="w-4" />]}
            />
            <PoseSlider
              key="turn-left-right"
              label="Turn left/right"
              icons={[<ArrowUturnLeftIcon className="w-4" />, <ArrowUturnRightIcon className="w-4" />]}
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
