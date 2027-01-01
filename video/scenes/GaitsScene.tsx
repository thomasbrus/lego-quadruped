import { AbsoluteFill, Sequence, useCurrentFrame } from "remotion";
import { DEFAULT_ROBOT_CONFIG } from "@/assembly";
import {
  CALIBRATION_SUCCESS_LIGHT_COLOR,
  GAIT_LIGHT_COLORS,
  GAIT_STOPPING_LIGHT_COLOR,
  GAIT_TYPE_MATRICES,
  LEG_IDS,
  STANCE_SQUARE_TOLERANCE_STUDS,
  analyzeStanceSquareness,
  createGroundedFeetExcept,
  getFootContactMatrix,
  getGaitSoundCueTones,
  type LegId,
  type StanceSquareAnalysis,
  type Vec3,
} from "@/robot";
import { DigitalTwinView } from "../components/DigitalTwinView";
import { FootageSlot } from "../components/FootageSlot";
import { createHubIndicators } from "../components/HubEffectsCard";
import { HubSoundCue } from "../components/HubSoundCue";
import {
  BlackoutHit,
  ChapterTag,
  FadeSlide,
  ShotProgressIndicator,
  SplitFrame,
  StoryCaption,
  TitleSlam,
  WidescreenBars,
} from "../components/MotionPrimitives";
import {
  SQUARE_UP_SETTLED_PROGRESS,
  sampleSquareUpSimulation,
} from "../components/squareUpSimulation";
import { useTelemetryFrame } from "../components/useTelemetryFrame";
import { SHOTS, seconds, type ShotSpec } from "../shots";
import { THEME } from "../theme";

const CRAWL_FRAMES = seconds(10);
const SQUARE_UP_FRAMES = seconds(10);
const TROT_FRAMES = seconds(8);
const OMNI_BEAT_FRAMES = seconds(8);
const OMNI_SLAM_FRAMES = 16;

const CRAWL_START_TONES = getGaitSoundCueTones("gait-crawl");
const SQUARE_UP_SETTLED_TONES = getGaitSoundCueTones("gait-settled");
const TROT_START_TONES = getGaitSoundCueTones("gait-trot");

interface OmniManeuver {
  readonly shot: ShotSpec;
  readonly title: string;
  readonly vectorLabel: string;
  readonly storyText: string;
}

const OMNI_MANEUVERS: readonly OmniManeuver[] = [
  {
    shot: SHOTS.gaitStrafeOverhead,
    title: "Sideways Strafe",
    vectorLabel: "VX 0.0 · VY -1.0 · YAW 0°/s",
    storyText:
      "The same foothold planner drives pure sideways strafing without turning the body.",
  },
  {
    shot: SHOTS.gaitCurveOverhead,
    title: "Walking While Turning",
    vectorLabel: "VX +0.6 · VY -0.4 · YAW +0.8",
    storyText:
      "Blending translation with yaw rate unlocks smooth curved holonomic arcs.",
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
        left={
          <FootageSlot
            shot={SHOTS.gaitCrawlPrimary}
            previewState={{
              solution: telemetry?.solution,
              groundedFeet: telemetry ? groundedFeet : undefined,
              poseOffset: {
                x: -0.6,
                y: -shiftPhase * 1.9,
                z: 0.4,
              },
              footLift: {
                legId: liftLeg,
                liftZ,
                offsetX: liftZ * 0.45,
              },
              hubIndicators,
            }}
          />
        }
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

      <StoryCaption
        text="The body shifts into each three-foot support triangle while gliding forward mid-swing."
        durationInFrames={CRAWL_FRAMES}
      />
    </AbsoluteFill>
  );
}

