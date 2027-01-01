import "@fontsource-variable/inter";
import "./styles.css";
import { Composition, Folder } from "remotion";
import {
  QuadrupedShowcase,
  quadrupedShowcaseSchema,
} from "./QuadrupedShowcase";
import { ArchitectureScene } from "./scenes/ArchitectureScene";
import { BodyPoseScene } from "./scenes/BodyPoseScene";
import { GaitsScene } from "./scenes/GaitsScene";
import { GamepadScene } from "./scenes/GamepadScene";
import { OpeningScene } from "./scenes/OpeningScene";
import { OutroScene } from "./scenes/OutroScene";
import { SequencesScene } from "./scenes/SequencesScene";
import { SCENE_DURATIONS, TOTAL_DURATION_FRAMES, VIDEO_CONFIG } from "./shots";

export function RemotionRoot() {
  return (
    <>
      <Composition
        id="QuadrupedShowcase"
        component={QuadrupedShowcase}
        schema={quadrupedShowcaseSchema}
        defaultProps={{ musicPreset: "dangerous-into-fly-high" as const }}
        durationInFrames={TOTAL_DURATION_FRAMES}
        fps={VIDEO_CONFIG.fps}
        width={VIDEO_CONFIG.width}
        height={VIDEO_CONFIG.height}
      />

      <Folder name="Scenes">
        <Composition
          id="01-Opening"
          component={OpeningScene}
          durationInFrames={SCENE_DURATIONS.opening}
          fps={VIDEO_CONFIG.fps}
          width={VIDEO_CONFIG.width}
          height={VIDEO_CONFIG.height}
        />
        <Composition
          id="02-Architecture"
          component={ArchitectureScene}
          durationInFrames={SCENE_DURATIONS.architecture}
          fps={VIDEO_CONFIG.fps}
          width={VIDEO_CONFIG.width}
          height={VIDEO_CONFIG.height}
        />
        <Composition
          id="03-BodyPose"
          component={BodyPoseScene}
          durationInFrames={SCENE_DURATIONS.bodyPose}
          fps={VIDEO_CONFIG.fps}
          width={VIDEO_CONFIG.width}
          height={VIDEO_CONFIG.height}
        />
        <Composition
          id="04-Gamepad"
          component={GamepadScene}
          durationInFrames={SCENE_DURATIONS.gamepad}
          fps={VIDEO_CONFIG.fps}
          width={VIDEO_CONFIG.width}
          height={VIDEO_CONFIG.height}
        />
        <Composition
          id="05-Sequences"
          component={SequencesScene}
          durationInFrames={SCENE_DURATIONS.sequences}
          fps={VIDEO_CONFIG.fps}
          width={VIDEO_CONFIG.width}
          height={VIDEO_CONFIG.height}
        />
        <Composition
          id="06-Gaits"
          component={GaitsScene}
          durationInFrames={SCENE_DURATIONS.gaits}
          fps={VIDEO_CONFIG.fps}
          width={VIDEO_CONFIG.width}
          height={VIDEO_CONFIG.height}
        />
        <Composition
          id="07-Outro"
          component={OutroScene}
          durationInFrames={SCENE_DURATIONS.outro}
          fps={VIDEO_CONFIG.fps}
          width={VIDEO_CONFIG.width}
          height={VIDEO_CONFIG.height}
        />
      </Folder>
    </>
  );
}
