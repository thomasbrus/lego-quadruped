import { AbsoluteFill, Sequence, useCurrentFrame } from "remotion";
import { DEFAULT_ROBOT_CONFIG } from "@/assembly";
import { createNeutralBodyPose } from "@/robot";
import { DigitalTwinView } from "../components/DigitalTwinView";
import { FootageSlot } from "../components/FootageSlot";
import {
  AxisTelemetryCard,
  BlackoutHit,
  ChapterTag,
  StoryCaption,
  TitleSlam,
  WidescreenBars,
} from "../components/MotionPrimitives";
import { useTelemetryFrame } from "../components/useTelemetryFrame";
import { SHOTS, seconds } from "../shots";
import { THEME } from "../theme";

const NEUTRAL_POSE = createNeutralBodyPose(DEFAULT_ROBOT_CONFIG);

const TRANSLATE_FRAMES = seconds(10);
const ROTATE_FRAMES = seconds(10);
const COMPOUND_FRAMES = seconds(10);
const FIXED_CAMERA_ORBIT_RAD = -Math.PI * 0.25;

/**
 * Evaluates a single smooth back-and-forth sine pulse for axis `slot` out of 3
 * sequential slots, returning 0 outside its slot so each axis is demonstrated
 * cleanly one at a time within the robot's IK workspace.
 */
function sampleAxisPulse(
  frame: number,
  totalFrames: number,
  slot: 0 | 1 | 2,
  amplitude: number
): number {
  const slotDuration = totalFrames / 3;
  const localT = (frame - slot * slotDuration) / slotDuration;
  if (localT <= 0 || localT >= 1) return 0;
  return Math.sin(localT * Math.PI * 2) * amplitude;
}

const SIM_PIP_STYLE = {
  position: "absolute",
  top: 48,
  right: 68,
  width: 460,
  height: 290,
  borderRadius: THEME.radius.lg,
  overflow: "hidden",
  border: `1px solid ${THEME.colors.borderStrong}`,
  boxShadow: "0 24px 60px rgba(0, 0, 0, 0.65)",
} as const;

function TranslationBeat() {
  const frame = useCurrentFrame();
  const telemetry = useTelemetryFrame(SHOTS.poseTranslatePrimary);
  const x = telemetry
    ? telemetry.solution.bodyPose.position.x - NEUTRAL_POSE.position.x
    : sampleAxisPulse(frame, TRANSLATE_FRAMES, 0, 1.6);
  const y = telemetry
    ? telemetry.solution.bodyPose.position.y - NEUTRAL_POSE.position.y
    : sampleAxisPulse(frame, TRANSLATE_FRAMES, 1, 2.4);
  const z = telemetry
    ? telemetry.solution.bodyPose.position.z - NEUTRAL_POSE.position.z
    : sampleAxisPulse(frame, TRANSLATE_FRAMES, 2, 1.2);

  const sharedPoseOffset = { x, y, z };

  return (
    <AbsoluteFill>
      <FootageSlot
        shot={SHOTS.poseTranslatePrimary}
        slatePosition="top-center"
        previewState={{
          solution: telemetry?.solution,
          groundedFeet: telemetry?.frame.groundedFeet,
          hubIndicators: telemetry?.frame.hubs,
          poseOffset: sharedPoseOffset,
        }}
      />

      <div style={{ position: "absolute", top: 68, left: 68 }}>
        <ChapterTag index="02" label="6-DOF Body Pose" detail="Translation" />
      </div>

      <div style={SIM_PIP_STYLE}>
        <DigitalTwinView
          solution={telemetry?.solution}
          groundedFeet={telemetry?.frame.groundedFeet}
          hubIndicators={telemetry?.frame.hubs}
          poseOffset={sharedPoseOffset}
          orbitAngleRad={FIXED_CAMERA_ORBIT_RAD}
          cameraRadius={96}
          cameraHeight={44}
          zoom={1.12}
          showAxes
          badge="3D Sim · XYZ"
        />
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
              active: Math.abs(x) > 0.15,
            },
            {
              label: "Y",
              unit: "studs",
              value: y,
              min: -2.5,
              max: 2.5,
              active: Math.abs(y) > 0.15,
            },
            {
              label: "Z",
              unit: "studs",
              value: z,
              min: -2.5,
              max: 2.5,
              active: Math.abs(z) > 0.15,
            },
          ]}
        />
      </div>

      <StoryCaption
        scrim
        text="All four feet stay planted while inverse kinematics shifts the body in X, Y, and Z."
        durationInFrames={TRANSLATE_FRAMES}
      />
    </AbsoluteFill>
  );
}

