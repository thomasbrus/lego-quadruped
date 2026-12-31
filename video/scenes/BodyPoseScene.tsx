import { AbsoluteFill, Sequence, useCurrentFrame } from "remotion";
import { DEFAULT_ROBOT_CONFIG } from "@/assembly";
import { createNeutralBodyPose } from "@/robot";
import { DigitalTwinView } from "../components/DigitalTwinView";
import { FootageSlot } from "../components/FootageSlot";
import {
  AxisTelemetryCard,
  ChapterTag,
  SplitFrame,
  StoryCaption,
} from "../components/MotionPrimitives";
import { useTelemetryFrame } from "../components/useTelemetryFrame";
import { SHOTS, seconds } from "../shots";
import { THEME } from "../theme";

const NEUTRAL_POSE = createNeutralBodyPose(DEFAULT_ROBOT_CONFIG);

const TRANSLATE_FRAMES = seconds(8.5);
const ROTATE_FRAMES = seconds(8.5);
const COMPOUND_FRAMES = seconds(9);

function TranslationBeat() {
  const frame = useCurrentFrame();
  const telemetry = useTelemetryFrame(SHOTS.poseTranslatePrimary);
  const phase = (frame / TRANSLATE_FRAMES) * Math.PI * 2;
  const x = telemetry
    ? telemetry.solution.bodyPose.position.x - NEUTRAL_POSE.position.x
    : Math.sin(phase) * 1.8;
  const y = telemetry
    ? telemetry.solution.bodyPose.position.y - NEUTRAL_POSE.position.y
    : Math.sin(phase * 1.5 - 0.8) * 1.9;
  const z = telemetry
    ? telemetry.solution.bodyPose.position.z - NEUTRAL_POSE.position.z
    : Math.sin(phase * 0.8 + 0.5) * 1.5;

  return (
    <AbsoluteFill>
      <SplitFrame
        left={<FootageSlot shot={SHOTS.poseTranslatePrimary} />}
        right={
          <DigitalTwinView
            solution={telemetry?.solution}
            groundedFeet={telemetry?.frame.groundedFeet}
            hubIndicators={telemetry?.frame.hubs}
            poseOffset={{ x, y, z }}
            orbitAngleRad={-Math.PI * 0.28}
            cameraRadius={96}
            cameraHeight={46}
            zoom={1.08}
            showAxes
            badge="3D Twin · XYZ"
          />
        }
        ratio={0.56}
        paddingBottom={148}
      />

      <div style={{ position: "absolute", top: 68, left: 68 }}>
        <ChapterTag index="02" label="6-DOF Body Pose" detail="Translation" />
      </div>

      <div style={{ position: "absolute", bottom: 172, left: 68 }}>
        <AxisTelemetryCard
          title="Body Translation"
          axes={[
            {
              label: "X",
              unit: "studs",
              value: x,
              min: -2.5,
              max: 2.5,
              active: Math.abs(x) > 0.6,
            },
            {
              label: "Y",
              unit: "studs",
              value: y,
              min: -2.5,
              max: 2.5,
              active: Math.abs(y) > 0.6,
            },
            {
              label: "Z",
              unit: "studs",
              value: z,
              min: -2.5,
              max: 2.5,
              active: Math.abs(z) > 0.6,
            },
          ]}
        />
      </div>

      <StoryCaption
        topic="Coordinated Speeds"
        text="With all four feet planted, inverse kinematics shifts the body in X, Y, and Z. Because worm sliders and hip turntables run at very different speeds, per-motor speed scaling and a 350°/s hip cap keep all 12 motors arriving together."
        durationInFrames={TRANSLATE_FRAMES}
      />
    </AbsoluteFill>
  );
}

function RotationBeat() {
  const frame = useCurrentFrame();
  const telemetry = useTelemetryFrame(SHOTS.poseRotatePrimary);
  const phase = (frame / ROTATE_FRAMES) * Math.PI * 2;
  const roll = telemetry
    ? telemetry.solution.bodyPose.orientation.roll
    : Math.sin(phase) * 5.0;
  const pitch = telemetry
    ? telemetry.solution.bodyPose.orientation.pitch
    : Math.sin(phase * 1.2 - 1.1) * 3.0;
  const yaw = telemetry
    ? telemetry.solution.bodyPose.orientation.yaw
    : Math.sin(phase * 0.9 + 0.7) * 9.5;

  return (
    <AbsoluteFill>
      <SplitFrame
        left={<FootageSlot shot={SHOTS.poseRotatePrimary} />}
        right={
          <DigitalTwinView
            solution={telemetry?.solution}
            groundedFeet={telemetry?.frame.groundedFeet}
            hubIndicators={telemetry?.frame.hubs}
            poseOffset={{ roll, pitch, yaw }}
            orbitAngleRad={-Math.PI * 0.22}
            cameraRadius={96}
            cameraHeight={42}
            zoom={1.08}
            showAxes
            badge="3D Twin · RPY"
          />
        }
        ratio={0.56}
        paddingBottom={148}
      />

      <div style={{ position: "absolute", top: 68, left: 68 }}>
        <ChapterTag
          index="02"
          label="6-DOF Body Pose"
          detail="Rotation"
          delayFrames={2}
        />
      </div>

      <div style={{ position: "absolute", bottom: 172, left: 68 }}>
        <AxisTelemetryCard
          title="Body Orientation"
          axes={[
            {
              label: "ROLL",
              unit: "deg",
              value: roll,
              min: -8,
              max: 8,
              active: Math.abs(roll) > 1.5,
            },
            {
              label: "PITCH",
              unit: "deg",
              value: pitch,
              min: -6,
              max: 6,
              active: Math.abs(pitch) > 1.2,
            },
            {
              label: "YAW",
              unit: "deg",
              value: yaw,
              min: -14,
              max: 14,
              active: Math.abs(yaw) > 3.0,
            },
          ]}
        />
      </div>

      <StoryCaption
        topic="Safety Margins"
        text="Roll, pitch, and yaw run through the same coupled solver. We capped hips at ±30° so absolute encoders always boot with safe margin, and switched emergency stop from coast to brake so backdrivable hips stop sagging."
        durationInFrames={ROTATE_FRAMES}
      />
    </AbsoluteFill>
  );
}

