import { AbsoluteFill, Sequence, useCurrentFrame } from "remotion";
import {
  GAIT_LIGHT_COLORS,
  GAIT_TYPE_MATRICES,
  createGroundedFeetExcept,
  getFootContactMatrix,
  getGaitDirectionMatrix,
  getGaitSoundCueTones,
  type GaitCommand,
} from "@/robot";
import { DigitalTwinView } from "../components/DigitalTwinView";
import { FootageSlot } from "../components/FootageSlot";
import {
  HubEffectsCard,
  createHubIndicators,
} from "../components/HubEffectsCard";
import { HubSoundCue } from "../components/HubSoundCue";
import {
  ChapterTag,
  FadeSlide,
  SplitFrame,
  StoryCaption,
} from "../components/MotionPrimitives";
import { useTelemetryFrame } from "../components/useTelemetryFrame";
import { SHOTS, seconds, type ShotSpec } from "../shots";
import { THEME } from "../theme";

const CRAWL_FRAMES = seconds(8);
const TROT_FRAMES = seconds(8);
const OMNI_BEAT_FRAMES = seconds(4);
const OMNI_STORY_FRAMES = OMNI_BEAT_FRAMES * 2;

const CRAWL_START_TONES = getGaitSoundCueTones("gait-crawl");
const TROT_START_TONES = getGaitSoundCueTones("gait-trot");

interface OmniManeuver {
  readonly overheadShot: ShotSpec;
  readonly pipShot: ShotSpec;
  readonly title: string;
  readonly vectorLabel: string;
  readonly command: GaitCommand;
}

const OMNI_MANEUVERS: readonly OmniManeuver[] = [
  {
    overheadShot: SHOTS.gaitStrafeOverhead,
    pipShot: SHOTS.gaitStrafePip,
    title: "Sideways Strafe",
    vectorLabel: "VX 0.0 · VY -1.0 · YAW 0°/s",
    command: { vx: 0, vy: -1, yawRate: 0 },
  },
  {
    overheadShot: SHOTS.gaitDiagonalOverhead,
    pipShot: SHOTS.gaitDiagonalPip,
    title: "Diagonal Walking",
    vectorLabel: "VX +0.7 · VY -0.7 · YAW 0°/s",
    command: { vx: 0.7, vy: -0.7, yawRate: 0 },
  },
  {
    overheadShot: SHOTS.gaitTurnOverhead,
    pipShot: SHOTS.gaitTurnPip,
    title: "Turn in Place",
    vectorLabel: "VX 0.0 · VY 0.0 · YAW +1.0",
    command: { vx: 0, vy: 0, yawRate: 1 },
  },
  {
    overheadShot: SHOTS.gaitCurveOverhead,
    pipShot: SHOTS.gaitCurvePip,
    title: "Walking While Turning",
    vectorLabel: "VX +0.6 · VY -0.4 · YAW +0.8",
    command: { vx: 0.6, vy: -0.4, yawRate: 0.8 },
  },
];

function CrawlBeat() {
  const frame = useCurrentFrame();
  const telemetry = useTelemetryFrame(SHOTS.gaitCrawlPrimary);
  const cycle = (frame / 90) * Math.PI * 2;
  const shiftPhase = Math.sin(cycle);
  const liftLeft = Math.max(0, Math.sin(cycle)) * 2.4;
  const liftRight = Math.max(0, -Math.sin(cycle)) * 2.4;
  const liftLeg = liftLeft >= liftRight ? "FL" : "FR";
  const liftZ = Math.max(liftLeft, liftRight);

  const groundedFeet = telemetry
    ? telemetry.frame.groundedFeet
    : liftZ >= 0.2
      ? createGroundedFeetExcept([liftLeg])
      : { FL: true, FR: true, RL: true, RR: true };
  const contactMatrix = getFootContactMatrix(groundedFeet);
  const hubIndicators =
    telemetry?.frame.hubs ??
    createHubIndicators({
      frontLight: GAIT_LIGHT_COLORS.crawl,
      frontMatrix: GAIT_TYPE_MATRICES.crawl,
      rearMatrix: contactMatrix,
    });

  return (
    <AbsoluteFill>
      <Sequence from={10}>
        <HubSoundCue tones={CRAWL_START_TONES} volume={0.45} />
      </Sequence>

      <SplitFrame
        left={<FootageSlot shot={SHOTS.gaitCrawlPrimary} />}
        right={
          <DigitalTwinView
            solution={telemetry?.solution}
            groundedFeet={telemetry ? groundedFeet : undefined}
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
            hubIndicators={hubIndicators}
            orbitAngleRad={-Math.PI * 0.25}
            cameraRadius={96}
            cameraHeight={54}
            zoom={1.06}
            showStability
            badge="Support Polygon"
          />
        }
        ratio={0.56}
        paddingBottom={148}
      />

      <div style={{ position: "absolute", top: 68, left: 68 }}>
        <ChapterTag index="05" label="Walking & Gaits" detail="Crawl" />
      </div>

      <div style={{ position: "absolute", bottom: 168, left: 68 }}>
        <HubEffectsCard
          title="Rear Hub · Foot Contact"
          light={GAIT_LIGHT_COLORS.crawl}
          matrix={contactMatrix}
          soundLabel="gait-crawl"
          soundActive={frame >= 10 && frame <= 36}
        />
      </div>

      <StoryCaption
        topic="Static Crawl"
        text="Early crawl gaits waddled side-to-side and paused between every leg. Solving for the smallest shift into the 3-foot triangle — and blending forward glide into each swing — made static walking smooth."
        durationInFrames={CRAWL_FRAMES}
      />
    </AbsoluteFill>
  );
}