function RotationBeat() {
  const frame = useCurrentFrame();
  const telemetry = useTelemetryFrame(SHOTS.poseRotatePrimary);
  const roll = telemetry
    ? telemetry.solution.bodyPose.orientation.roll
    : sampleAxisPulse(frame, ROTATE_FRAMES, 0, 5.5);
  const pitch = telemetry
    ? telemetry.solution.bodyPose.orientation.pitch
    : sampleAxisPulse(frame, ROTATE_FRAMES, 1, 2.8);
  const yaw = telemetry
    ? telemetry.solution.bodyPose.orientation.yaw
    : sampleAxisPulse(frame, ROTATE_FRAMES, 2, 9.0);

  const sharedPoseOffset = { roll, pitch, yaw };

  return (
    <AbsoluteFill>
      <FootageSlot
        shot={SHOTS.poseRotatePrimary}
        slatePosition="top-center"
        previewState={{
          solution: telemetry?.solution,
          groundedFeet: telemetry?.frame.groundedFeet,
          hubIndicators: telemetry?.frame.hubs,
          poseOffset: sharedPoseOffset,
        }}
      />

      <div style={{ position: "absolute", top: 68, left: 68 }}>
        <ChapterTag
          index="02"
          label="6-DOF Body Pose"
          detail="Rotation"
          delayFrames={2}
        />
      </div>

      <div style={SIM_PIP_STYLE}>
        <DigitalTwinView
          solution={telemetry?.solution}
          groundedFeet={telemetry?.frame.groundedFeet}
          hubIndicators={telemetry?.frame.hubs}
          poseOffset={sharedPoseOffset}
          orbitAngleRad={FIXED_CAMERA_ORBIT_RAD}
          cameraRadius={96}
          cameraHeight={44}
          zoom={1.12}
          showAxes
          badge="3D Sim · RPY"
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
              active: Math.abs(roll) > 0.4,
            },
            {
              label: "PITCH",
              unit: "deg",
              value: pitch,
              min: -6,
              max: 6,
              active: Math.abs(pitch) > 0.3,
            },
            {
              label: "YAW",
              unit: "deg",
              value: yaw,
              min: -14,
              max: 14,
              active: Math.abs(yaw) > 0.8,
            },
          ]}
        />
      </div>

      <StoryCaption
        scrim
        text="Roll, pitch, and yaw run through the same coupled solver, with ±30° hip caps and brake stops."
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
    : Math.sin(phase) * 0.65;
  const y = telemetry
    ? telemetry.solution.bodyPose.position.y - NEUTRAL_POSE.position.y
    : Math.cos(phase) * 1.1;
  const z = telemetry
    ? telemetry.solution.bodyPose.position.z - NEUTRAL_POSE.position.z
    : Math.sin(phase * 2) * 0.35;
  const roll = telemetry
    ? telemetry.solution.bodyPose.orientation.roll
    : Math.cos(phase) * 2.0;
  const pitch = telemetry
    ? telemetry.solution.bodyPose.orientation.pitch
    : Math.sin(phase) * 1.1;
  const yaw = telemetry
    ? telemetry.solution.bodyPose.orientation.yaw
    : Math.sin(phase * 1.5) * 3.8;

  const sharedPreviewState = {
    solution: telemetry?.solution,
    groundedFeet: telemetry?.frame.groundedFeet,
    hubIndicators: telemetry?.frame.hubs,
    poseOffset: { x, y, z, roll, pitch, yaw },
  };

  return (
    <AbsoluteFill>
      {/* Beat-locked slam into multi-world 6-DOF montage, then studio hold with top-right 3D sim */}
      <Sequence from={0} durationInFrames={18}>
        <TitleSlam
          eyebrow="Coupled Inverse Kinematics"
          title="6-DOF"
          accent="primary"
          fontSize={164}
        />
      </Sequence>

      <Sequence from={18} durationInFrames={3}>
        <BlackoutHit />
      </Sequence>

      <Sequence from={21} durationInFrames={81}>
        <FootageSlot
          shot={SHOTS.poseCompoundLowHero}
          flashCut
          previewState={sharedPreviewState}
        />
        <WidescreenBars />
      </Sequence>

      <Sequence from={102} durationInFrames={36}>
        <FootageSlot
          shot={SHOTS.poseCompoundMacro}
          flashCut
          previewState={sharedPreviewState}
        />
        <WidescreenBars />
      </Sequence>

      <Sequence from={138} durationInFrames={COMPOUND_FRAMES - 138}>
        <FootageSlot
          shot={SHOTS.poseCompoundHero}
          slatePosition="top-center"
          previewState={sharedPreviewState}
        />

        <div style={{ position: "absolute", top: 68, left: 68 }}>
          <ChapterTag
            index="02"
            label="6-DOF Body Pose"
            detail="Combined 6-Axis"
            delayFrames={2}
          />
        </div>

        <div style={SIM_PIP_STYLE}>
          <DigitalTwinView
            solution={telemetry?.solution}
            groundedFeet={telemetry?.frame.groundedFeet}
            hubIndicators={telemetry?.frame.hubs}
            poseOffset={{ x, y, z, roll, pitch, yaw }}
            orbitAngleRad={FIXED_CAMERA_ORBIT_RAD}
            cameraRadius={96}
            cameraHeight={44}
            zoom={1.15}
            showAxes
            showStability
            badge="3D Sim · 6-DOF"
          />
        </div>

        <StoryCaption
          scrim
          text="Combining all six axes keeps every foot locked to the floor simultaneously."
          durationInFrames={COMPOUND_FRAMES - 138}
        />
      </Sequence>
    </AbsoluteFill>
  );
}

export function BodyPoseScene() {
  const rotateStart = TRANSLATE_FRAMES;
  const compoundStart = rotateStart + ROTATE_FRAMES;

  return (
    <AbsoluteFill style={{ backgroundColor: THEME.colors.background }}>
      <Sequence from={0} durationInFrames={TRANSLATE_FRAMES}>
        <TranslationBeat />
      </Sequence>
      <Sequence from={rotateStart} durationInFrames={ROTATE_FRAMES}>
        <RotationBeat />
      </Sequence>
      <Sequence from={compoundStart} durationInFrames={COMPOUND_FRAMES}>
        <CompoundBeat />
      </Sequence>
    </AbsoluteFill>
  );
}
