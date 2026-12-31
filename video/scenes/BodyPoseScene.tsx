import { AbsoluteFill, Sequence, useCurrentFrame } from "remotion";
import { DigitalTwinView } from "../components/DigitalTwinView";
import { FootageSlot } from "../components/FootageSlot";
import {
  AxisTelemetryCard,
  SectionHeader,
  SplitFrame,
} from "../components/MotionPrimitives";
import { SHOTS, seconds } from "../shots";
import { THEME } from "../theme";

const TRANSLATE_FRAMES = seconds(8);
const ROTATE_FRAMES = seconds(8);
const COMPOUND_FRAMES = seconds(9);

function TranslationBeat() {
  const frame = useCurrentFrame();
  const phase = (frame / TRANSLATE_FRAMES) * Math.PI * 2;
  const x = Math.sin(phase) * 1.8;
  const y = Math.sin(phase * 1.5 - 0.8) * 1.9;
  const z = Math.sin(phase * 0.8 + 0.5) * 1.5;

  return (
    <AbsoluteFill>
      <SplitFrame
        left={<FootageSlot shot={SHOTS.poseTranslatePrimary} />}
        right={
          <DigitalTwinView
            poseOffset={{ x, y, z }}
            orbitAngleRad={-Math.PI * 0.28}
            cameraRadius={96}
            cameraHeight={46}
            zoom={1.08}
            showAxes
            badge="3D KINEMATICS · XYZ"
          />
        }
        ratio={0.56}
      />

      <div style={{ position: "absolute", top: 68, left: 68 }}>
        <SectionHeader
          index="02"
          eyebrow="6-DOF Body Pose"
          title="3-Axis Translation"
          subtitle="Independent X, Y, and Z body shifts while all four feet remain planted."
        />
      </div>

      <div style={{ position: "absolute", bottom: 72, left: 68 }}>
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
    </AbsoluteFill>
  );
}

function RotationBeat() {
  const frame = useCurrentFrame();
  const phase = (frame / ROTATE_FRAMES) * Math.PI * 2;
  const roll = Math.sin(phase) * 5.0;
  const pitch = Math.sin(phase * 1.2 - 1.1) * 3.0;
  const yaw = Math.sin(phase * 0.9 + 0.7) * 9.5;

  return (
    <AbsoluteFill>
      <SplitFrame
        left={<FootageSlot shot={SHOTS.poseRotatePrimary} />}
        right={
          <DigitalTwinView
            poseOffset={{ roll, pitch, yaw }}
            orbitAngleRad={-Math.PI * 0.22}
            cameraRadius={96}
            cameraHeight={42}
            zoom={1.08}
            showAxes
            badge="3D KINEMATICS · RPY"
          />
        }
        ratio={0.56}
      />

      <div style={{ position: "absolute", top: 68, left: 68 }}>
        <SectionHeader
          index="02"
          eyebrow="6-DOF Body Pose"
          title="3-Axis Rotation"
          subtitle="Coordinated roll, pitch, and yaw solved continuously via inverse kinematics."
          delayFrames={2}
        />
      </div>

      <div style={{ position: "absolute", bottom: 72, left: 68 }}>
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
    </AbsoluteFill>
  );
}

function CompoundBeat() {
  const frame = useCurrentFrame();
  const phase = (frame / COMPOUND_FRAMES) * Math.PI * 2;
  const x = Math.sin(phase) * 1.4;
  const y = Math.cos(phase) * 1.6;
  const z = Math.sin(phase * 2) * 1.0;
  const roll = Math.cos(phase) * 4.0;
  const pitch = Math.sin(phase) * 2.6;
  const yaw = Math.sin(phase * 1.5) * 8.0;

  return (
    <AbsoluteFill>
      <FootageSlot shot={SHOTS.poseCompoundHero} />

      <div style={{ position: "absolute", top: 68, left: 68 }}>
        <SectionHeader
          index="02"
          eyebrow="6-DOF Body Pose"
          title="Combined 6-Axis Motion"
          subtitle="Simultaneous translation and rotation across all six degrees of freedom."
          delayFrames={2}
        />
      </div>

      {/* Live 3D Digital Twin PIP synced to the exact 6-DOF pose */}
      <div
        style={{
          position: "absolute",
          top: 68,
          right: 68,
          width: 460,
          height: 300,
          borderRadius: THEME.radius.lg,
          overflow: "hidden",
          border: `1px solid ${THEME.colors.borderStrong}`,
          boxShadow: "0 24px 60px rgba(0,0,0,0.6)",
        }}
      >
        <DigitalTwinView
          poseOffset={{ x, y, z, roll, pitch, yaw }}
          orbitAngleRad={-Math.PI * 0.25 + Math.sin(phase * 0.5) * 0.2}
          cameraRadius={96}
          cameraHeight={44}
          zoom={1.15}
          showAxes
          showStability
          badge="6-DOF TWIN"
        />
      </div>

      <div
        style={{
          position: "absolute",
          bottom: 68,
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
