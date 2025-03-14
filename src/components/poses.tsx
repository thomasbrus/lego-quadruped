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
import { Euler, MathUtils, Quaternion, Vector3 } from "three";
import { useDeferredValue, useEffect, useState } from "react";
import {
  bodyInverseKinematics,
  bodyPositionX,
  bodyPositionY,
  bodyPositionZ,
  bodyRotationX,
  bodyRotationY,
  bodyRotationZ,
  bodyTranslationX,
  bodyTranslationY,
  bodyTranslationZ,
  maxBodyPositionX,
  maxBodyPositionY,
  maxBodyPositionZ,
  maxBodyRotationX,
  maxBodyRotationY,
  maxBodyRotationZ,
  minBodyPositionX,
  minBodyPositionY,
  minBodyPositionZ,
  minBodyRotationX,
  minBodyRotationY,
  minBodyRotationZ,
} from "./kinematics";

class Pose {
  constructor(
    public name: string,
    public configuration: Configuration
  ) {
    this.name = name;
    this.configuration = configuration;
  }

  static presets = [
    new Pose("Up", Configuration.up()),
    new Pose("Down", Configuration.down()),
    new Pose("Tilt up", Configuration.tiltUp()),
    new Pose("Tilt down", Configuration.tiltDown()),
    new Pose("Lean left", Configuration.leanLeft()),
    new Pose("Lean right", Configuration.leanRight()),
    new Pose("Turn left", Configuration.turnLeft()),
    new Pose("Turn right", Configuration.turnRight()),
    new Pose("Left", Configuration.left()),
    new Pose("Right", Configuration.right()),
    new Pose("Forward", Configuration.forward()),
    new Pose("Backward", Configuration.backward()),
    new Pose("Fall left", Configuration.fallLeft()),
    new Pose("Fall right", Configuration.fallRight()),
    new Pose("Fall forward", Configuration.fallForward()),
    new Pose("Fall backward", Configuration.fallBackward()),
  ];
}

function usePoseControl(defaultValue: number, minValue: number, maxValue: number, applyFn: (mappedValue: number) => void) {
  const value = MathUtils.mapLinear(defaultValue, minValue, maxValue, -100, 100);
  const [pendingValue, setPendingValue] = useState<number | undefined>(undefined);
  const deferredValue = useDeferredValue(pendingValue);

  useEffect(() => {
    if (pendingValue !== undefined) applyFn(MathUtils.mapLinear(pendingValue, -100, 100, minValue, maxValue));
  }, [deferredValue]);

  const handleValueChange = (value: number) => setPendingValue(value);
  const handleValueChangeEnd = () => setPendingValue(undefined);

  return [pendingValue || value, handleValueChange, handleValueChangeEnd] as const;
}

function sliderEndContent(Icon1: React.ComponentType<{ className?: string }>, Icon2: React.ComponentType<{ className?: string }>) {
  return (
    <div className="inline-flex gap-1">
      <Icon1 className="w-4" />
      <Icon2 className="w-4" />
    </div>
  );
}

