import { AbsoluteFill, Sequence, interpolate, useCurrentFrame } from "remotion";
import { FootageSlot } from "../components/FootageSlot";
import { FadeSlide } from "../components/MotionPrimitives";
import { SCENE_DURATIONS, SHOTS, seconds } from "../shots";
import { THEME } from "../theme";

const HERO_FRAMES = seconds(6);
const SUMMARY_FRAMES = SCENE_DURATIONS.outro - HERO_FRAMES;

const HIGHLIGHTS = [
  "12 LEGO Motors · 2 Hubs · 100% LEGO-Native",
  "Full 6-DOF Body Pose Control & Inverse Kinematics",
  "Crawl, Trot & Omnidirectional Locomotion",
  "Custom TanStack + Three.js Dashboard & Gamepad Control",
] as const;

function SummaryCard() {
  const frame = useCurrentFrame();
  const fadeOut = interpolate(
    frame,
    [SUMMARY_FRAMES - 24, SUMMARY_FRAMES],
    [1, 0],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
  );

  return (
    <AbsoluteFill
      style={{
        backgroundColor: THEME.colors.background,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        padding: 96,
        boxSizing: "border-box",
        fontFamily: THEME.fontFamily,
        opacity: fadeOut,
      }}
    >
      <div
        style={{
          maxWidth: 960,
          width: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          textAlign: "center",
          gap: 28,
        }}
      >
        <FadeSlide delayFrames={6}>
          <div
            style={{
              fontFamily: THEME.monoFamily,
              fontSize: 15,
              fontWeight: 600,
              letterSpacing: "0.18em",
              textTransform: "uppercase",
              color: THEME.colors.primary,
            }}
          >
            Engineering Showcase
          </div>
        </FadeSlide>

        <FadeSlide delayFrames={14}>
          <div
            style={{
              fontSize: 64,
              fontWeight: 700,
              letterSpacing: "-0.035em",
              lineHeight: 1.06,
              color: THEME.colors.foreground,
            }}
          >
            12-DOF LEGO Quadruped
          </div>
        </FadeSlide>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(2, 1fr)",
            gap: 16,
            width: "100%",
            marginTop: 12,
          }}
        >
          {HIGHLIGHTS.map((item, idx) => (
            <FadeSlide key={item} delayFrames={24 + idx * 7} distance={14}>
              <div
                style={{
                  backgroundColor: THEME.colors.surface,
                  border: `1px solid ${THEME.colors.border}`,
                  borderRadius: THEME.radius.md,
                  padding: "18px 22px",
                  fontSize: 18,
                  fontWeight: 500,
                  color: THEME.colors.foreground,
                  textAlign: "left",
                }}
              >
                {item}
              </div>
            </FadeSlide>
          ))}
        </div>
      </div>
    </AbsoluteFill>
  );
}

export function OutroScene() {
  return (
    <AbsoluteFill style={{ backgroundColor: THEME.colors.background }}>
      <Sequence from={0} durationInFrames={HERO_FRAMES}>
        <FootageSlot shot={SHOTS.outroHero} />
      </Sequence>
      <Sequence from={HERO_FRAMES} durationInFrames={SUMMARY_FRAMES}>
        <SummaryCard />
      </Sequence>
    </AbsoluteFill>
  );
}
