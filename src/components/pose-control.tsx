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
import { Button, ButtonProps, Tab, Tabs } from "@heroui/react";
import { Panel } from "./dashboard";
import { useStore } from "@/store";
import { Pose } from "@/lib/poses/pose";
import { PercentageSlider } from "./sliders";
import { MathUtils, Quaternion, Vector3 } from "three";
import { useDeferredValue, useEffect, useState } from "react";
import {
  maxRotationX,
  maxRotationY,
  maxRotationZ,
  minRotationX,
  minRotationY,
  minRotationZ,
  solveBodyRotation,
} from "@/lib/kinematics/rotation";
import { counteractKinematics } from "@/lib/kinematics/counteract";
import {
  maxTranslationX,
  maxTranslationY,
  maxTranslationZ,
  minTranslationX,
  minTranslationY,
  minTranslationZ,
  solveBodyTranslation,
} from "@/lib/kinematics/translation";

type Preset = {
  name: string;
  pose: Pose;
  color?: ButtonProps["color"];
};

const presets: Preset[] = [
  { name: "Up", pose: Pose.up() },
  { name: "Down", pose: Pose.down() },
  { name: "Center", pose: Pose.center() },
  { name: "Zero", pose: Pose.zero() },
  { name: "Tilt up", pose: Pose.center() },
  { name: "Tilt down", pose: Pose.center() },
  { name: "Lean left", pose: Pose.center() },
  { name: "Lean right", pose: Pose.center() },
  { name: "Left", pose: Pose.left() },
  { name: "Right", pose: Pose.right() },
  { name: "Forward", pose: Pose.forward(), color: "warning" },
  { name: "Backward", pose: Pose.backward(), color: "warning" },
  { name: "Fall left", pose: Pose.fallLeft() },
  { name: "Fall right", pose: Pose.fallRight() },
  { name: "Fall forward", pose: Pose.fallForward() },
  { name: "Fall backward", pose: Pose.fallBackward() },
  { name: "Look left", pose: Pose.center() },
  { name: "Look right", pose: Pose.center() },
  { name: "Turn left", pose: Pose.turnLeft(), color: "warning" },
  { name: "Turn right", pose: Pose.turnRight(), color: "warning" },
];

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
  const { pose, setPose } = useStore();
  const bodyRotation = solveBodyRotation(pose);

  const applyRotation = ({ rotateX, rotateY, rotateZ }: { rotateX?: number; rotateY?: number; rotateZ?: number }) => {
    bodyRotation.x = rotateX || bodyRotation.x;
    bodyRotation.y = rotateY || bodyRotation.y;
    bodyRotation.z = rotateZ || bodyRotation.z;
    const bodyQuaternion = new Quaternion().setFromEuler(bodyRotation);

    counteractKinematics(bodyQuaternion, new Vector3()).map(setPose);
  };

  const [leanLeftRight, handleLeanLeftRightChange, handleLeanLeftRightChangeEnd] = usePoseControl(
    bodyRotation.x,
    minRotationX,
    maxRotationX,
    (mappedValue: number) => applyRotation({ rotateX: mappedValue })
  );

  const [turnLeftRight, handleTurnLeftRightChange, handleTurnLeftRightChangeEnd] = usePoseControl(
    bodyRotation.y,
    minRotationY,
    maxRotationY,
    (mappedValue: number) => applyRotation({ rotateY: mappedValue })
  );

  const [tiltDownUp, handleTiltDownUpChange, handleTiltDownUpChangeEnd] = usePoseControl(
    bodyRotation.z,
    minRotationZ,
    maxRotationZ,
    (mappedValue: number) => applyRotation({ rotateZ: mappedValue })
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
  const { pose, setPose } = useStore();
  const bodyTranslation = solveBodyTranslation(pose);

  const applyTranslation = ({ translateX, translateY, translateZ }: { translateX?: number; translateY?: number; translateZ?: number }) => {
    bodyTranslation.x = translateX || bodyTranslation.x;
    bodyTranslation.y = translateY || bodyTranslation.y;
    bodyTranslation.z = translateZ || bodyTranslation.z;

    counteractKinematics(new Quaternion(), bodyTranslation).map(setPose);
  };

  const [backwardForward, handleBackwardForwardChange, handleBackwardForwardChangeEnd] = usePoseControl(
    bodyTranslation.x,
    minTranslationX,
    maxTranslationX,
    (mappedValue: number) => applyTranslation({ translateX: mappedValue })
  );

  const [downUp, handleDownUpChange, handleDownUpChangeEnd] = usePoseControl(
    bodyTranslation.y,
    minTranslationY,
    maxTranslationY,
    (mappedValue: number) => applyTranslation({ translateY: mappedValue })
  );

  const [leftRight, handleLeftRightChange, handleLeftRightChangeEnd] = usePoseControl(
    bodyTranslation.z,
    minTranslationZ,
    maxTranslationZ,
    (mappedValue: number) => applyTranslation({ translateZ: mappedValue })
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

export function PoseControlPanel() {
  const { transitionToPose } = useStore();

  return (
    <Panel
      title="Pose control"
      actions={
        <Button variant="faded" size="sm" onPress={() => transitionToPose(Pose.center())}>
          Reset
        </Button>
      }
    >
      <Tabs fullWidth>
        <Tab key="presets" title="Presets">
          <div className="grid grid-cols-4 gap-3">
            {presets.map((preset) => (
              <Button key={preset.name} variant="faded" color={preset.color} size="sm" onPress={() => transitionToPose(preset.pose)}>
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
