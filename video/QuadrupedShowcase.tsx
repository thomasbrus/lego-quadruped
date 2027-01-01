import { AbsoluteFill, Series } from "remotion";
import { z } from "zod";
import {
  BackgroundMusic,
  MUSIC_PRESETS,
  MUSIC_PRESET_IDS,
  type MusicTrackId,
} from "./components/BackgroundMusic";
import { ArchitectureScene } from "./scenes/ArchitectureScene";
import { BodyPoseScene } from "./scenes/BodyPoseScene";
import { GaitsScene } from "./scenes/GaitsScene";
import { GamepadScene } from "./scenes/GamepadScene";
import { OpeningScene } from "./scenes/OpeningScene";
import { OutroScene } from "./scenes/OutroScene";
import { SequencesScene } from "./scenes/SequencesScene";
import { SCENE_DURATIONS } from "./shots";
import { THEME } from "./theme";

export const quadrupedShowcaseSchema = z.object({
  musicPreset: z.enum(MUSIC_PRESET_IDS),
});

export type QuadrupedShowcaseProps = z.infer<typeof quadrupedShowcaseSchema> & {
  readonly musicTrack?: MusicTrackId;
};

export function QuadrupedShowcase({
  musicPreset = "dangerous-into-lock-n-load",
  musicTrack,
}: QuadrupedShowcaseProps) {
  return (
    <AbsoluteFill style={{ backgroundColor: THEME.colors.background }}>
      {musicTrack ? (
        <BackgroundMusic track={musicTrack} />
      ) : (
        <BackgroundMusic cues={MUSIC_PRESETS[musicPreset]} />
      )}
      <Series>
        <Series.Sequence durationInFrames={SCENE_DURATIONS.opening}>
          <OpeningScene />
        </Series.Sequence>

        <Series.Sequence durationInFrames={SCENE_DURATIONS.architecture}>
          <ArchitectureScene />
        </Series.Sequence>

        <Series.Sequence durationInFrames={SCENE_DURATIONS.bodyPose}>
          <BodyPoseScene />
        </Series.Sequence>

        <Series.Sequence durationInFrames={SCENE_DURATIONS.gamepad}>
          <GamepadScene />
        </Series.Sequence>

        <Series.Sequence durationInFrames={SCENE_DURATIONS.sequences}>
          <SequencesScene />
        </Series.Sequence>

        <Series.Sequence durationInFrames={SCENE_DURATIONS.gaits}>
          <GaitsScene />
        </Series.Sequence>

        <Series.Sequence durationInFrames={SCENE_DURATIONS.outro}>
          <OutroScene />
        </Series.Sequence>
      </Series>
    </AbsoluteFill>
  );
}
