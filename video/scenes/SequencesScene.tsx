import { AbsoluteFill, Sequence, useCurrentFrame } from "remotion";
import {
  MATRIX_EXPRESSIONS,
  getSoundCueTones,
  type HubLightColor,
  type MatrixExpression,
  type SoundCue,
} from "@/robot";
import { FootageSlot } from "../components/FootageSlot";
import { HubEffectsCard } from "../components/HubEffectsCard";
import { HubSoundCue } from "../components/HubSoundCue";
import {
  ChapterTag,
  FadeSlide,
  ShotProgressIndicator,
  StoryCaption,
  TitleSlam,
} from "../components/MotionPrimitives";
import { SHOTS, seconds, type ShotSpec } from "../shots";
import { THEME } from "../theme";

interface ScheduledSoundCue {
  readonly fromFrame: number;
  readonly cue: SoundCue;
}

interface ShotCut {
  readonly shot: ShotSpec;
  readonly fromFrame: number;
  readonly durationInFrames: number;
  readonly flashCut?: boolean;
}

interface SequenceShowcaseBeat {
  readonly id: string;
  readonly cuts: readonly ShotCut[];
  readonly introSlamTitle?: string;
  readonly name: string;
  readonly storyText: string;
  readonly showHubCard?: boolean;
  readonly soundLabel: string;
  readonly sounds: readonly ScheduledSoundCue[];
  readonly hubStateAtFrame: (frame: number) => {
    light: HubLightColor;
    expression: MatrixExpression;
  };
}

const BEAT_DURATION = seconds(8);
const SLAM_FRAMES = 18;

// Colors match src/robot/sequence-catalog.ts exactly
const LIGHT_GREEN: HubLightColor = { h: 135, s: 90, v: 90 };
const LIGHT_AMBER: HubLightColor = { h: 36, s: 95, v: 95 };
const LIGHT_CYAN: HubLightColor = { h: 195, s: 85, v: 80 };
const LIGHT_MAGENTA: HubLightColor = { h: 310, s: 85, v: 90 };
const LIGHT_BLUE: HubLightColor = { h: 220, s: 90, v: 90 };

const SEQUENCE_BEATS: readonly SequenceShowcaseBeat[] = [
  {
    id: "seq-pushups",
    introSlamTitle: "SEQUENCES",
    cuts: [
      {
        shot: SHOTS.seqPushupsSide,
        fromFrame: SLAM_FRAMES,
        durationInFrames: 108,
      },
      {
        shot: SHOTS.seqPushupsFront34,
        fromFrame: SLAM_FRAMES + 108,
        durationInFrames: BEAT_DURATION - SLAM_FRAMES - 108,
      },
    ],
    name: "Push-Ups",
    storyText:
      "Each step waits on live motor telemetry instead of blind timers.",
    soundLabel: "dip → lift → done",
    sounds: [
      { fromFrame: 18, cue: "dip" },
      { fromFrame: 76, cue: "lift" },
      { fromFrame: 134, cue: "dip" },
      { fromFrame: 190, cue: "done" },
    ],
    hubStateAtFrame: (frame) => {
      if (frame >= 190) return { light: LIGHT_GREEN, expression: "happy" };
      const isLift = frame >= 76 && frame < 134;
      return {
        light: isLift ? LIGHT_GREEN : LIGHT_AMBER,
        expression: "alert",
      };
    },
  },
  {
    id: "seq-wave",
    cuts: [
      { shot: SHOTS.seqWaveFront34, fromFrame: 0, durationInFrames: 105 },
      {
        shot: SHOTS.seqWaveFront,
        fromFrame: 105,
        durationInFrames: BEAT_DURATION - 105,
      },
    ],
    name: "Wave",
    storyText:
      "Weight shifts into the three-foot triangle before lifting a paw to wave.",
    soundLabel: "wave-lift → wave-a → wave-b",
    sounds: [
      { fromFrame: 20, cue: "wave-lift" },
      { fromFrame: 80, cue: "wave-a" },
      { fromFrame: 136, cue: "wave-b" },
      { fromFrame: 188, cue: "wave-a" },
    ],
    hubStateAtFrame: () => ({
      light: LIGHT_GREEN,
      expression: "happy",
    }),
  },
  {
    id: "seq-square-sway",
    cuts: [
      { shot: SHOTS.seqSquareSwayFront34, fromFrame: 0, durationInFrames: 96 },
      {
        shot: SHOTS.seqSquareSwayMacroHub,
        fromFrame: 96,
        durationInFrames: 60,
        flashCut: true,
      },
      {
        shot: SHOTS.seqSquareSwayOverhead,
        fromFrame: 156,
        durationInFrames: BEAT_DURATION - 156,
      },
    ],
    name: "Square Sway",
    storyText:
      "Both 5×5 LED matrices auto-rotate to match their mounting, synced with hub audio.",
    showHubCard: true,
    soundLabel: "sway-low → mid → high",
    sounds: [
      { fromFrame: 18, cue: "sway-low" },
      { fromFrame: 72, cue: "sway-mid" },
      { fromFrame: 128, cue: "sway-high" },
      { fromFrame: 182, cue: "sway-mid" },
    ],
    hubStateAtFrame: (frame) => {
      const palette = [
        LIGHT_CYAN,
        LIGHT_MAGENTA,
        LIGHT_AMBER,
        LIGHT_GREEN,
      ] as const;
      const idx = Math.min(3, Math.floor((frame / BEAT_DURATION) * 4));
      return {
        light: palette[idx] ?? LIGHT_CYAN,
        expression: "playful",
      };
    },
  },
  {
    id: "seq-stretch",
    cuts: [
      { shot: SHOTS.seqStretchSide, fromFrame: 0, durationInFrames: 126 },
      {
        shot: SHOTS.seqStretchFront34,
        fromFrame: 126,
        durationInFrames: BEAT_DURATION - 126,
      },
    ],
    name: "Stretch",
    storyText:
      "Stopping mid-sequence falls back to a safe grounded pose and squares up.",
    soundLabel: "stretch-out → yawn",
    sounds: [
      { fromFrame: 22, cue: "stretch-out" },
      { fromFrame: 128, cue: "yawn" },
    ],
    hubStateAtFrame: (frame) => ({
      light: frame < 128 ? LIGHT_CYAN : LIGHT_BLUE,
      expression: "sleepy",
    }),
  },
];