function StanceSquarenessCard({
  analysis,
  activeLeg,
}: {
  readonly analysis: StanceSquareAnalysis;
  readonly activeLeg: LegId | null;
}) {
  const maxBarStuds = 2.0;

  return (
    <div
      style={{
        backgroundColor: THEME.colors.scrim,
        border: `1px solid ${THEME.colors.border}`,
        borderRadius: THEME.radius.lg,
        padding: "16px 20px",
        fontFamily: THEME.fontFamily,
        display: "flex",
        flexDirection: "column",
        gap: 10,
        minWidth: 320,
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 12,
        }}
      >
        <span
          style={{
            fontFamily: THEME.monoFamily,
            fontSize: 13,
            fontWeight: 600,
            letterSpacing: "0.1em",
            textTransform: "uppercase",
            color: THEME.colors.mutedForeground,
          }}
        >
          Stance Squareness
        </span>
        <span
          style={{
            fontFamily: THEME.monoFamily,
            fontSize: 11,
            fontWeight: 600,
            letterSpacing: "0.08em",
            textTransform: "uppercase",
            color: analysis.isSquare
              ? THEME.colors.success
              : THEME.colors.primary,
            backgroundColor: analysis.isSquare
              ? "rgba(52, 211, 153, 0.14)"
              : THEME.colors.primarySoft,
            border: `1px solid ${
              analysis.isSquare
                ? "rgba(52, 211, 153, 0.35)"
                : THEME.colors.primaryBorder
            }`,
            borderRadius: THEME.radius.pill,
            padding: "3px 9px",
          }}
        >
          {analysis.isSquare ? "Squared" : "Recovering"}
        </span>
      </div>

      {LEG_IDS.map((legId) => {
        const errorStuds = analysis.errorsByLeg[legId];
        const isLegSquare = errorStuds <= STANCE_SQUARE_TOLERANCE_STUDS;
        const isStepping = activeLeg === legId;
        const fillPct = Math.min(100, (errorStuds / maxBarStuds) * 100);

        return (
          <div
            key={legId}
            style={{
              display: "flex",
              alignItems: "center",
              gap: 12,
            }}
          >
            <span
              style={{
                width: 34,
                fontFamily: THEME.monoFamily,
                fontSize: 13,
                fontWeight: 600,
                color: isStepping
                  ? THEME.colors.primary
                  : isLegSquare
                    ? THEME.colors.success
                    : THEME.colors.foreground,
              }}
            >
              {legId}
            </span>
            <div
              style={{
                flex: 1,
                height: 6,
                borderRadius: THEME.radius.pill,
                backgroundColor: "rgba(255,255,255,0.12)",
                position: "relative",
                overflow: "hidden",
              }}
            >
              <div
                style={{
                  position: "absolute",
                  left: 0,
                  width: `${fillPct}%`,
                  top: 0,
                  bottom: 0,
                  borderRadius: THEME.radius.pill,
                  backgroundColor: isLegSquare
                    ? THEME.colors.success
                    : isStepping
                      ? THEME.colors.primary
                      : THEME.colors.info,
                }}
              />
            </div>
            <span
              style={{
                width: 78,
                textAlign: "right",
                fontFamily: THEME.monoFamily,
                fontSize: 13,
                color: isLegSquare
                  ? THEME.colors.success
                  : THEME.colors.foreground,
              }}
            >
              {errorStuds.toFixed(2)} st
            </span>
          </div>
        );
      })}
    </div>
  );
}