function TrotBeat() {
  const frame = useCurrentFrame();

  return (
    <AbsoluteFill>
      <Sequence from={10}>
        <HubSoundCue tones={TROT_START_TONES} volume={0.45} />
      </Sequence>

      <SplitFrame
        left={<FootageSlot shot={SHOTS.gaitTrotPrimary} />}
        right={<FootageSlot shot={SHOTS.gaitTrotSide} />}
        ratio={0.56}
        paddingBottom={148}
      />

      <div style={{ position: "absolute", top: 68, left: 68 }}>
        <ChapterTag
          index="05"
          label="Walking & Gaits"
          detail="Trot"
          delayFrames={2}
        />
      </div>

      <div style={{ position: "absolute", bottom: 168, right: 68 }}>
        <FadeSlide delayFrames={6} distance={10}>
          <HubEffectsCard
            title="Front Hub · Trot Mode"
            light={GAIT_LIGHT_COLORS.trot}
            matrix={GAIT_TYPE_MATRICES.trot}
            soundLabel="gait-trot"
            soundActive={frame >= 10 && frame <= 36}
          />
        </FadeSlide>
      </div>

      <StoryCaption
        topic="2-Foot Pose Fit & Recovery"
        text="Trotting on two diagonal feet broke our 4-foot pose estimator and stalled after staggered crawls. Fitting the body to grounded feet only, giving crawl and trot separate walk envelopes, and adding auto square-up fixed both."
        durationInFrames={TROT_FRAMES}
      />
    </AbsoluteFill>
  );
}

function OmniManeuverBeat({
  maneuver,
  idx,
}: {
  readonly maneuver: OmniManeuver;
  readonly idx: number;
}) {
  const dirMatrix = getGaitDirectionMatrix(maneuver.command, "trot");

  return (
    <AbsoluteFill>
      <FootageSlot shot={maneuver.overheadShot} />

      <div style={{ position: "absolute", top: 68, left: 68 }}>
        <ChapterTag
          index="05"
          label="Omnidirectional"
          detail={maneuver.title}
          delayFrames={2}
        />
      </div>

      {/* Synchronized 3/4 PIP positioned cleanly above the bottom story caption */}
      <div
        style={{
          position: "absolute",
          right: 68,
          bottom: 164,
          width: 420,
          height: 236,
          borderRadius: THEME.radius.lg,
          overflow: "hidden",
          border: `1px solid ${THEME.colors.borderStrong}`,
          boxShadow: "0 20px 50px rgba(0,0,0,0.55)",
        }}
      >
        <FootageSlot shot={maneuver.pipShot} compact showTimecode={false} />
      </div>

      {/* Bottom-left above caption: real Hub Direction Matrix + progress dots */}
      <div
        style={{
          position: "absolute",
          left: 68,
          bottom: 164,
          display: "flex",
          flexDirection: "column",
          gap: 12,
        }}
      >
        <FadeSlide delayFrames={4} distance={10}>
          <HubEffectsCard
            title={maneuver.vectorLabel}
            light={GAIT_LIGHT_COLORS.trot}
            matrix={dirMatrix}
          />
        </FadeSlide>

        <div style={{ display: "flex", gap: 10 }}>
          {OMNI_MANEUVERS.map((item, dotIdx) => (
            <div
              key={item.overheadShot.id}
              style={{
                height: 6,
                width: dotIdx === idx ? 44 : 14,
                borderRadius: THEME.radius.pill,
                backgroundColor:
                  dotIdx === idx
                    ? THEME.colors.primary
                    : "rgba(255,255,255,0.24)",
              }}
            />
          ))}
        </div>
      </div>
    </AbsoluteFill>
  );
}

export function GaitsScene() {
  const omniStart = CRAWL_FRAMES + TROT_FRAMES;

  return (
    <AbsoluteFill style={{ backgroundColor: THEME.colors.background }}>
      <Sequence from={0} durationInFrames={CRAWL_FRAMES}>
        <CrawlBeat />
      </Sequence>
      <Sequence from={CRAWL_FRAMES} durationInFrames={TROT_FRAMES}>
        <TrotBeat />
      </Sequence>
      {OMNI_MANEUVERS.map((maneuver, idx) => (
        <Sequence
          key={maneuver.overheadShot.id}
          from={omniStart + idx * OMNI_BEAT_FRAMES}
          durationInFrames={OMNI_BEAT_FRAMES}
        >
          <OmniManeuverBeat maneuver={maneuver} idx={idx} />
        </Sequence>
      ))}
      <Sequence from={omniStart} durationInFrames={OMNI_STORY_FRAMES}>
        <StoryCaption
          scrim
          topic="Holonomic Stride"
          text="The same symmetric foothold planner drives sideways strafing and 45° diagonal walking — with damped IMU leveling trim keeping the chassis flat."
          durationInFrames={OMNI_STORY_FRAMES}
        />
      </Sequence>
      <Sequence
        from={omniStart + OMNI_STORY_FRAMES}
        durationInFrames={OMNI_STORY_FRAMES}
      >
        <StoryCaption
          scrim
          topic="Turning & Curves"
          text="Blending yaw rate into the stride gives zero-radius turns in place and smooth curved arcs, while the hub LEDs show live direction and foot contact."
          durationInFrames={OMNI_STORY_FRAMES}
        />
      </Sequence>
    </AbsoluteFill>
  );
}
