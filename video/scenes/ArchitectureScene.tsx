import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import { DigitalTwinView } from "../components/DigitalTwinView";
import { FootageSlot } from "../components/FootageSlot";
import {
  FadeSlide,
  SectionHeader,
  SplitFrame,
} from "../components/MotionPrimitives";
import { SCENE_DURATIONS, SHOTS } from "../shots";
import { THEME } from "../theme";

const SPECS = [
  { label: "Actuation", value: "12 LEGO Motors", detail: "3 DOF per leg" },
  { label: "Compute", value: "2 LEGO Hubs", detail: "Dual-hub Pybricks sync" },
  { label: "Control", value: "Custom Web App", detail: "TanStack + Three.js" },
  {
    label: "Digital Twin",
    value: "Real-Time 3D",
    detail: "IK & stability overlay",
  },
] as const;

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
      {/* Top 2-column split: real robot + live 3D digital twin */}
      <div style={{ position: "absolute", inset: "0 0 184px 0" }}>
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
              badge="LIVE 3D DIGITAL TWIN"
            />
          }
          ratio={0.5}
          gap={24}
          padding={48}
        />
      </div>

      {/* Section badge floating top-left */}
      <div style={{ position: "absolute", top: 68, left: 68 }}>
        <SectionHeader
          index="01"
          eyebrow="System Architecture"
          title="Hardware Meets Real-Time Software"
          delayFrames={6}
        />
      </div>

      {/* Bottom spec strip */}
      <div
        style={{
          position: "absolute",
          left: 48,
          right: 48,
          bottom: 44,
          display: "grid",
          gridTemplateColumns: "repeat(4, 1fr)",
          gap: 18,
        }}
      >
        {SPECS.map((spec, index) => (
          <FadeSlide
            key={spec.label}
            delayFrames={16 + index * 8}
            distance={16}
          >
            <div
              style={{
                backgroundColor: THEME.colors.surface,
                border: `1px solid ${THEME.colors.border}`,
                borderRadius: THEME.radius.md,
                padding: "18px 22px",
                display: "flex",
                flexDirection: "column",
                gap: 6,
              }}
            >
              <div
                style={{
                  fontFamily: THEME.monoFamily,
                  fontSize: 13,
                  letterSpacing: "0.1em",
                  textTransform: "uppercase",
                  color: THEME.colors.primary,
                }}
              >
                {spec.label}
              </div>
              <div
                style={{
                  fontSize: 24,
                  fontWeight: 650,
                  letterSpacing: "-0.02em",
                  color: THEME.colors.foreground,
                }}
              >
                {spec.value}
              </div>
              <div
                style={{
                  fontSize: 15,
                  color: THEME.colors.mutedForeground,
                }}
              >
                {spec.detail}
              </div>
            </div>
          </FadeSlide>
        ))}
      </div>
    </AbsoluteFill>
  );
}
