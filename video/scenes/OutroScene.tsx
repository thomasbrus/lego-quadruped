import { AbsoluteFill, Sequence, interpolate, useCurrentFrame } from "remotion";
import { FootageSlot } from "../components/FootageSlot";
import { FadeSlide, StoryCaption } from "../components/MotionPrimitives";
import { SCENE_DURATIONS, SHOTS, seconds } from "../shots";
import { THEME } from "../theme";

const WALK_OFF_FRAMES = seconds(8);
const END_CARD_FRAMES = SCENE_DURATIONS.outro - WALK_OFF_FRAMES;

interface ResourceLink {
  readonly label: string;
  readonly url: string;
}

const RESOURCE_LINKS: readonly ResourceLink[] = [
  {
    label: "GitHub · Code & 3D App",
    url: "github.com/thomasbrus/lego-quadruped",
  },
  {
    label: "Rebrickable · Build Instructions",
    url: "rebrickable.com/mocs/placeholder",
  },
];

function WalkOffBeat() {
  const frame = useCurrentFrame();
  const fadeToBlack = interpolate(
    frame,
    [WALK_OFF_FRAMES - 28, WALK_OFF_FRAMES],
    [0, 1],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
  );

  return (
    <AbsoluteFill>
      <FootageSlot shot={SHOTS.outroHero} />

      <StoryCaption
        scrim
        text="Twelve LEGO motors, two hubs, and one browser tab."
        durationInFrames={WALK_OFF_FRAMES - 12}
      />

      <div
        style={{
          position: "absolute",
          inset: 0,
          backgroundColor: THEME.colors.background,
          opacity: fadeToBlack,
          pointerEvents: "none",
        }}
      />
    </AbsoluteFill>
  );
}

function EndCard() {
  const frame = useCurrentFrame();
  const fadeOut = interpolate(
    frame,
    [END_CARD_FRAMES - 24, END_CARD_FRAMES],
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
          gap: 24,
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
            Thanks for watching!
          </div>
        </FadeSlide>

        <FadeSlide delayFrames={14}>
          <div
            style={{
              fontSize: 23,
              lineHeight: 1.45,
              color: THEME.colors.mutedForeground,
              maxWidth: 720,
            }}
          >
            Have questions about the build, kinematics, or code? Leave them in
            the comments below.
          </div>
        </FadeSlide>

        <FadeSlide delayFrames={24}>
          <div
            style={{
              display: "flex",
              gap: 20,
              marginTop: 12,
              flexWrap: "wrap",
              justifyContent: "center",
            }}
          >
            {RESOURCE_LINKS.map((link) => (
              <div
                key={link.label}
                style={{
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "flex-start",
                  gap: 6,
                  padding: "16px 24px",
                  borderRadius: THEME.radius.lg,
                  backgroundColor: THEME.colors.surface,
                  border: `1px solid ${THEME.colors.borderStrong}`,
                  minWidth: 340,
                }}
              >
                <span
                  style={{
                    fontFamily: THEME.monoFamily,
                    fontSize: 12,
                    fontWeight: 600,
                    letterSpacing: "0.08em",
                    textTransform: "uppercase",
                    color: THEME.colors.primary,
                  }}
                >
                  {link.label}
                </span>
                <span
                  style={{
                    fontFamily: THEME.monoFamily,
                    fontSize: 17,
                    fontWeight: 500,
                    color: THEME.colors.foreground,
                  }}
                >
                  {link.url}
                </span>
              </div>
            ))}
          </div>
        </FadeSlide>

        <FadeSlide delayFrames={34}>
          <div
            style={{
              marginTop: 16,
              fontFamily: THEME.monoFamily,
              fontSize: 14,
              letterSpacing: "0.06em",
              color: THEME.colors.subtleForeground,
            }}
          >
            Built with LEGO Technic · Pybricks · TanStack Start · Three.js
          </div>
        </FadeSlide>
      </div>
    </AbsoluteFill>
  );
}

export function OutroScene() {
  return (
    <AbsoluteFill style={{ backgroundColor: THEME.colors.background }}>
      <Sequence from={0} durationInFrames={WALK_OFF_FRAMES}>
        <WalkOffBeat />
      </Sequence>
      <Sequence from={WALK_OFF_FRAMES} durationInFrames={END_CARD_FRAMES}>
        <EndCard />
      </Sequence>
    </AbsoluteFill>
  );
}
