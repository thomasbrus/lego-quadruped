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
import { Button, Tab, Tabs } from "@heroui/react";
import { Panel } from "./dashboard";
import { useStore } from "@/store";
import { Configuration } from "./configurations";
import { PercentageSlider } from "./sliders";

class Posture {
  constructor(
    public name: string,
    public configuration: Configuration
  ) {
    this.name = name;
    this.configuration = configuration;
  }

  static presets = [
    new Posture("Up", Configuration.up()),
    new Posture("Down", Configuration.down()),
    new Posture("Tilt up", Configuration.tiltUp()),
    new Posture("Tilt down", Configuration.tiltDown()),
    new Posture("Lean left", Configuration.leanLeft()),
    new Posture("Lean right", Configuration.leanRight()),
    new Posture("Turn left", Configuration.turnLeft()),
    new Posture("Turn right", Configuration.turnRight()),
    new Posture("Left", Configuration.left()),
    new Posture("Right", Configuration.right()),
    new Posture("Forward", Configuration.forward()),
    new Posture("Backward", Configuration.backward()),
    new Posture("Fall left", Configuration.fallLeft()),
    new Posture("Fall right", Configuration.fallRight()),
    new Posture("Fall forward", Configuration.fallForward()),
    new Posture("Fall backward", Configuration.fallBackward()),
  ];
}

export function PosturePanel() {
  const { setConfiguration } = useStore();
  const zeroConfiguration = Configuration.zero();

  return (
    <Panel
      title="Posture control"
      actions={
        <Button variant="faded" size="sm" onPress={() => setConfiguration(zeroConfiguration)}>
          Reset
        </Button>
      }
    >
      <Tabs fullWidth destroyInactiveTabPanel={false}>
        <Tab key="presets" title="Presets">
          <div className="grid grid-cols-4 gap-3">
            {Posture.presets.map((preset) => (
              <Button key={preset.name} variant="solid" size="sm" onPress={() => setConfiguration(preset.configuration)}>
                {preset.name}
              </Button>
            ))}
          </div>
        </Tab>
        <Tab key="position" title="Position">
          <div className="grid gap-4">
            <PercentageSlider
              label="Down/Up"
              icons={[<ArrowLongDownIcon className="w-4" />, <ArrowLongUpIcon className="w-4" />]}
              value={0}
              onChange={() => {}}
            />
            <PercentageSlider
              label="Left/Right"
              icons={[<ArrowDownLeftIcon className="w-4" />, <ArrowUpRightIcon className="w-4" />]}
              value={0}
              onChange={() => {}}
            />
            <PercentageSlider
              label="Backward/Forward"
              icons={[<ArrowLongLeftIcon className="w-4" />, <ArrowLongRightIcon className="w-4" />]}
              value={0}
              onChange={() => {}}
            />
            <Button variant="solid" size="sm">
              Apply
            </Button>
          </div>
        </Tab>
        <Tab key="rotation" title="Rotation">
          <div className="grid gap-4">
            <PercentageSlider
              label="Tilt down/up"
              icons={[<ArrowTurnRightDownIcon className="w-4" />, <ArrowTurnRightUpIcon className="w-4" />]}
              value={0}
              onChange={() => {}}
            />
            <PercentageSlider
              label="Lean left/right"
              icons={[<ArrowUturnDownIcon className="w-4" />, <ArrowUturnUpIcon className="w-4" />]}
              value={0}
              onChange={() => {}}
            />
            <PercentageSlider
              label="Turn left/right"
              icons={[<ArrowUturnLeftIcon className="w-4" />, <ArrowUturnRightIcon className="w-4" />]}
              value={0}
              onChange={() => {}}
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
