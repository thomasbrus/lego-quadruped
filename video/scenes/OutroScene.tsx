import { AbsoluteFill, Sequence, interpolate, useCurrentFrame } from "remotion";
import { FootageSlot } from "../components/FootageSlot";
import { FadeSlide, StoryCaption } from "../components/MotionPrimitives";
import { SCENE_DURATIONS, SHOTS, seconds } from "../shots";
import { THEME } from "../theme";

const HERO_FRAMES = seconds(7);
const SUMMARY_FRAMES = SCENE_DURATIONS.outro - HERO_FRAMES;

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
          maxWidth: 880,
          width: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          textAlign: "center",
          gap: 20,
        }}
      >
        <FadeSlide delayFrames={6}>
          <div
            style={{
              fontSize: 64,
              fontWeight: 700,
              letterSpacing: "-0.035em",
              lineHeight: 1.06,
              color: THEME.colors.foreground,
            }}
          >
            LEGO Quadruped
          </div>
        </FadeSlide>

        <FadeSlide delayFrames={14}>
          <div
            style={{
              fontSize: 22,
              lineHeight: 1.5,
              color: THEME.colors.mutedForeground,
            }}
          >
            12 LEGO motors · 2 hubs · Web Bluetooth · Live 3D Twin
          </div>
        </FadeSlide>

        <FadeSlide delayFrames={24}>
          <div
            style={{
              marginTop: 12,
              fontFamily: THEME.monoFamily,
              fontSize: 14,
              letterSpacing: "0.06em",
              color: THEME.colors.subtleForeground,
            }}
          >
            Built with LEGO Technic, Pybricks, TanStack Start & Three.js
          </div>
        </FadeSlide>
      </div>
    </AbsoluteFill>
  );
}

export function OutroScene() {
  return (
    <AbsoluteFill style={{ backgroundColor: THEME.colors.background }}>
      <Sequence from={0} durationInFrames={HERO_FRAMES}>
        <AbsoluteFill>
          <FootageSlot shot={SHOTS.outroHero} />
          <StoryCaption
            scrim
            topic="Where It Stands"
            text="Every bug — from coupled worm sliders to two-foot trot recovery — shaped how the robot moves today. Twelve LEGO motors, two hubs, and one browser tab."
            durationInFrames={HERO_FRAMES}
          />
        </AbsoluteFill>
      </Sequence>
      <Sequence from={HERO_FRAMES} durationInFrames={SUMMARY_FRAMES}>
        <SummaryCard />
      </Sequence>
    </AbsoluteFill>
  );
}
