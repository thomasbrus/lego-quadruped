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
import {
  inverseKinematics,
  maxTranslationX,
  maxTranslationY,
  minTranslationX,
  minTranslationY,
  minTranslationZ,
  maxTranslationZ,
  planeForwardKinematics,
  translationX,
  translationY,
  translationZ,
} from "./kinematics";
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

  const zeroTranslateX = translationX(zeroConfiguration);
  const zeroTranslateY = translationY(zeroConfiguration);
  const zeroTranslateZ = translationZ(zeroConfiguration);

  const applyTranslationX = (mappedValue: number) => {
    const translateX = mappedValue - zeroTranslateX;
    const translation = new Vector3(translateX, translationY(configuration) - zeroTranslateY, translationZ(configuration) - zeroTranslateZ);

    const endEffectors = [
      planeForwardKinematics(0, new Quaternion(), translation, new Vector3(1, 1, 1)),
      planeForwardKinematics(1, new Quaternion(), translation, new Vector3(1, 1, 1)),
      planeForwardKinematics(2, new Quaternion(), translation, new Vector3(1, 1, 1)),
      planeForwardKinematics(3, new Quaternion(), translation, new Vector3(1, 1, 1)),
    ];

    try {
      setConfiguration(inverseKinematics(endEffectors));
    } catch (error) {}
  };

  const applyTranslationY = (mappedValue: number) => {
    const translateY = mappedValue - zeroTranslateY;
    const translation = new Vector3(translationX(configuration) - zeroTranslateX, translateY, translationZ(configuration) - zeroTranslateZ);

    const endEffectors = [
      planeForwardKinematics(0, new Quaternion(), translation, new Vector3(1, 1, 1)),
      planeForwardKinematics(1, new Quaternion(), translation, new Vector3(1, 1, 1)),
      planeForwardKinematics(2, new Quaternion(), translation, new Vector3(1, 1, 1)),
      planeForwardKinematics(3, new Quaternion(), translation, new Vector3(1, 1, 1)),
    ];

    try {
      setConfiguration(inverseKinematics(endEffectors));
    } catch (error) {}
  };

  const applyTranslationZ = (mappedValue: number) => {
    const translateZ = mappedValue - zeroTranslateZ;
    const translation = new Vector3(translationX(configuration) - zeroTranslateX, translationY(configuration) - zeroTranslateY, translateZ);
    const endEffectors = [
      planeForwardKinematics(0, new Quaternion(), translation, new Vector3(1, 1, 1)),
      planeForwardKinematics(1, new Quaternion(), translation, new Vector3(1, 1, 1)),
      planeForwardKinematics(2, new Quaternion(), translation, new Vector3(1, 1, 1)),
      planeForwardKinematics(3, new Quaternion(), translation, new Vector3(1, 1, 1)),
    ];
    try {
      setConfiguration(inverseKinematics(endEffectors));
    } catch (error) {}
  };

  const [downUp, handleDownUpChange, handleDownUpChangeEnd] = usePostureControl(
    translationY(configuration),
    minTranslationY(),
    maxTranslationY(),
    applyTranslationY
  );

  const [leftRight, handleLeftRightChange, handleLeftRightChangeEnd] = usePostureControl(
    translationZ(configuration),
    minTranslationZ(),
    maxTranslationZ(),
    applyTranslationZ
  );

  const [backwardForward, handleBackwardForwardChange, handleBackwardForwardChangeEnd] = usePostureControl(
    translationX(configuration),
    minTranslationX(),
    maxTranslationX(),
    applyTranslationX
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
              value={leftRight}
              onChange={handleLeftRightChange}
              onChangeEnd={handleLeftRightChangeEnd}
              endContent={sliderEndContent(ArrowDownLeftIcon, ArrowUpRightIcon)}
            />
            <PercentageSlider
              label="Backward/Forward"
              value={backwardForward}
              onChange={handleBackwardForwardChange}
              onChangeEnd={handleBackwardForwardChangeEnd}
              endContent={sliderEndContent(ArrowLongLeftIcon, ArrowLongRightIcon)}
            />
          </div>
        </Tab>
        <Tab key="rotation" title="Rotation">
          <div className="grid gap-4">
            <PercentageSlider
              label="Tilt down/up"
              value={0}
              onChange={() => {}}
              endContent={sliderEndContent(ArrowTurnRightDownIcon, ArrowTurnRightUpIcon)}
            />
            <PercentageSlider
              label="Lean left/right"
              value={0}
              onChange={() => {}}
              endContent={sliderEndContent(ArrowUturnDownIcon, ArrowUturnUpIcon)}
            />
            <PercentageSlider
              label="Turn left/right"
              value={0}
              onChange={() => {}}
              endContent={sliderEndContent(ArrowUturnLeftIcon, ArrowUturnRightIcon)}
            />
          </div>
        </Tab>
      </Tabs>
    </Panel>
  );
}
