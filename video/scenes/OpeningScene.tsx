import {
  AbsoluteFill,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { FootageSlot } from "../components/FootageSlot";
import { FadeSlide } from "../components/MotionPrimitives";
import { SHOTS } from "../shots";
import { THEME } from "../theme";

export function OpeningScene() {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const ruleProgress = spring({
    frame: Math.max(0, frame - 18),
    fps,
    config: { damping: 200 },
  });

  const ruleWidth = interpolate(ruleProgress, [0, 1], [0, 120]);

  return (
    <AbsoluteFill style={{ backgroundColor: THEME.colors.background }}>
      <FootageSlot shot={SHOTS.openingHero} />

      {/* Subtle bottom vignette for crisp title legibility */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          background:
            "linear-gradient(180deg, rgba(10,10,10,0.08) 0%, rgba(10,10,10,0) 45%, rgba(10,10,10,0.82) 100%)",
          pointerEvents: "none",
        }}
      />

      <div
        style={{
          position: "absolute",
          left: 72,
          bottom: 72,
          right: 72,
          display: "flex",
          flexDirection: "column",
          gap: 16,
          fontFamily: THEME.fontFamily,
        }}
      >
        <FadeSlide delayFrames={10}>
          <div
            style={{
              fontFamily: THEME.monoFamily,
              fontSize: 16,
              fontWeight: 600,
              letterSpacing: "0.18em",
              textTransform: "uppercase",
              color: THEME.colors.primary,
            }}
          >
            100% LEGO-Native Robotics
          </div>
        </FadeSlide>

        <FadeSlide delayFrames={18}>
          <div
            style={{
              fontSize: 72,
              fontWeight: 700,
              letterSpacing: "-0.035em",
              lineHeight: 1.04,
              color: THEME.colors.foreground,
            }}
          >
            12-DOF LEGO Quadruped
          </div>
        </FadeSlide>

        <div
          style={{
            height: 3,
            width: ruleWidth,
            backgroundColor: THEME.colors.primary,
            borderRadius: THEME.radius.pill,
          }}
        />

        <FadeSlide delayFrames={28}>
          <div
            style={{
              fontSize: 22,
              color: THEME.colors.mutedForeground,
              letterSpacing: "-0.01em",
            }}
          >
            Full six-axis body control, inverse kinematics, and omnidirectional
            locomotion
          </div>
        </FadeSlide>
      </div>
    </AbsoluteFill>
  );
}
