import { AbsoluteFill, Sequence } from "remotion";
import { FootageSlot } from "../../components/FootageSlot";
import { SHOTS, seconds } from "../../shots";
import { THEME } from "../../theme";
import {
  SocialCaptionTerm,
  SocialClipCaption,
  SocialClipScrims,
  SocialClipSoundtrack,
  SocialClipTitle,
} from "./SocialClipPrimitives";

export const SEQUENCES_CLIP_DURATION = seconds(30);

export function SequencesClip() {
  return (
    <AbsoluteFill style={{ backgroundColor: THEME.colors.background }}>
      <SocialClipSoundtrack
        track="niviro-dancefloor-dreamer"
        trimBeforeSeconds={45}
        gain={0.25}
      />

      <Sequence from={0} durationInFrames={seconds(7.5)}>
        <FootageSlot
          shot={SHOTS.seqPushupsSide}
          videoFit="contain"
          previewMinAspect={16 / 9}
        />
      </Sequence>
      <Sequence from={seconds(7.5)} durationInFrames={seconds(7.5)}>
        <FootageSlot
          shot={SHOTS.seqWaveFront34}
          videoFit="contain"
          previewMinAspect={16 / 9}
        />
      </Sequence>
      <Sequence from={seconds(15)} durationInFrames={seconds(7.5)}>
        <FootageSlot
          shot={SHOTS.seqSquareSwayFront34}
          videoFit="contain"
          previewMinAspect={16 / 9}
        />
      </Sequence>
      <Sequence from={seconds(22.5)} durationInFrames={seconds(7.5)}>
        <FootageSlot
          shot={SHOTS.seqStretchSide}
          videoFit="contain"
          previewMinAspect={16 / 9}
        />
      </Sequence>

      <SocialClipScrims />
      <SocialClipTitle
        title="Motion Sequences"
        hook={"IT DOESN'T\nJUST WALK."}
        hookVisibleFrames={seconds(3)}
      />

      <Sequence from={0} durationInFrames={seconds(7.5)}>
        <SocialClipCaption>
          Dipping down &amp; back up
          <SocialCaptionTerm>push-ups</SocialCaptionTerm>
        </SocialClipCaption>
      </Sequence>
      <Sequence from={seconds(7.5)} durationInFrames={seconds(7.5)}>
        <SocialClipCaption>
          Balancing on three legs<SocialCaptionTerm>wave</SocialCaptionTerm>
        </SocialClipCaption>
      </Sequence>
      <Sequence from={seconds(15)} durationInFrames={seconds(7.5)}>
        <SocialClipCaption>
          Swaying around a square<SocialCaptionTerm>sway</SocialCaptionTerm>
        </SocialClipCaption>
      </Sequence>
      <Sequence from={seconds(22.5)} durationInFrames={seconds(7.5)}>
        <SocialClipCaption>
          Bowing forward &amp; back
          <SocialCaptionTerm>stretch</SocialCaptionTerm>
        </SocialClipCaption>
      </Sequence>
    </AbsoluteFill>
  );
}
