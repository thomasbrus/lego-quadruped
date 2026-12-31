import { TransitionSeries, linearTiming } from "@remotion/transitions";
import { fade } from "@remotion/transitions/fade";
import { AbsoluteFill } from "remotion";
import {
  BackgroundMusic,
  type MusicTrackId,
} from "./components/BackgroundMusic";
import { ArchitectureScene } from "./scenes/ArchitectureScene";
import { BodyPoseScene } from "./scenes/BodyPoseScene";
import { GaitsScene } from "./scenes/GaitsScene";
import { GamepadScene } from "./scenes/GamepadScene";
import { OpeningScene } from "./scenes/OpeningScene";
import { OutroScene } from "./scenes/OutroScene";
import { SequencesScene } from "./scenes/SequencesScene";
import { SCENE_DURATIONS, VIDEO_CONFIG } from "./shots";
import { THEME } from "./theme";

const transitionTiming = linearTiming({
  durationInFrames: VIDEO_CONFIG.transitionFrames,
});

export interface QuadrupedShowcaseProps {
  readonly musicTrack?: MusicTrackId;
}

export function QuadrupedShowcase({
  musicTrack = "hxi-lock-n-load",
}: QuadrupedShowcaseProps) {
  return (
    <AbsoluteFill style={{ backgroundColor: THEME.colors.background }}>
      <BackgroundMusic track={musicTrack} />
      <TransitionSeries>
        <TransitionSeries.Sequence durationInFrames={SCENE_DURATIONS.opening}>
          <OpeningScene />
        </TransitionSeries.Sequence>

        <TransitionSeries.Transition
          presentation={fade()}
          timing={transitionTiming}
        />

        <TransitionSeries.Sequence
          durationInFrames={SCENE_DURATIONS.architecture}
        >
          <ArchitectureScene />
        </TransitionSeries.Sequence>

        <TransitionSeries.Transition
          presentation={fade()}
          timing={transitionTiming}
        />

        <TransitionSeries.Sequence durationInFrames={SCENE_DURATIONS.bodyPose}>
          <BodyPoseScene />
        </TransitionSeries.Sequence>

        <TransitionSeries.Transition
          presentation={fade()}
          timing={transitionTiming}
        />

        <TransitionSeries.Sequence durationInFrames={SCENE_DURATIONS.gamepad}>
          <GamepadScene />
        </TransitionSeries.Sequence>

        <TransitionSeries.Transition
          presentation={fade()}
          timing={transitionTiming}
        />

        <TransitionSeries.Sequence durationInFrames={SCENE_DURATIONS.sequences}>
          <SequencesScene />
        </TransitionSeries.Sequence>

        <TransitionSeries.Transition
          presentation={fade()}
          timing={transitionTiming}
        />

        <TransitionSeries.Sequence durationInFrames={SCENE_DURATIONS.gaits}>
          <GaitsScene />
        </TransitionSeries.Sequence>

        <TransitionSeries.Transition
          presentation={fade()}
          timing={transitionTiming}
        />

        <TransitionSeries.Sequence durationInFrames={SCENE_DURATIONS.outro}>
          <OutroScene />
        </TransitionSeries.Sequence>
      </TransitionSeries>
    </AbsoluteFill>
  );
}
