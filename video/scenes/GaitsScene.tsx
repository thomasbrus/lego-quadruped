import { AbsoluteFill, Sequence, useCurrentFrame } from "remotion";
import { DigitalTwinView } from "../components/DigitalTwinView";
import { FootageSlot } from "../components/FootageSlot";
import {
  FadeSlide,
  SectionHeader,
  SplitFrame,
} from "../components/MotionPrimitives";
import { SHOTS, seconds } from "../shots";
import { THEME } from "../theme";

const CRAWL_FRAMES = seconds(8);
const TROT_FRAMES = seconds(8);
const OMNI_FRAMES = seconds(9);

const OMNI_DIRECTIONS = [
  { label: "FORWARD", angleDeg: 0 },
  { label: "STRAFE RIGHT", angleDeg: 90 },
  { label: "DIAGONAL", angleDeg: 45 },
  { label: "TURN IN PLACE", angleDeg: -90 },
] as const;

function CrawlBeat() {
  const frame = useCurrentFrame();
  // Smooth weight-shift + single-leg lift cycle demonstrating the 3-point support triangle
  const cycle = (frame / 90) * Math.PI * 2;
  const shiftPhase = Math.sin(cycle);
  const liftLeft = Math.max(0, Math.sin(cycle)) * 2.4;
  const liftRight = Math.max(0, -Math.sin(cycle)) * 2.4;
  const liftLeg = liftLeft >= liftRight ? "FL" : "FR";
  const liftZ = Math.max(liftLeft, liftRight);

  return (
    <AbsoluteFill>
      <SplitFrame
        left={<FootageSlot shot={SHOTS.gaitCrawlPrimary} />}
        right={
          <DigitalTwinView
            poseOffset={{
              x: -0.6,
              y: -shiftPhase * 1.9,
              z: 0.4,
            }}
            footLift={{
              legId: liftLeg,
              liftZ,
              offsetX: liftZ * 0.45,
            }}
            orbitAngleRad={-Math.PI * 0.25}
            cameraRadius={96}
            cameraHeight={54}
            zoom={1.06}
            showStability
            badge="SUPPORT POLYGON & COM"
          />
        }
        ratio={0.56}
      />

      <div style={{ position: "absolute", top: 68, left: 68 }}>
        <SectionHeader
          index="05"
          eyebrow="Coordinated Locomotion"
          title="Crawl Gait"
          subtitle="Statically stable walking — one leg swings while three maintain the support triangle."
        />
      </div>
    </AbsoluteFill>
  );
}

function TrotBeat() {
  return (
    <AbsoluteFill>
      <FootageSlot shot={SHOTS.gaitTrotHero} />

      <div style={{ position: "absolute", top: 68, left: 68 }}>
        <SectionHeader
          index="05"
          eyebrow="Coordinated Locomotion"
          title="Trot Gait"
          subtitle="Diagonal leg pairs move in phase for faster, rhythmic locomotion."
          delayFrames={2}
        />
      </div>
    </AbsoluteFill>
  );
}

function OmnidirectionalBeat() {
  const frame = useCurrentFrame();
  const segmentLength = Math.floor(OMNI_FRAMES / OMNI_DIRECTIONS.length);
  const activeIndex = Math.min(
    OMNI_DIRECTIONS.length - 1,
    Math.floor(frame / segmentLength)
  );
  const activeDir = OMNI_DIRECTIONS[activeIndex] ?? OMNI_DIRECTIONS[0];

  return (
    <AbsoluteFill>
      <FootageSlot shot={SHOTS.gaitOmniOverhead} />

      <div style={{ position: "absolute", top: 68, left: 68 }}>
        <SectionHeader
          index="05"
          eyebrow="Coordinated Locomotion"
          title="Omnidirectional & Turn in Place"
          subtitle="Forward, backward, sideways, diagonal travel, and 360° yaw rotation."
          delayFrames={2}
        />
      </div>

      {/* Optional 2nd camera PIP in bottom-right */}
      <div
        style={{
          position: "absolute",
          right: 68,
          bottom: 68,
          width: 440,
          height: 248,
          borderRadius: THEME.radius.lg,
          overflow: "hidden",
          border: `1px solid ${THEME.colors.borderStrong}`,
          boxShadow: "0 20px 50px rgba(0,0,0,0.55)",
        }}
      >
        <FootageSlot shot={SHOTS.gaitOmniPip} compact showTimecode={false} />
      </div>

      {/* Active movement vector badge */}
      <div style={{ position: "absolute", left: 68, bottom: 68 }}>
        <FadeSlide delayFrames={6} distance={14}>
          <div
            style={{
              backgroundColor: THEME.colors.scrim,
              border: `1px solid ${THEME.colors.border}`,
              borderRadius: THEME.radius.lg,
              padding: "16px 22px",
              display: "flex",
              alignItems: "center",
              gap: 16,
              fontFamily: THEME.fontFamily,
            }}
          >
            <div
              style={{
                width: 40,
                height: 40,
                borderRadius: "50%",
                border: `1px solid ${THEME.colors.primaryBorder}`,
                backgroundColor: THEME.colors.primarySoft,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                color: THEME.colors.primary,
                fontSize: 20,
                fontWeight: 700,
                transform: `rotate(${activeDir.angleDeg}deg)`,
              }}
            >
              ↑
            </div>
            <div>
              <div
                style={{
                  fontFamily: THEME.monoFamily,
                  fontSize: 12,
                  letterSpacing: "0.1em",
                  color: THEME.colors.mutedForeground,
                }}
              >
                ACTIVE VECTOR
              </div>
              <div
                style={{
                  fontSize: 20,
                  fontWeight: 650,
                  color: THEME.colors.foreground,
                }}
              >
                {activeDir.label}
              </div>
            </div>
          </div>
        </FadeSlide>
      </div>
    </AbsoluteFill>
  );
}

export function GaitsScene() {
  return (
    <AbsoluteFill style={{ backgroundColor: THEME.colors.background }}>
      <Sequence from={0} durationInFrames={CRAWL_FRAMES}>
        <CrawlBeat />
      </Sequence>
      <Sequence from={CRAWL_FRAMES} durationInFrames={TROT_FRAMES}>
        <TrotBeat />
      </Sequence>
      <Sequence
        from={CRAWL_FRAMES + TROT_FRAMES}
        durationInFrames={OMNI_FRAMES}
      >
        <OmnidirectionalBeat />
      </Sequence>
    </AbsoluteFill>
  );
}