function SquareUpBeat() {
  const frame = useCurrentFrame();
  const telemetry = useTelemetryFrame(SHOTS.gaitSquareUp);
  const progress = Math.min(1, frame / Math.max(1, SQUARE_UP_FRAMES - 1));
  const sim = telemetry ? null : sampleSquareUpSimulation(progress);

  const solution = telemetry ? telemetry.solution : sim!.solution;
  const groundedFeet = telemetry
    ? telemetry.frame.groundedFeet
    : sim!.groundedFeet;

  const worldFeet: Record<LegId, Vec3> = {
    FL: solution.legs.FL.achievedFootWorld,
    FR: solution.legs.FR.achievedFootWorld,
    RL: solution.legs.RL.achievedFootWorld,
    RR: solution.legs.RR.achievedFootWorld,
  };
  const squareness = analyzeStanceSquareness(DEFAULT_ROBOT_CONFIG, worldFeet);

  const activeLeg = telemetry
    ? (LEG_IDS.find((id) => !groundedFeet[id]) ?? null)
    : sim!.activeLeg;

  const contactMatrix = getFootContactMatrix(groundedFeet);
  const hubLight = squareness.isSquare
    ? CALIBRATION_SUCCESS_LIGHT_COLOR
    : GAIT_STOPPING_LIGHT_COLOR;
  const hubIndicators =
    telemetry?.frame.hubs ??
    createHubIndicators({
      frontLight: hubLight,
      rearLight: hubLight,
      frontMatrix: GAIT_TYPE_MATRICES.crawl,
      rearMatrix: contactMatrix,
    });

  const settledCueFrame = Math.round(
    SQUARE_UP_SETTLED_PROGRESS * SQUARE_UP_FRAMES
  );

  return (
    <AbsoluteFill>
      <Sequence from={settledCueFrame}>
        <HubSoundCue tones={SQUARE_UP_SETTLED_TONES} volume={0.45} />
      </Sequence>

      <SplitFrame
        left={
          <FootageSlot
            shot={SHOTS.gaitSquareUp}
            previewState={{
              solution,
              groundedFeet,
              hubIndicators,
            }}
          />
        }
        right={
          <DigitalTwinView
            solution={solution}
            groundedFeet={groundedFeet}
            hubIndicators={hubIndicators}
            orbitAngleRad={-Math.PI * 0.25}
            cameraRadius={96}
            cameraHeight={54}
            zoom={1.06}
            showStability
            badge={
              squareness.isSquare ? "Neutral Stance" : "Square-Up Recovery"
            }
          />
        }
        ratio={0.56}
        paddingBottom={148}
      />

      <div style={{ position: "absolute", top: 68, left: 68 }}>
        <ChapterTag
          index="05"
          label="Walking & Gaits"
          detail="Square-Up"
          delayFrames={2}
        />
      </div>

      <div style={{ position: "absolute", bottom: 168, left: 68 }}>
        <FadeSlide delayFrames={4} distance={10}>
          <StanceSquarenessCard analysis={squareness} activeLeg={activeLeg} />
        </FadeSlide>
      </div>

      <StoryCaption
        text="Auto square-up fits the nearest neutral stance and steps staggered legs home one by one."
        durationInFrames={SQUARE_UP_FRAMES}
      />
    </AbsoluteFill>
  );
}

