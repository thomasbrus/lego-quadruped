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
  SplitFrame,
  StoryCaption,
} from "../components/MotionPrimitives";
import { SHOTS, seconds, type ShotSpec } from "../shots";
import { THEME } from "../theme";

interface ScheduledSoundCue {
  readonly fromFrame: number;
  readonly cue: SoundCue;
}

interface SequenceShowcaseBeat {
  readonly primaryShot: ShotSpec;
  readonly secondaryShot: ShotSpec;
  readonly splitRatio: number;
  readonly name: string;
  readonly storyTopic: string;
  readonly storyText: string;
  readonly soundLabel: string;
  readonly sounds: readonly ScheduledSoundCue[];
  readonly hubStateAtFrame: (frame: number) => {
    light: HubLightColor;
    expression: MatrixExpression;
  };
}

const BEAT_DURATION = seconds(6);

// Colors match src/robot/sequence-catalog.ts exactly
const LIGHT_GREEN: HubLightColor = { h: 135, s: 90, v: 90 };
const LIGHT_AMBER: HubLightColor = { h: 36, s: 95, v: 95 };
const LIGHT_CYAN: HubLightColor = { h: 195, s: 85, v: 80 };
const LIGHT_MAGENTA: HubLightColor = { h: 310, s: 85, v: 90 };
const LIGHT_BLUE: HubLightColor = { h: 220, s: 90, v: 90 };

const SEQUENCE_BEATS: readonly SequenceShowcaseBeat[] = [
  {
    primaryShot: SHOTS.seqPushupsSide,
    secondaryShot: SHOTS.seqPushupsFront34,
    splitRatio: 0.54,
    name: "Push-Ups",
    storyTopic: "Telemetry-Driven Steps",
    storyText:
      "Multi-step routines run off live motor telemetry, not blind timers — tracking pending moves so each dip and pitch-up actually settles on real hardware.",
    soundLabel: "dip → lift → done",
    sounds: [
      { fromFrame: 14, cue: "dip" },
      { fromFrame: 56, cue: "lift" },
      { fromFrame: 98, cue: "dip" },
      { fromFrame: 140, cue: "done" },
    ],
    hubStateAtFrame: (frame) => {
      if (frame >= 140) return { light: LIGHT_GREEN, expression: "happy" };
      const isLift = frame >= 56 && frame < 98;
      return {
        light: isLift ? LIGHT_GREEN : LIGHT_AMBER,
        expression: "alert",
      };
    },
  },
  {
    primaryShot: SHOTS.seqWaveFront34,
    secondaryShot: SHOTS.seqWaveFront,
    splitRatio: 0.54,
    name: "Wave",
    storyTopic: "3-Leg Stability",
    storyText:
      "Lifting a paw without tipping meant computing real center of mass from BrickLink part weights, shifting into the three-foot triangle first, and locking the body still while waving.",
    soundLabel: "wave-lift → wave-a → wave-b",
    sounds: [
      { fromFrame: 16, cue: "wave-lift" },
      { fromFrame: 60, cue: "wave-a" },
      { fromFrame: 102, cue: "wave-b" },
      { fromFrame: 142, cue: "wave-a" },
    ],
    hubStateAtFrame: () => ({
      light: LIGHT_GREEN,
      expression: "happy",
    }),
  },
  {
    primaryShot: SHOTS.seqCircleSwayFront34,
    secondaryShot: SHOTS.seqCircleSwayOverhead,
    splitRatio: 0.56,
    name: "Circle Sway",
    storyTopic: "Hub Matrix & Audio",
    storyText:
      "Both hubs face opposite ways on the chassis, so each 5×5 LED matrix rotates its expression by its mounted yaw — paired with step-synced hub speaker cues.",
    soundLabel: "sway-low → mid → high",
    sounds: [
      { fromFrame: 14, cue: "sway-low" },
      { fromFrame: 54, cue: "sway-mid" },
      { fromFrame: 96, cue: "sway-high" },
      { fromFrame: 136, cue: "sway-mid" },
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
    primaryShot: SHOTS.seqStretchSide,
    secondaryShot: SHOTS.seqStretchFront34,
    splitRatio: 0.54,
    name: "Stretch",
    storyTopic: "Safe Stopping",
    storyText:
      "Hitting stop mid-sequence won't leave the robot frozen off-balance — it falls back to the last reachable grounded pose and squares its stance.",
    soundLabel: "stretch-out → yawn",
    sounds: [
      { fromFrame: 16, cue: "stretch-out" },
      { fromFrame: 94, cue: "yawn" },
    ],
    hubStateAtFrame: (frame) => ({
      light: frame < 94 ? LIGHT_CYAN : LIGHT_BLUE,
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

  return (
    <AbsoluteFill>
      <SplitFrame
        left={<FootageSlot shot={beat.primaryShot} />}
        right={<FootageSlot shot={beat.secondaryShot} />}
        ratio={beat.splitRatio}
        paddingBottom={148}
      />

      {beat.sounds.map((scheduled) => (
        <Sequence
          key={`${scheduled.cue}-${scheduled.fromFrame}`}
          from={scheduled.fromFrame}
        >
          <HubSoundCue tones={getSoundCueTones(scheduled.cue)} volume={0.5} />
        </Sequence>
      ))}

      <div style={{ position: "absolute", top: 68, left: 68 }}>
        <ChapterTag
          index="04"
          label="Sequences"
          detail={beat.name}
          delayFrames={idx === 0 ? 6 : 2}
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
        <FadeSlide delayFrames={6} distance={10}>
          <div style={{ display: "flex", gap: 10 }}>
            {SEQUENCE_BEATS.map((item, dotIdx) => (
              <div
                key={item.primaryShot.id}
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
        </FadeSlide>

        <FadeSlide delayFrames={6} distance={10}>
          <HubEffectsCard
            title={`Hub Matrix · ${expression}`}
            light={light}
            matrix={matrix}
            soundLabel={beat.soundLabel}
            soundActive={isSoundActive}
          />
        </FadeSlide>
      </div>

      <StoryCaption
        topic={beat.storyTopic}
        text={beat.storyText}
        durationInFrames={BEAT_DURATION}
      />
    </AbsoluteFill>
  );
}

export function SequencesScene() {
  return (
    <AbsoluteFill style={{ backgroundColor: THEME.colors.background }}>
      {SEQUENCE_BEATS.map((beat, idx) => (
        <Sequence
          key={beat.primaryShot.id}
          from={idx * BEAT_DURATION}
          durationInFrames={BEAT_DURATION}
        >
          <SequenceBeatView beat={beat} idx={idx} />
        </Sequence>
      ))}
    </AbsoluteFill>
  );
}