function SequenceBeatView({
  beat,
  idx,
}: {
  readonly beat: SequenceShowcaseBeat;
  readonly idx: number;
}) {
  const frame = useCurrentFrame();
  const { light, expression } = beat.hubStateAtFrame(frame);
  const matrix = MATRIX_EXPRESSIONS[expression];

  const isSoundActive = beat.sounds.some(
    (s) => frame >= s.fromFrame && frame <= s.fromFrame + 24
  );
  const isSlamActive = Boolean(beat.introSlamTitle && frame < SLAM_FRAMES);

  return (
    <AbsoluteFill>
      {beat.introSlamTitle ? (
        <Sequence from={0} durationInFrames={SLAM_FRAMES}>
          <TitleSlam
            eyebrow="Telemetry-Gated Routines"
            title={beat.introSlamTitle}
            fontSize={138}
          />
        </Sequence>
      ) : null}

      {beat.cuts.map((cut) => (
        <Sequence
          key={`${cut.shot.id}-${cut.fromFrame}`}
          from={cut.fromFrame}
          durationInFrames={cut.durationInFrames}
        >
          <FootageSlot shot={cut.shot} flashCut={cut.flashCut} />
        </Sequence>
      ))}

      {beat.sounds.map((scheduled) => (
        <Sequence
          key={`${scheduled.cue}-${scheduled.fromFrame}`}
          from={scheduled.fromFrame}
        >
          <HubSoundCue tones={getSoundCueTones(scheduled.cue)} volume={0.5} />
        </Sequence>
      ))}

      {!isSlamActive ? (
        <>
          <div style={{ position: "absolute", top: 68, left: 68 }}>
            <ChapterTag
              index="04"
              label="Sequences"
              detail={beat.name}
              delayFrames={idx === 0 ? 2 : 2}
            />
          </div>

          <div
            style={{
              position: "absolute",
              left: 68,
              right: 68,
              bottom: 168,
              display: "flex",
              alignItems: "flex-end",
              justifyContent: "space-between",
              fontFamily: THEME.fontFamily,
            }}
          >
            <FadeSlide delayFrames={4} distance={10}>
              <ShotProgressIndicator
                current={idx}
                total={SEQUENCE_BEATS.length}
              />
            </FadeSlide>

            {beat.showHubCard ? (
              <FadeSlide delayFrames={4} distance={10}>
                <HubEffectsCard
                  title={`Hub Matrix · ${expression}`}
                  light={light}
                  matrix={matrix}
                  soundLabel={beat.soundLabel}
                  soundActive={isSoundActive}
                />
              </FadeSlide>
            ) : null}
          </div>

          <StoryCaption
            scrim
            text={beat.storyText}
            durationInFrames={BEAT_DURATION}
          />
        </>
      ) : null}
    </AbsoluteFill>
  );
}

export function SequencesScene() {
  return (
    <AbsoluteFill style={{ backgroundColor: THEME.colors.background }}>
      {SEQUENCE_BEATS.map((beat, idx) => (
        <Sequence
          key={beat.id}
          from={idx * BEAT_DURATION}
          durationInFrames={BEAT_DURATION}
        >
          <SequenceBeatView beat={beat} idx={idx} />
        </Sequence>
      ))}
    </AbsoluteFill>
  );
}
