import {
  AbsoluteFill,
  Sequence,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { FootageSlot } from "../components/FootageSlot";
import {
  BlackoutHit,
  FadeSlide,
  TitleSlam,
  WidescreenBars,
} from "../components/MotionPrimitives";
import { SCENE_DURATIONS, SHOTS } from "../shots";
import { THEME } from "../theme";

const HERO_HOLD_START = 198;
const HERO_HOLD_DURATION = SCENE_DURATIONS.opening - HERO_HOLD_START;

function OpeningHeroHold() {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const barHeight = interpolate(frame, [0, 18], [92, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const ruleProgress = spring({
    frame: Math.max(0, frame - 8),
    fps,
    config: { damping: 200 },
  });
  const ruleWidth = interpolate(ruleProgress, [0, 1], [0, 96]);

  return (
    <AbsoluteFill>
      <FootageSlot shot={SHOTS.openingHero} />

      <div
        style={{
          position: "absolute",
          inset: 0,
          background:
            "linear-gradient(180deg, rgba(10,10,10,0.06) 0%, rgba(10,10,10,0) 46%, rgba(10,10,10,0.88) 100%)",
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
          gap: 14,
          fontFamily: THEME.fontFamily,
        }}
      >
        <div
          style={{
            height: 3,
            width: ruleWidth,
            backgroundColor: THEME.colors.primary,
            borderRadius: THEME.radius.pill,
          }}
        />

        <FadeSlide delayFrames={6} distance={14}>
          <div
            style={{
              fontSize: 26,
              fontWeight: 500,
              lineHeight: 1.38,
              color: THEME.colors.foreground,
              maxWidth: 960,
            }}
          >
            Built from scratch — 12 LEGO motors, 2 hubs, and a browser app
            modeling every part, joint, and gait.
          </div>
        </FadeSlide>
      </div>

      <WidescreenBars height={barHeight} />
    </AbsoluteFill>
  );
}

export function OpeningScene() {
  return (
    <AbsoluteFill style={{ backgroundColor: "#000000" }}>
      {/* Thunder-style beat-locked slam intro alternating stark titles and visual worlds */}
      <Sequence from={0} durationInFrames={22}>
        <TitleSlam title="12 MOTORS" />
      </Sequence>

      <Sequence from={22} durationInFrames={24}>
        <FootageSlot shot={SHOTS.openingMacroLeg} flashCut />
        <WidescreenBars />
      </Sequence>

      <Sequence from={46} durationInFrames={22}>
        <TitleSlam title="2 HUBS" />
      </Sequence>

      <Sequence from={68} durationInFrames={24}>
        <FootageSlot shot={SHOTS.openingMacroHub} flashCut />
        <WidescreenBars />
      </Sequence>

      <Sequence from={92} durationInFrames={22}>
        <TitleSlam title="100% LEGO" />
      </Sequence>

      <Sequence from={114} durationInFrames={24}>
        <FootageSlot shot={SHOTS.openingBwHero} flashCut />
        <WidescreenBars />
      </Sequence>

      {/* Rapid-fire micro-flashes */}
      <Sequence from={138} durationInFrames={12}>
        <FootageSlot shot={SHOTS.openingFlashOverhead} flashCut />
        <WidescreenBars />
      </Sequence>

      <Sequence from={150} durationInFrames={12}>
        <FootageSlot shot={SHOTS.openingFlashSide} flashCut />
        <WidescreenBars />
      </Sequence>

      {/* Split-second blackout vacuum before main title slam */}
      <Sequence from={162} durationInFrames={4}>
        <BlackoutHit />
      </Sequence>

      <Sequence from={166} durationInFrames={32}>
        <TitleSlam
          eyebrow="Build Log · Attempt #3"
          title="LEGO QUADRUPED"
          accent="primary"
          fontSize={140}
        />
      </Sequence>

      {/* Surprise hold: floor-level low-angle push-in as robot wakes up */}
      <Sequence from={HERO_HOLD_START} durationInFrames={HERO_HOLD_DURATION}>
        <OpeningHeroHold />
      </Sequence>
    </AbsoluteFill>
  );
}
