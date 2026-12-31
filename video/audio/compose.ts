import { spawnSync } from "node:child_process";
import { mkdirSync, unlinkSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { midi } from "scribbletune";
import { TOTAL_DURATION_FRAMES, VIDEO_CONFIG } from "../shots";
import { SCRIBBLETUNE_SCORES, type ScoreDefinition } from "./scores";
import { encodeStereoWav, renderTracksToStereoPcm } from "./synth";

function renderScore(score: ScoreDefinition, durationSeconds: number): void {
  const tracks = score.buildTracks();

  const midiDir = resolve("out/midi", score.id);
  mkdirSync(midiDir, { recursive: true });
  for (const track of tracks) {
    midi([...track.clips], resolve(midiDir, `${track.name}.mid`), score.bpm);
  }

  const audioDir = resolve("public/audio");
  mkdirSync(audioDir, { recursive: true });
  const wavPath = resolve(audioDir, `${score.filename}.wav`);
  const mp3Path = resolve(audioDir, `${score.filename}.mp3`);

  const { left, right } = renderTracksToStereoPcm(
    tracks,
    score.bpm,
    durationSeconds
  );
  writeFileSync(wavPath, encodeStereoWav(left, right));

  const encode = spawnSync(
    "ffmpeg",
    [
      "-y",
      "-loglevel",
      "error",
      "-i",
      wavPath,
      "-codec:a",
      "libmp3lame",
      "-b:a",
      "192k",
      mp3Path,
    ],
    { stdio: "inherit" }
  );

  if (encode.status === 0) {
    unlinkSync(wavPath);
    console.log(
      `Generated ${mp3Path} (${durationSeconds.toFixed(1)}s @ ${score.bpm} BPM) — ${score.description}`
    );
  } else {
    console.log(
      `ffmpeg unavailable — kept WAV at ${wavPath} (${durationSeconds.toFixed(1)}s @ ${score.bpm} BPM)`
    );
  }
}

function main(): void {
  const filter = process.argv[2];
  const durationSeconds = TOTAL_DURATION_FRAMES / VIDEO_CONFIG.fps;
  const selected = filter
    ? SCRIBBLETUNE_SCORES.filter(
        (s) => s.id === filter || s.id.endsWith(`-${filter}`)
      )
    : SCRIBBLETUNE_SCORES;

  if (selected.length === 0) {
    const names = SCRIBBLETUNE_SCORES.map((s) => s.id).join(", ");
    console.error(`Unknown score "${filter}". Available: ${names}`);
    process.exit(1);
  }

  for (const score of selected) {
    renderScore(score, durationSeconds);
  }
}

main();
