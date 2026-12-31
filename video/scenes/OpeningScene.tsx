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
    frame: Math.max(0, frame - 16),
    fps,
    config: { damping: 200 },
  });

  const ruleWidth = interpolate(ruleProgress, [0, 1], [0, 96]);

  return (
    <AbsoluteFill style={{ backgroundColor: THEME.colors.background }}>
      <FootageSlot shot={SHOTS.openingHero} />

      <div
        style={{
          position: "absolute",
          inset: 0,
          background:
            "linear-gradient(180deg, rgba(10,10,10,0.06) 0%, rgba(10,10,10,0) 42%, rgba(10,10,10,0.88) 100%)",
          pointerEvents: "none",
        }}
      />

      <div
        style={{
          position: "absolute",
          left: 72,
          bottom: 56,
          right: 72,
          maxWidth: 1180,
          display: "flex",
          flexDirection: "column",
          gap: 16,
          fontFamily: THEME.fontFamily,
        }}
      >
        <FadeSlide delayFrames={8}>
          <div
            style={{
              fontFamily: THEME.monoFamily,
              fontSize: 15,
              fontWeight: 600,
              letterSpacing: "0.14em",
              textTransform: "uppercase",
              color: THEME.colors.primary,
            }}
          >
            Build Log · Attempt #3
          </div>
        </FadeSlide>

        <FadeSlide delayFrames={14}>
          <div
            style={{
              fontSize: 68,
              fontWeight: 700,
              letterSpacing: "-0.035em",
              lineHeight: 1.04,
              color: THEME.colors.foreground,
            }}
          >
            LEGO Quadruped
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

        <FadeSlide delayFrames={24}>
          <div
            style={{
              fontSize: 23,
              lineHeight: 1.45,
              color: THEME.colors.foreground,
              maxWidth: 960,
            }}
          >
            After two earlier prototypes, I started over from scratch — 12 LEGO
            motors, 2 hubs, and a browser app modeling every part, joint, and
            gait from the ground up.
          </div>
        </FadeSlide>
      </div>
    </AbsoluteFill>
  );
}