function CompoundBeat() {
  const frame = useCurrentFrame();
  const telemetry = useTelemetryFrame(SHOTS.poseCompoundHero);
  const phase = (frame / COMPOUND_FRAMES) * Math.PI * 2;
  const x = telemetry
    ? telemetry.solution.bodyPose.position.x - NEUTRAL_POSE.position.x
    : Math.sin(phase) * 1.4;
  const y = telemetry
    ? telemetry.solution.bodyPose.position.y - NEUTRAL_POSE.position.y
    : Math.cos(phase) * 1.6;
  const z = telemetry
    ? telemetry.solution.bodyPose.position.z - NEUTRAL_POSE.position.z
    : Math.sin(phase * 2) * 1.0;
  const roll = telemetry
    ? telemetry.solution.bodyPose.orientation.roll
    : Math.cos(phase) * 4.0;
  const pitch = telemetry
    ? telemetry.solution.bodyPose.orientation.pitch
    : Math.sin(phase) * 2.6;
  const yaw = telemetry
    ? telemetry.solution.bodyPose.orientation.yaw
    : Math.sin(phase * 1.5) * 8.0;

  return (
    <AbsoluteFill>
      <FootageSlot shot={SHOTS.poseCompoundHero} />

      <div style={{ position: "absolute", top: 68, left: 68 }}>
        <ChapterTag
          index="02"
          label="6-DOF Body Pose"
          detail="Combined 6-Axis"
          delayFrames={2}
        />
      </div>

      <div
        style={{
          position: "absolute",
          top: 68,
          right: 68,
          width: 440,
          height: 280,
          borderRadius: THEME.radius.lg,
          overflow: "hidden",
          border: `1px solid ${THEME.colors.borderStrong}`,
          boxShadow: "0 24px 60px rgba(0,0,0,0.6)",
        }}
      >
        <DigitalTwinView
          solution={telemetry?.solution}
          groundedFeet={telemetry?.frame.groundedFeet}
          hubIndicators={telemetry?.frame.hubs}
          poseOffset={{ x, y, z, roll, pitch, yaw }}
          orbitAngleRad={-Math.PI * 0.25 + Math.sin(phase * 0.5) * 0.2}
          cameraRadius={96}
          cameraHeight={44}
          zoom={1.15}
          showAxes
          showStability
          badge="3D Twin"
        />
      </div>

      <div
        style={{
          position: "absolute",
          bottom: 164,
          right: 68,
          display: "flex",
          gap: 16,
        }}
      >
        <AxisTelemetryCard
          title="Translation"
          axes={[
            {
              label: "X",
              unit: "studs",
              value: x,
              min: -2.5,
              max: 2.5,
              active: true,
            },
            {
              label: "Y",
              unit: "studs",
              value: y,
              min: -2.5,
              max: 2.5,
              active: true,
            },
            {
              label: "Z",
              unit: "studs",
              value: z,
              min: -2.5,
              max: 2.5,
              active: true,
            },
          ]}
        />
        <AxisTelemetryCard
          title="Rotation"
          axes={[
            {
              label: "ROLL",
              unit: "deg",
              value: roll,
              min: -8,
              max: 8,
              active: true,
            },
            {
              label: "PITCH",
              unit: "deg",
              value: pitch,
              min: -6,
              max: 6,
              active: true,
            },
            {
              label: "YAW",
              unit: "deg",
              value: yaw,
              min: -14,
              max: 14,
              active: true,
            },
          ]}
        />
      </div>

      <StoryCaption
        scrim
        topic="Trajectory Planning"
        text="Jumping directly between extreme poses in motor space caused feet to lift or drag across the floor. Now the planner samples the path first and routes through neutral whenever predicted foot slip gets too high."
        durationInFrames={COMPOUND_FRAMES}
      />
    </AbsoluteFill>
  );
}

export function BodyPoseScene() {
  return (
    <AbsoluteFill style={{ backgroundColor: THEME.colors.background }}>
      <Sequence from={0} durationInFrames={TRANSLATE_FRAMES}>
        <TranslationBeat />
      </Sequence>
      <Sequence from={TRANSLATE_FRAMES} durationInFrames={ROTATE_FRAMES}>
        <RotationBeat />
      </Sequence>
      <Sequence
        from={TRANSLATE_FRAMES + ROTATE_FRAMES}
        durationInFrames={COMPOUND_FRAMES}
      >
        <CompoundBeat />
      </Sequence>
    </AbsoluteFill>
  );
}
