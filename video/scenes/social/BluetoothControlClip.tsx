import {
  AbsoluteFill,
  Sequence,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import {
  MATRIX_EXPRESSIONS,
  getSoundCueTones,
  type HubLightColor,
  type MatrixExpression,
  type SoundCue,
} from "@/robot";
import {
  COMMAND_ITEMS,
  ControlLoopDataLane,
  TELEMETRY_ITEMS,
  WebBluetoothBadge,
  type ControlLoopDataLaneProps,
} from "../../components/ControlLoopDiagram";
import { FootageSlot } from "../../components/FootageSlot";
import {
  HubEffectsCard,
  createHubIndicators,
} from "../../components/HubEffectsCard";
import { HubSoundCue } from "../../components/HubSoundCue";
import { SHOTS, seconds } from "../../shots";
import { THEME } from "../../theme";
import {
  SOCIAL_DUAL_WINDOW_LAYOUT,
  SocialAngleLabel,
  SocialCaptionTerm,
  SocialClipCaption,
  SocialClipScrims,
  SocialClipSoundtrack,
  SocialClipTitle,
  SocialClipWindow,
} from "./SocialClipPrimitives";

const SEGMENT_DURATION = seconds(10);
const COMMANDS_SEGMENT_START = 0;
const TELEMETRY_SEGMENT_START = SEGMENT_DURATION;
const HUB_FEEDBACK_SEGMENT_START = SEGMENT_DURATION * 2;

export const BLUETOOTH_CONTROL_CLIP_DURATION = SEGMENT_DURATION * 3;

interface HubFeedbackStage {
  readonly fromFrame: number;
  readonly cueFrame: number;
  readonly title: string;
  readonly light: HubLightColor;
  readonly expression: MatrixExpression;
  readonly soundCue: SoundCue;
  readonly soundLabel: string;
}

const HUB_FEEDBACK_STAGES: readonly HubFeedbackStage[] = [
  {
    fromFrame: 0,
    cueFrame: seconds(0.4),
    title: "Hub Feedback · Connected",
    light: { h: 195, s: 85, v: 90 },
    expression: "neutral",
    soundCue: "wave-lift",
    soundLabel: "Hub speaker · Chime",
  },
  {
    fromFrame: seconds(2.5),
    cueFrame: seconds(2.9),
    title: "Hub Feedback · Command",
    light: { h: 36, s: 95, v: 95 },
    expression: "playful",
    soundCue: "handshake-offer",
    soundLabel: "Hub speaker · Command",
  },
  {
    fromFrame: seconds(5),
    cueFrame: seconds(5.4),
    title: "Hub Feedback · Sync",
    light: { h: 310, s: 85, v: 90 },
    expression: "wink",
    soundCue: "nod-confirm",
    soundLabel: "Hub speaker · Confirm",
  },
  {
    fromFrame: seconds(7.5),
    cueFrame: seconds(7.9),
    title: "Hub Feedback · Live",
    light: { h: 135, s: 90, v: 90 },
    expression: "happy",
    soundCue: "done",
    soundLabel: "Hub speaker · Ready",
  },
];

const STAGE_TONES = HUB_FEEDBACK_STAGES.map((stage) => ({
  cueFrame: stage.cueFrame,
  tones: getSoundCueTones(stage.soundCue),
}));

function getHubFeedbackStage(localFrame: number): HubFeedbackStage {
  let active = HUB_FEEDBACK_STAGES[0]!;
  for (const stage of HUB_FEEDBACK_STAGES) {
    if (localFrame >= stage.fromFrame) {
      active = stage;
    }
  }
  return active;
}

function SocialDataLaneStage(
  laneProps: Omit<ControlLoopDataLaneProps, "size">
) {
  return (
    <div
      style={{
        position: "absolute",
        top: SOCIAL_DUAL_WINDOW_LAYOUT.topY,
        left: 48,
        right: 48,
        height: SOCIAL_DUAL_WINDOW_LAYOUT.height,
        zIndex: 3,
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        gap: 24,
        fontFamily: THEME.fontFamily,
      }}
    >
      <WebBluetoothBadge size="social" />
      <ControlLoopDataLane {...laneProps} size="social" />
    </div>
  );
}

function SocialHubFeedbackStage() {
  const localFrame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const stage = getHubFeedbackStage(localFrame);
  const matrix = MATRIX_EXPRESSIONS[stage.expression];
  const soundActive = HUB_FEEDBACK_STAGES.some(
    ({ cueFrame }) =>
      localFrame >= cueFrame && localFrame < cueFrame + seconds(0.9)
  );
  const entrance = spring({
    frame: Math.max(0, localFrame - 4),
    fps,
    config: { damping: 200 },
  });

  return (
    <>
      {STAGE_TONES.map(({ cueFrame, tones }) => (
        <Sequence key={cueFrame} from={cueFrame}>
          <HubSoundCue tones={tones} volume={0.5} />
        </Sequence>
      ))}

      <div
        style={{
          position: "absolute",
          top: SOCIAL_DUAL_WINDOW_LAYOUT.topY,
          left: 48,
          right: 48,
          height: SOCIAL_DUAL_WINDOW_LAYOUT.height,
          zIndex: 3,
          display: "flex",
          alignItems: "center",
          opacity: entrance,
          transform: `translateY(${interpolate(entrance, [0, 1], [12, 0])}px)`,
        }}
      >
        <HubEffectsCard
          title={stage.title}
          light={stage.light}
          matrix={matrix}
          soundLabel={stage.soundLabel}
          soundActive={soundActive}
          size="large"
          style={{ width: "100%", height: 452 }}
        />
      </div>
    </>
  );
}

export function BluetoothControlClip() {
  const frame = useCurrentFrame();
  const activeStage =
    frame >= HUB_FEEDBACK_SEGMENT_START
      ? getHubFeedbackStage(frame - HUB_FEEDBACK_SEGMENT_START)
      : HUB_FEEDBACK_STAGES[0]!;
  const hubIndicators = createHubIndicators({
    frontLight: activeStage.light,
    frontMatrix: MATRIX_EXPRESSIONS[activeStage.expression],
  });

  return (
    <AbsoluteFill style={{ backgroundColor: THEME.colors.background }}>
      <SocialClipSoundtrack
        track="hxi-lock-n-load"
        trimBeforeSeconds={10}
        gain={0.2}
      />

      <Sequence
        from={COMMANDS_SEGMENT_START}
        durationInFrames={SEGMENT_DURATION}
      >
        <SocialDataLaneStage
          direction="right"
          title="Commands"
          accentColor={THEME.colors.primary}
          items={COMMAND_ITEMS}
          delayFrames={4}
        />
      </Sequence>

      <Sequence
        from={TELEMETRY_SEGMENT_START}
        durationInFrames={SEGMENT_DURATION}
      >
        <SocialDataLaneStage
          direction="left"
          title="Telemetry"
          accentColor={THEME.colors.info}
          items={TELEMETRY_ITEMS}
          delayFrames={4}
        />
      </Sequence>

      <Sequence
        from={HUB_FEEDBACK_SEGMENT_START}
        durationInFrames={SEGMENT_DURATION}
      >
        <SocialHubFeedbackStage />
      </Sequence>

      <SocialClipWindow
        style={{
          top: SOCIAL_DUAL_WINDOW_LAYOUT.bottomY,
          height: SOCIAL_DUAL_WINDOW_LAYOUT.height,
        }}
      >
        <FootageSlot
          shot={SHOTS.hardwareOverview}
          compact
          videoFit="contain"
          previewMinAspect={16 / 9}
          previewState={{ hubIndicators }}
        />
        <SocialAngleLabel>PHYSICAL ROBOT</SocialAngleLabel>
      </SocialClipWindow>

      <SocialClipScrims />
      <SocialClipTitle
        title="Bluetooth Control"
        hook={"TWO-WAY\nBLUETOOTH."}
        hookVisibleFrames={seconds(3)}
        hookFontSize={76}
      />

      <Sequence
        from={COMMANDS_SEGMENT_START}
        durationInFrames={SEGMENT_DURATION}
      >
        <SocialClipCaption durationInFrames={SEGMENT_DURATION}>
          Sending motor, light &amp; sound targets
          <SocialCaptionTerm>commands</SocialCaptionTerm>
        </SocialClipCaption>
      </Sequence>
      <Sequence
        from={TELEMETRY_SEGMENT_START}
        durationInFrames={SEGMENT_DURATION}
      >
        <SocialClipCaption durationInFrames={SEGMENT_DURATION}>
          Angles, tilt &amp; battery flowing back
          <SocialCaptionTerm>telemetry</SocialCaptionTerm>
        </SocialClipCaption>
      </Sequence>
      <Sequence
        from={HUB_FEEDBACK_SEGMENT_START}
        durationInFrames={SEGMENT_DURATION}
      >
        <SocialClipCaption durationInFrames={SEGMENT_DURATION}>
          Lights, LED matrix &amp; tones reacting live
        </SocialClipCaption>
      </Sequence>
    </AbsoluteFill>
  );
}
