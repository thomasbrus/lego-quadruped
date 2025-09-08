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
import { Panel } from "./panel";
import { useStore } from "@/store2";
import { Pose } from "@/lib/poses/pose2";
import { ControlSlider } from "./controls";
import { Euler, Quaternion } from "three";
import { groundKinematics, solveBodyRotation, solveBodyTranslation } from "@/lib/kinematics/ground2";
import { mapLinear } from "three/src/math/MathUtils.js";
import {
  maxRotationX,
  maxRotationY,
  maxRotationZ,
  maxTranslationX,
  maxTranslationY,
  maxTranslationZ,
  minRotationX,
  minRotationY,
  minRotationZ,
  minTranslationX,
  minTranslationY,
  minTranslationZ,
} from "@/lib/kinematics/workspace2";
import {
  backwardPose,
  centerPose,
  downPose,
  fallBackwardPose,
  fallForwardPose,
  fallLeftPose,
  fallRightPose,
  forwardPose,
  leanLeftPose,
  leanRightPose,
  leftPose,
  lookLeftPose,
  lookRightPose,
  rightPose,
  tiltDownPose,
  tiltUpPose,
  turnLeftPose,
  turnRightPose,
  upPose,
  zeroPose,
} from "@/lib/poses/presets";

type Preset = {
  name: string;
  pose: () => Pose;
  color?: ButtonProps["color"];
};

const presets: Preset[] = [
  { name: "Up", pose: upPose },
  { name: "Down", pose: downPose },
  { name: "Center", pose: centerPose },
  { name: "Zero", pose: zeroPose },
  { name: "Tilt up", pose: tiltUpPose },
  { name: "Tilt down", pose: tiltDownPose },
  { name: "Lean left", pose: leanLeftPose },
  { name: "Lean right", pose: leanRightPose },
  { name: "Left", pose: leftPose },
  { name: "Right", pose: rightPose },
  { name: "Forward", pose: forwardPose, color: "warning" },
  { name: "Backward", pose: backwardPose, color: "warning" },
  { name: "Fall left", pose: fallLeftPose, color: "warning" },
  { name: "Fall right", pose: fallRightPose, color: "warning" },
  { name: "Fall forward", pose: fallForwardPose, color: "warning" },
  { name: "Fall backward", pose: fallBackwardPose, color: "warning" },
  { name: "Look left", pose: lookLeftPose },
  { name: "Look right", pose: lookRightPose },
  { name: "Turn left", pose: turnLeftPose, color: "danger" },
  { name: "Turn right", pose: turnRightPose, color: "danger" },
];

function sliderEndContent(Icon1: React.ComponentType<{ className?: string }>, Icon2: React.ComponentType<{ className?: string }>) {
  return (
    <div className="inline-flex gap-1">
      <Icon1 className="w-4" />
      <Icon2 className="w-4" />
    </div>
  );
}

function RotationTabContent() {
  const { targetPose, setTargetPose } = useStore();
  const bodyRotation = solveBodyRotation(targetPose);

  const applyRotation = ({ rotateX, rotateY, rotateZ }: { rotateX?: number; rotateY?: number; rotateZ?: number }) => {
    const euler = new Euler(rotateX || bodyRotation.x, rotateY || bodyRotation.y, rotateZ || bodyRotation.z);
    const quaternion = new Quaternion().setFromEuler(euler);

    groundKinematics(quaternion, solveBodyTranslation(targetPose)).map(setTargetPose);
  };

  const leanLeftRight = mapLinear(bodyRotation.x, minRotationX, maxRotationX, -100, 100);
  const turnLeftRight = mapLinear(bodyRotation.y, minRotationY, maxRotationY, -100, 100);
  const tiltDownUp = mapLinear(bodyRotation.z, minRotationZ, maxRotationZ, -100, 100);

  const handleLeanLeftRightChange = (value: number) => {
    const mappedValue = mapLinear(value, -100, 100, minRotationX, maxRotationX);
    applyRotation({ rotateX: mappedValue });
  };

  const handleTurnLeftRightChange = (value: number) => {
    const mappedValue = mapLinear(value, -100, 100, minRotationY, maxRotationY);
    applyRotation({ rotateY: mappedValue });
  };

  const handleTiltDownUpChange = (value: number) => {
    const mappedValue = mapLinear(value, -100, 100, minRotationZ, maxRotationZ);
    applyRotation({ rotateZ: mappedValue });
  };

  return (
    <div className="grid gap-4">
      <ControlSlider
        label="Tilt down/up"
        value={tiltDownUp}
        onChange={handleTiltDownUpChange}
        endContent={sliderEndContent(ArrowTurnRightDownIcon, ArrowTurnRightUpIcon)}
      />
      <ControlSlider
        label="Lean left/right"
        value={leanLeftRight}
        onChange={handleLeanLeftRightChange}
        endContent={sliderEndContent(ArrowUturnDownIcon, ArrowUturnUpIcon)}
      />
      <ControlSlider
        label="Turn left/right"
        value={turnLeftRight}
        onChange={handleTurnLeftRightChange}
        endContent={sliderEndContent(ArrowUturnLeftIcon, ArrowUturnRightIcon)}
      />
    </div>
  );
}

