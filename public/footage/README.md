# Video Footage

Place your recorded camera clips here (e.g. `01-opening-hero.mp4`). Video and audio files in this folder are gitignored so the repository stays lightweight.

To wire a clip into the Remotion storyboard:

1. Record at **30fps** (4K or 1080p landscape) so frames align cleanly with the 30fps YouTube timeline.
2. Drop the clip into `public/footage/`.
3. Open `video/shots.ts` and set `file: "footage/<filename>.mp4"` (plus optional `startFromSeconds` to trim after your sync clap).
