import { AbsoluteFill, Sequence } from "remotion";
import { FootageSlot } from "../../components/FootageSlot";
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

export const GAITS_CLIP_DURATION = seconds(34.5);

export function GaitsClip() {
  return (
    <AbsoluteFill style={{ backgroundColor: THEME.colors.background }}>
      <SocialClipSoundtrack
        track="angelplaya-let-them-have-it"
        trimBeforeSeconds={12.5}
      />

      <Sequence from={0} durationInFrames={seconds(7)}>
        <FootageSlot
          shot={SHOTS.gaitCrawlPrimary}
          videoFit="contain"
          previewMinAspect={16 / 9}
        />
      </Sequence>
      <Sequence from={seconds(7)} durationInFrames={seconds(7)}>
        <AbsoluteFill>
          <SocialClipWindow
            style={{
              top: SOCIAL_DUAL_WINDOW_LAYOUT.topY,
              height: SOCIAL_DUAL_WINDOW_LAYOUT.height,
            }}
          >
            <FootageSlot
              shot={SHOTS.gaitTrotOverhead}
              compact
              videoFit="contain"
              previewMinAspect={16 / 9}
            />
            <SocialAngleLabel>OVERHEAD</SocialAngleLabel>
          </SocialClipWindow>
          <SocialClipWindow
            style={{
              top: SOCIAL_DUAL_WINDOW_LAYOUT.bottomY,
              height: SOCIAL_DUAL_WINDOW_LAYOUT.height,
            }}
          >
            <FootageSlot
              shot={SHOTS.gaitTrotSide}
              compact
              videoFit="contain"
              previewMinAspect={16 / 9}
            />
            <SocialAngleLabel>SIDE</SocialAngleLabel>
          </SocialClipWindow>
        </AbsoluteFill>
      </Sequence>
      <Sequence from={seconds(14)} durationInFrames={seconds(5)}>
        <FootageSlot
          shot={SHOTS.gaitStrafeOverhead}
          videoFit="contain"
          previewMinAspect={16 / 9}
        />
      </Sequence>
      <Sequence from={seconds(19)} durationInFrames={seconds(8.5)}>
        <FootageSlot
          shot={SHOTS.gaitTurnInPlace}
          videoFit="contain"
          previewMinAspect={16 / 9}
        />
      </Sequence>
      <Sequence from={seconds(27.5)} durationInFrames={seconds(7)}>
        <FootageSlot
          shot={SHOTS.gaitCurveWalkOff}
          videoFit="contain"
          previewMinAspect={16 / 9}
        />
      </Sequence>

      <SocialClipScrims />
      <SocialClipTitle
        title="Walking & Turning"
        hook={"OMNIDIRECTIONAL\nWALKING."}
        hookVisibleFrames={seconds(3)}
      />

      <Sequence from={0} durationInFrames={seconds(7)}>
        <SocialClipCaption durationInFrames={seconds(7)}>
          One leg at a time<SocialCaptionTerm>crawl</SocialCaptionTerm>
        </SocialClipCaption>
      </Sequence>
      <Sequence from={seconds(7)} durationInFrames={seconds(7)}>
        <SocialClipCaption durationInFrames={seconds(7)}>
          Diagonal legs together<SocialCaptionTerm>trot</SocialCaptionTerm>
        </SocialClipCaption>
      </Sequence>
      <Sequence from={seconds(14)} durationInFrames={seconds(5)}>
        <SocialClipCaption durationInFrames={seconds(5)}>
          Moving sideways without turning
          <SocialCaptionTerm>strafe</SocialCaptionTerm>
        </SocialClipCaption>
      </Sequence>
      <Sequence from={seconds(19)} durationInFrames={seconds(8.5)}>
        <SocialClipCaption durationInFrames={seconds(8.5)}>
          Spinning on the spot
          <SocialCaptionTerm>turn in place</SocialCaptionTerm>
        </SocialClipCaption>
      </Sequence>
      <Sequence from={seconds(27.5)} durationInFrames={seconds(7)}>
        <SocialClipCaption durationInFrames={seconds(7)}>
          Walking while turning
        </SocialClipCaption>
      </Sequence>
    </AbsoluteFill>
  );
}