function TranslationTabContent() {
  const { targetPose, setTargetPose } = useStore();
  const bodyTranslation = solveBodyTranslation(targetPose);

  const applyTranslation = ({ translateX, translateY, translateZ }: { translateX?: number; translateY?: number; translateZ?: number }) => {
    const quaternion = new Quaternion().setFromEuler(solveBodyRotation(targetPose));

    bodyTranslation.x = translateX || bodyTranslation.x;
    bodyTranslation.y = translateY || bodyTranslation.y;
    bodyTranslation.z = translateZ || bodyTranslation.z;

    groundKinematics(quaternion, bodyTranslation).map(setTargetPose);
  };

  const backwardForward = mapLinear(bodyTranslation.x, minTranslationX, maxTranslationX, -100, 100);
  const leftRight = mapLinear(bodyTranslation.z, minTranslationZ, maxTranslationZ, -100, 100);
  const downUp = mapLinear(bodyTranslation.y, minTranslationY, maxTranslationY, -100, 100);

  const handleBackwardForwardChange = (value: number) => {
    const mappedValue = mapLinear(value, -100, 100, minTranslationX, maxTranslationX);
    applyTranslation({ translateX: mappedValue });
  };

  const handleLeftRightChange = (value: number) => {
    const mappedValue = mapLinear(value, -100, 100, minTranslationZ, maxTranslationZ);
    applyTranslation({ translateZ: mappedValue });
  };

  const handleDownUpChange = (value: number) => {
    const mappedValue = mapLinear(value, -100, 100, minTranslationY, maxTranslationY);
    applyTranslation({ translateY: mappedValue });
  };

  return (
    <div className="grid gap-4">
      <ControlSlider
        label="Down/Up"
        value={downUp}
        onChange={handleDownUpChange}
        endContent={sliderEndContent(ArrowLongDownIcon, ArrowLongUpIcon)}
      />
      <ControlSlider
        label="Left/Right"
        value={leftRight}
        onChange={handleLeftRightChange}
        endContent={sliderEndContent(ArrowDownLeftIcon, ArrowUpRightIcon)}
      />
      <ControlSlider
        label="Backward/Forward"
        value={backwardForward}
        onChange={handleBackwardForwardChange}
        endContent={sliderEndContent(ArrowLongLeftIcon, ArrowLongRightIcon)}
      />
    </div>
  );
}

export function PoseControlPanel() {
  const { setTargetPose } = useStore();

  return (
    <Panel
      title="Pose control"
      actions={
        <Button variant="faded" size="sm" onPress={() => setTargetPose(centerPose())}>
          Reset
        </Button>
      }
    >
      <Tabs fullWidth>
        <Tab key="presets" title="Presets">
          <div className="grid grid-cols-4 gap-3">
            {presets.map((preset) => (
              <Button key={preset.name} variant="faded" color={preset.color} size="sm" onPress={() => setTargetPose(preset.pose())}>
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
