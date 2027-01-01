# Video Footage & Telemetry

Place your recorded camera clips and telemetry JSON takes here (e.g. `04-pose-translate-a.mp4` and `04-pose-translate-a.json`). Media and telemetry files in this folder are gitignored so the repository stays lightweight.

## Wiring Camera Clips

1. Record at **30fps** (4K or 1080p landscape, fixed frame rate) so frames align cleanly with the 30fps Remotion timeline.
2. Drop the clip into `public/footage/`.
3. Open `video/shots.ts` and set `file: "footage/<filename>.mp4"` (plus optional `startFromSeconds` to trim to your sync point).

## Social Clips

The five vertical compositions under **Social-Clips** render at 1080x1920 and 30fps, each with its own soundtrack. Their video slots preserve the full source frame; portrait footage fills more of the screen, while landscape footage will have letterboxing. In the gait clip, use the two trot offsets to line up the overhead and side recordings. In the calibration clip, pair the setup wizard screen recording (`setupCalibrationApp`) above the physical robot recording (`setupCalibration`). Set each shot's `file` and `startFromSeconds` in `video/shots.ts` when the footage is ready.

The pose clip pairs a front 3/4 view above with a motion-specific angle below. Record separate X, Y, and Z translations, then roll, pitch, and yaw, followed by one combined pose. Configure each paired shot's `file` and `startFromSeconds` to sync the two angles. Its soundtrack uses a beat-aligned excerpt from `ATSMXN, XTOM - Enemies`; include the [NCS credit](https://ncs.io/Enemies) in the post description.

## Syncing the 3D Digital Twin with Real Footage

For scenes that pair real footage with `DigitalTwinView` (Body Pose, Gamepad, and Crawl Gait):

1. Start your camera(s) recording at **30fps**.
2. In the web dashboard (Hardware mode), click the **Record take** button (red dot in the top-right viewport toolbar).
3. Click **Sync** — both hubs flash bright white and play a short beep while logging an exact `syncMarksMs` timestamp in the recording.
4. Perform the robot move (body pose, gamepad teleop, or crawl gait).
5. Click **Save take** to download `quadruped-take-<timestamp>.json`, and drop it into `public/footage/`.
6. In `video/shots.ts`, configure both the camera clip and the telemetry file on the shot:
   ```ts
   poseTranslatePrimary: {
     id: "04-pose-translate-a",
     // ...
     file: "footage/04-pose-translate-a.mp4",
     startFromSeconds: 3.4, // frame where the hub LEDs flash + desired lead-in
     telemetryFile: "footage/04-pose-translate-a.json",
     telemetryOffsetSeconds: 0, // relative to the sync flash (add lead-in if you trimmed past the flash)
   },
   ```
   By default, telemetry playback anchors `t = 0` to `syncMarksMs[0]` (the hub flash). If you trim the video `N` seconds *after* the flash, set `telemetryOffsetSeconds: N` so the 3D twin and HUD overlays stay locked frame-for-frame to the physical robot.
