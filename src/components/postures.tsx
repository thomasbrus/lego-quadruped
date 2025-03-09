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
import { MathUtils, Quaternion, Vector3 } from "three";
import { inverseKinematics, maxTranslationY, minTranslationY, planeForwardKinematics, translationY } from "./kinematics";
import { useDeferredValue, useEffect, useState } from "react";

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

function usePostureControl(defaultValue: number, minValue: number, maxValue: number, applyFn: (mappedValue: number) => void) {
  const value = MathUtils.mapLinear(defaultValue, minValue, maxValue, 100, -100);
  const [pendingValue, setPendingValue] = useState<number | undefined>(undefined);
  const deferredValue = useDeferredValue(pendingValue);

  useEffect(() => {
    if (pendingValue !== undefined) applyFn(MathUtils.mapLinear(pendingValue, 100, -100, minValue, maxValue));
  }, [deferredValue]);

  const handleValueChange = (value: number) => setPendingValue(value);
  const handleValueChangeEnd = () => setPendingValue(undefined);

  return [pendingValue || value, handleValueChange, handleValueChangeEnd] as const;
}

export function PosturePanel() {
  const { configuration, setConfiguration } = useStore();
  const zeroConfiguration = Configuration.zero();

  const applyTranslationY = (mappedValue: number) => {
    const zeroTranslateY = translationY(zeroConfiguration);
    const translateY = mappedValue - zeroTranslateY;
    const translation = new Vector3(0, translateY, 0);

    const endEffectors = [
      planeForwardKinematics(0, new Quaternion(), translation, new Vector3(1, 1, 1)),
      planeForwardKinematics(1, new Quaternion(), translation, new Vector3(1, 1, 1)),
      planeForwardKinematics(2, new Quaternion(), translation, new Vector3(1, 1, 1)),
      planeForwardKinematics(3, new Quaternion(), translation, new Vector3(1, 1, 1)),
    ];

    setConfiguration(inverseKinematics(endEffectors));
  };

  const [downUp, handleDownUpChange, handleDownUpChangeEnd] = usePostureControl(
    translationY(configuration),
    minTranslationY(),
    maxTranslationY(),
    applyTranslationY
  );

  function sliderEndContent(Icon1: React.ComponentType<{ className?: string }>, Icon2: React.ComponentType<{ className?: string }>) {
    return (
      <div className="inline-flex gap-1">
        <Icon1 className="w-4" />
        <Icon2 className="w-4" />
      </div>
    );
  }

  return (
    <Panel
      title="Posture control"
      actions={
        <Button variant="faded" size="sm" onPress={() => setConfiguration(zeroConfiguration)}>
          Reset
        </Button>
      }
    >
      <Tabs fullWidth>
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
              value={downUp}
              onChange={handleDownUpChange}
              onChangeEnd={handleDownUpChangeEnd}
              endContent={sliderEndContent(ArrowLongDownIcon, ArrowLongUpIcon)}
            />
            <PercentageSlider
              label="Left/Right"
              endContent={sliderEndContent(ArrowDownLeftIcon, ArrowUpRightIcon)}
              value={0}
              onChange={() => {}}
            />
            <PercentageSlider
              label="Backward/Forward"
              endContent={sliderEndContent(ArrowLongLeftIcon, ArrowLongRightIcon)}
              value={0}
              onChange={() => {}}
            />
          </div>
        </Tab>
        <Tab key="rotation" title="Rotation">
          <div className="grid gap-4">
            <PercentageSlider
              label="Tilt down/up"
              endContent={sliderEndContent(ArrowTurnRightDownIcon, ArrowTurnRightUpIcon)}
              value={0}
              onChange={() => {}}
            />
            <PercentageSlider
              label="Lean left/right"
              endContent={sliderEndContent(ArrowUturnDownIcon, ArrowUturnUpIcon)}
              value={0}
              onChange={() => {}}
            />
            <PercentageSlider
              label="Turn left/right"
              endContent={sliderEndContent(ArrowUturnLeftIcon, ArrowUturnRightIcon)}
              value={0}
              onChange={() => {}}
            />
          </div>
        </Tab>
      </Tabs>
    </Panel>
  );
}