function TrotBeat() {
  return (
    <AbsoluteFill style={{ backgroundColor: "#000000" }}>
      <Sequence from={21}>
        <HubSoundCue tones={TROT_START_TONES} volume={0.45} />
      </Sequence>

      {/* Drop climax: blackout vacuum -> TROT slam -> rapid multi-world burst -> hero hold */}
      <Sequence from={0} durationInFrames={3}>
        <BlackoutHit />
      </Sequence>

      <Sequence from={3} durationInFrames={18}>
        <TitleSlam
          eyebrow="Diagonal Gait"
          title="TROT"
          accent="primary"
          fontSize={172}
        />
      </Sequence>

      <Sequence from={21} durationInFrames={45}>
        <FootageSlot shot={SHOTS.gaitTrotLowHero} flashCut />
        <WidescreenBars />
      </Sequence>

      <Sequence from={66} durationInFrames={36}>
        <FootageSlot shot={SHOTS.gaitTrotSide} flashCut />
        <WidescreenBars />
      </Sequence>

      <Sequence from={102} durationInFrames={27}>
        <FootageSlot shot={SHOTS.gaitTrotMacroLeg} flashCut />
        <WidescreenBars />
      </Sequence>

      <Sequence from={129} durationInFrames={33}>
        <FootageSlot shot={SHOTS.gaitTrotBwHero} flashCut />
        <WidescreenBars />
      </Sequence>

      <Sequence from={162} durationInFrames={TROT_FRAMES - 162}>
        <FootageSlot shot={SHOTS.gaitTrotPrimary} />

        <div style={{ position: "absolute", top: 68, left: 68 }}>
          <ChapterTag
            index="05"
            label="Walking & Gaits"
            detail="Trot"
            delayFrames={2}
          />
        </div>

        <StoryCaption
          scrim
          text="Diagonal leg pairs lift together with a dedicated trot envelope and 2-foot pose fit."
          durationInFrames={TROT_FRAMES - 162}
        />
      </Sequence>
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
  const frame = useCurrentFrame();
  const hasSlam = idx === 0;
  const isSlamActive = hasSlam && frame < OMNI_SLAM_FRAMES;

  return (
    <AbsoluteFill>
      {hasSlam ? (
        <Sequence from={0} durationInFrames={OMNI_SLAM_FRAMES}>
          <TitleSlam eyebrow="Holonomic Planner" title="OMNI" fontSize={164} />
        </Sequence>
      ) : null}

      <Sequence
        from={hasSlam ? OMNI_SLAM_FRAMES : 0}
        durationInFrames={
          hasSlam ? OMNI_BEAT_FRAMES - OMNI_SLAM_FRAMES : OMNI_BEAT_FRAMES
        }
      >
        <FootageSlot shot={maneuver.shot} />
      </Sequence>

      {!isSlamActive ? (
        <>
          <div style={{ position: "absolute", top: 68, left: 68 }}>
            <ChapterTag
              index="05"
              label="Omnidirectional"
              detail={maneuver.title}
              delayFrames={2}
            />
          </div>

          <div
            style={{
              position: "absolute",
              left: 68,
              bottom: 164,
              display: "flex",
              flexDirection: "column",
              alignItems: "flex-start",
              gap: 12,
            }}
          >
            <FadeSlide delayFrames={4} distance={10}>
              <div
                style={{
                  display: "inline-flex",
                  fontFamily: THEME.monoFamily,
                  fontSize: 13,
                  fontWeight: 600,
                  letterSpacing: "0.08em",
                  color: THEME.colors.foreground,
                  backgroundColor: THEME.colors.scrim,
                  border: `1px solid ${THEME.colors.border}`,
                  borderRadius: THEME.radius.pill,
                  padding: "6px 14px",
                }}
              >
                {maneuver.vectorLabel}
              </div>
            </FadeSlide>

            <FadeSlide delayFrames={6} distance={10}>
              <ShotProgressIndicator
                current={idx}
                total={OMNI_MANEUVERS.length}
              />
            </FadeSlide>
          </div>

          <StoryCaption
            scrim
            text={maneuver.storyText}
            durationInFrames={OMNI_BEAT_FRAMES}
          />
        </>
      ) : null}
    </AbsoluteFill>
  );
}

export function GaitsScene() {
  const squareUpStart = CRAWL_FRAMES;
  const trotStart = squareUpStart + SQUARE_UP_FRAMES;
  const omniStart = trotStart + TROT_FRAMES;

  return (
    <AbsoluteFill style={{ backgroundColor: THEME.colors.background }}>
      <Sequence from={0} durationInFrames={CRAWL_FRAMES}>
        <CrawlBeat />
      </Sequence>
      <Sequence from={squareUpStart} durationInFrames={SQUARE_UP_FRAMES}>
        <SquareUpBeat />
      </Sequence>
      <Sequence from={trotStart} durationInFrames={TROT_FRAMES}>
        <TrotBeat />
      </Sequence>
      {OMNI_MANEUVERS.map((maneuver, idx) => (
        <Sequence
          key={maneuver.shot.id}
          from={omniStart + idx * OMNI_BEAT_FRAMES}
          durationInFrames={OMNI_BEAT_FRAMES}
        >
          <OmniManeuverBeat maneuver={maneuver} idx={idx} />
        </Sequence>
      ))}
    </AbsoluteFill>
  );
}
