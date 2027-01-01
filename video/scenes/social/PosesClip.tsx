import { AbsoluteFill, Sequence } from "remotion";
import { FootageSlot } from "../../components/FootageSlot";
import {
  POSE_AXIS_PERIOD_SECONDS,
  POSE_TRACK_BPM,
  SHOTS,
  seconds,
  VIDEO_CONFIG,
  type ShotSpec,
} from "../../shots";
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

const POSE_TRACK_TRIM_SECONDS = (20 * 4 * 60) / POSE_TRACK_BPM;
const AXIS_BEAT_FRAMES = POSE_AXIS_PERIOD_SECONDS * VIDEO_CONFIG.fps;

export const POSES_CLIP_DURATION = seconds(30);

const POSE_AXIS_BEATS = [
  {
    id: "translate-x",
    primaryShot: SHOTS.poseTranslateXPrimary,
    secondaryShot: SHOTS.poseTranslateXSide,
    secondaryLabel: "SIDE VIEW",
    caption: "Move forward & back",
    term: "X-axis",
  },
  {
    id: "translate-y",
    primaryShot: SHOTS.poseTranslateYPrimary,
    secondaryShot: SHOTS.poseTranslateYOverhead,
    secondaryLabel: "OVERHEAD",
    caption: "Move left & right",
    term: "Y-axis",
  },
  {
    id: "translate-z",
    primaryShot: SHOTS.poseTranslateZPrimary,
    secondaryShot: SHOTS.poseTranslateZSide,
    secondaryLabel: "SIDE VIEW",
    caption: "Move up & down",
    term: "Z-axis",
  },
  {
    id: "rotate-roll",
    primaryShot: SHOTS.poseRotateRollPrimary,
    secondaryShot: SHOTS.poseRotateRollFront,
    secondaryLabel: "FRONT VIEW",
    caption: "Tilt side to side",
    term: "roll",
  },
  {
    id: "rotate-pitch",
    primaryShot: SHOTS.poseRotatePitchPrimary,
    secondaryShot: SHOTS.poseRotatePitchSide,
    secondaryLabel: "SIDE VIEW",
    caption: "Tilt up & down",
    term: "pitch",
  },
  {
    id: "rotate-yaw",
    primaryShot: SHOTS.poseRotateYawPrimary,
    secondaryShot: SHOTS.poseRotateYawOverhead,
    secondaryLabel: "OVERHEAD",
    caption: "Turn left & right",
    term: "yaw",
  },
] as const;

function axisBeatStartFrame(index: number) {
  return Math.round(index * AXIS_BEAT_FRAMES);
}

function PoseAnglePair({
  primaryShot,
  secondaryShot,
  secondaryLabel,
}: {
  readonly primaryShot: ShotSpec;
  readonly secondaryShot: ShotSpec;
  readonly secondaryLabel: string;
}) {
  return (
    <AbsoluteFill>
      <SocialClipWindow
        style={{
          top: SOCIAL_DUAL_WINDOW_LAYOUT.topY,
          height: SOCIAL_DUAL_WINDOW_LAYOUT.height,
        }}
      >
        <FootageSlot
          shot={primaryShot}
          compact
          videoFit="contain"
          previewMinAspect={16 / 9}
        />
        <SocialAngleLabel>FRONT 3/4</SocialAngleLabel>
      </SocialClipWindow>
      <SocialClipWindow
        style={{
          top: SOCIAL_DUAL_WINDOW_LAYOUT.bottomY,
          height: SOCIAL_DUAL_WINDOW_LAYOUT.height,
        }}
      >
        <FootageSlot
          shot={secondaryShot}
          compact
          videoFit="contain"
          previewMinAspect={16 / 9}
        />
        <SocialAngleLabel>{secondaryLabel}</SocialAngleLabel>
      </SocialClipWindow>
    </AbsoluteFill>
  );
}

export function PosesClip() {
  const compoundStartFrame = axisBeatStartFrame(POSE_AXIS_BEATS.length);

  return (
    <AbsoluteFill style={{ backgroundColor: THEME.colors.background }}>
      <SocialClipSoundtrack
        track="atsmxn-enemies"
        trimBeforeSeconds={POSE_TRACK_TRIM_SECONDS}
        gain={0.2}
      />

      {POSE_AXIS_BEATS.map((beat, index) => {
        const from = axisBeatStartFrame(index);
        const next = axisBeatStartFrame(index + 1);

        return (
          <Sequence key={beat.id} from={from} durationInFrames={next - from}>
            <PoseAnglePair
              primaryShot={beat.primaryShot}
              secondaryShot={beat.secondaryShot}
              secondaryLabel={beat.secondaryLabel}
            />
            <SocialClipCaption durationInFrames={next - from}>
              {beat.caption}
              <SocialCaptionTerm>{beat.term}</SocialCaptionTerm>
            </SocialClipCaption>
          </Sequence>
        );
      })}

      <Sequence
        from={compoundStartFrame}
        durationInFrames={POSES_CLIP_DURATION - compoundStartFrame}
      >
        <PoseAnglePair
          primaryShot={SHOTS.poseCompoundHero}
          secondaryShot={SHOTS.poseCompoundOverhead}
          secondaryLabel="OVERHEAD"
        />
        <SocialClipCaption
          durationInFrames={POSES_CLIP_DURATION - compoundStartFrame}
        >
          Combining all movements
        </SocialClipCaption>
      </Sequence>

      <SocialClipScrims />
      <SocialClipTitle
        title="6-DOF Body Pose"
        hook={"SIX AXES.\nONE AT A TIME."}
        hookVisibleFrames={seconds(3)}
        hookFontSize={74}
      />
    </AbsoluteFill>
  );
}
