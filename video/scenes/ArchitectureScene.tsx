import { AbsoluteFill, Sequence, interpolate, useCurrentFrame } from "remotion";
import { CALIBRATION_SUCCESS_LIGHT_COLOR, MATRIX_EXPRESSIONS } from "@/robot";
import { DigitalTwinView } from "../components/DigitalTwinView";
import { FootageSlot } from "../components/FootageSlot";
import { createHubIndicators } from "../components/HubEffectsCard";
import {
  ChapterTag,
  SplitFrame,
  StoryCaption,
} from "../components/MotionPrimitives";
import { SCENE_DURATIONS, SHOTS, seconds } from "../shots";
import { THEME } from "../theme";

const BEAT_ONE_FRAMES = seconds(8);
const BEAT_TWO_FRAMES = SCENE_DURATIONS.architecture - BEAT_ONE_FRAMES;

const READY_HUB_INDICATORS = createHubIndicators({
  frontLight: CALIBRATION_SUCCESS_LIGHT_COLOR,
  frontMatrix: MATRIX_EXPRESSIONS.happy,
});

export function ArchitectureScene() {
  const frame = useCurrentFrame();
  const orbitAngleRad = interpolate(
    frame,
    [0, SCENE_DURATIONS.architecture],
    [-Math.PI * 0.3, Math.PI * 0.45]
  );
  const breatheZ = Math.sin((frame / 30) * Math.PI * 0.6) * 0.55;

  return (
    <AbsoluteFill
      style={{
        backgroundColor: THEME.colors.background,
        fontFamily: THEME.fontFamily,
      }}
    >
      <SplitFrame
        left={<FootageSlot shot={SHOTS.hardwareOverview} />}
        right={
          <DigitalTwinView
            poseOffset={{ z: breatheZ }}
            orbitAngleRad={orbitAngleRad}
            cameraRadius={96}
            cameraHeight={44}
            zoom={1.15}
            showAxes
            hubIndicators={READY_HUB_INDICATORS}
            badge="3D Twin · Live Telemetry"
          />
        }
        ratio={0.5}
        gap={24}
        padding={48}
        paddingBottom={148}
      />

      <div style={{ position: "absolute", top: 68, left: 68 }}>
        <ChapterTag index="01" label="Hardware & Calibration" />
      </div>

      <Sequence from={0} durationInFrames={BEAT_ONE_FRAMES}>
        <StoryCaption
          topic="The Build"
          text="Each leg pairs a 60-tooth hip turntable with two 4-start worm screws. Driving the 3D twin straight from live motor telemetry made it obvious when hip tilt coupled into the leg sliders."
          durationInFrames={BEAT_ONE_FRAMES}
        />
      </Sequence>

      <Sequence from={BEAT_ONE_FRAMES} durationInFrames={BEAT_TWO_FRAMES}>
        <StoryCaption
          topic="Calibration & Feet"
          text="LEGO rails have no limit switches — so we flip the robot over, stall-home all eight worm sliders outward, save the offsets on-hub, and zero the IMU. Swapping squishy balloon tires for solid 30.4×14 wheels finally gave predictable grip."
          durationInFrames={BEAT_TWO_FRAMES}
        />
      </Sequence>
    </AbsoluteFill>
  );
}
