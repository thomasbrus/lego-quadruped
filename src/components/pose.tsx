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