function RotationTabContent() {
  const { configuration, setConfiguration } = useStore();

  const applyRotation = ({ rotateX, rotateY, rotateZ }: { rotateX?: number; rotateY?: number; rotateZ?: number }) => {
    const euler = new Euler(
      rotateX || bodyRotationX(configuration),
      rotateY || bodyRotationY(configuration),
      rotateZ || bodyRotationZ(configuration)
    );
    const quaternion = new Quaternion().setFromEuler(euler);

    bodyInverseKinematics(quaternion, new Vector3()).map(setConfiguration);
  };

  const [tiltDownUp, handleTiltDownUpChange, handleTiltDownUpChangeEnd] = usePoseControl(
    bodyRotationZ(configuration),
    minBodyRotationZ,
    maxBodyRotationZ,
    (mappedValue: number) => applyRotation({ rotateZ: mappedValue })
  );

  const [leanLeftRight, handleLeanLeftRightChange, handleLeanLeftRightChangeEnd] = usePoseControl(
    bodyRotationX(configuration),
    minBodyRotationX,
    maxBodyRotationX,
    (mappedValue: number) => applyRotation({ rotateX: mappedValue })
  );

  const [turnLeftRight, handleTurnLeftRightChange, handleTurnLeftRightChangeEnd] = usePoseControl(
    bodyRotationY(configuration),
    minBodyRotationY,
    maxBodyRotationY,
    (mappedValue: number) => applyRotation({ rotateY: mappedValue })
  );

  return (
    <div className="grid gap-4">
      <PercentageSlider
        label="Tilt down/up"
        value={tiltDownUp}
        onChange={handleTiltDownUpChange}
        onChangeEnd={handleTiltDownUpChangeEnd}
        endContent={sliderEndContent(ArrowTurnRightDownIcon, ArrowTurnRightUpIcon)}
      />
      <PercentageSlider
        label="Lean left/right"
        value={leanLeftRight}
        onChange={handleLeanLeftRightChange}
        onChangeEnd={handleLeanLeftRightChangeEnd}
        endContent={sliderEndContent(ArrowUturnDownIcon, ArrowUturnUpIcon)}
      />
      <PercentageSlider
        label="Turn left/right"
        value={turnLeftRight}
        onChange={handleTurnLeftRightChange}
        onChangeEnd={handleTurnLeftRightChangeEnd}
        endContent={sliderEndContent(ArrowUturnLeftIcon, ArrowUturnRightIcon)}
      />
    </div>
  );
}

function TranslationTabContent() {
  const { configuration, setConfiguration } = useStore();

  const applyTranslation = ({ translateX, translateY, translateZ }: { translateX?: number; translateY?: number; translateZ?: number }) => {
    const translation = new Vector3(
      translateX || bodyTranslationX(configuration),
      translateY || bodyTranslationY(configuration),
      translateZ || bodyTranslationZ(configuration)
    );

    bodyInverseKinematics(new Quaternion(), translation).map(setConfiguration);
  };

  const [downUp, handleDownUpChange, handleDownUpChangeEnd] = usePoseControl(
    bodyPositionY(configuration),
    minBodyPositionY,
    maxBodyPositionY,
    (mappedValue: number) => applyTranslation({ translateY: mappedValue })
  );

  const [leftRight, handleLeftRightChange, handleLeftRightChangeEnd] = usePoseControl(
    bodyPositionZ(configuration),
    minBodyPositionZ,
    maxBodyPositionZ,
    (mappedValue: number) => applyTranslation({ translateZ: mappedValue })
  );

  const [backwardForward, handleBackwardForwardChange, handleBackwardForwardChangeEnd] = usePoseControl(
    bodyPositionX(configuration),
    minBodyPositionX,
    maxBodyPositionX,
    (mappedValue: number) => applyTranslation({ translateX: mappedValue })
  );

  return (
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
  );
}

export function PosesPanel() {
  const { setConfiguration } = useStore();

  return (
    <Panel
      title="Poses"
      actions={
        <Button variant="faded" size="sm" onPress={() => setConfiguration(Configuration.zero())}>
          Reset
        </Button>
      }
    >
      <Tabs fullWidth>
        <Tab key="presets" title="Presets">
          <div className="grid grid-cols-4 gap-3">
            {Pose.presets.map((preset) => (
              <Button key={preset.name} variant="solid" size="sm" onPress={() => setConfiguration(preset.configuration)}>
                {preset.name}
              </Button>
            ))}
          </div>
        </Tab>

        <Tab key="rotation" title="Rotation">
          <RotationTabContent />
        </Tab>

        <Tab key="translation" title="Translation">
          <TranslationTabContent />
        </Tab>
      </Tabs>
    </Panel>
  );
}
