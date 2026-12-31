export const VIDEO_CONFIG = {
  fps: 30,
  width: 1920,
  height: 1080,
  transitionFrames: 15,
} as const;

export const seconds = (value: number) => Math.round(value * VIDEO_CONFIG.fps);

export type CameraAngle =
  "front-3/4" | "side" | "overhead" | "straight-front" | "dashboard";

export interface ShotSpec {
  readonly id: string;
  readonly label: string;
  readonly cameraAngle: CameraAngle;
  readonly framingNotes: string;
  /**
   * Relative path inside `public/` (e.g. `"footage/opening-hero.mp4"`).
   * Leave undefined to display the storyboard placeholder slate.
   */
  readonly file?: string;
  /** Trim start in seconds (use this to align clips after your sync clap). */
  readonly startFromSeconds?: number;
  /** Audio volume from 0 to 1 (defaults to 0.35 so motor sounds stay subtle). */
  readonly volume?: number;
}

export const SHOTS = {
  openingHero: {
    id: "01-opening-hero",
    label: "Opening Hero Move",
    cameraAngle: "front-3/4",
    framingNotes:
      "Clean matte grey sweep. Robot rises from neutral into a smooth compound sway or wave.",
  },
  hardwareOverview: {
    id: "02-hardware-overview",
    label: "Physical Robot Overview",
    cameraAngle: "front-3/4",
    framingNotes:
      "Crisp static or slow push-in showing 4 articulated legs, 12 LEGO motors, and 2 hubs.",
  },
  dashboardOverview: {
    id: "03-dashboard-overview",
    label: "Web Dashboard & 3D Twin",
    cameraAngle: "dashboard",
    framingNotes:
      "Dashboard screen capture or live Three.js digital twin rotating to show full assembly.",
  },
  poseTranslatePrimary: {
    id: "04-pose-translate-a",
    label: "3-Axis Translation (Primary)",
    cameraAngle: "front-3/4",
    framingNotes:
      "Robot translates smoothly along X (forward/back), Y (left/right), and Z (up/down) while feet stay planted.",
  },
  poseTranslateSecondary: {
    id: "05-pose-translate-b",
    label: "3-Axis Translation (Overhead / Side)",
    cameraAngle: "overhead",
    framingNotes:
      "Optional second angle making X/Y body shift unmistakable against the floor.",
  },
  poseRotatePrimary: {
    id: "06-pose-rotate-a",
    label: "3-Axis Rotation (Primary)",
    cameraAngle: "front-3/4",
    framingNotes: "Pure roll, pitch, and yaw rotations about the body center.",
  },
  poseRotateSecondary: {
    id: "07-pose-rotate-b",
    label: "3-Axis Rotation (Front / Side)",
    cameraAngle: "straight-front",
    framingNotes:
      "Optional second angle emphasizing symmetrical roll and pitch articulation.",
  },
  poseCompoundHero: {
    id: "08-pose-compound",
    label: "Combined 6-DOF Motion",
    cameraAngle: "front-3/4",
    framingNotes:
      "Simultaneous translation + rotation (e.g. circle sway / look-around) keeping all four feet locked.",
  },
  gamepadLive: {
    id: "09-gamepad-live",
    label: "Live Gamepad Control",
    cameraAngle: "front-3/4",
    framingNotes:
      "Real-time responsive pose & steering adjustments driven from the gamepad.",
  },
  seqPushups: {
    id: "10-seq-pushups",
    label: "Sequence: Push-Ups",
    cameraAngle: "side",
    framingNotes:
      "Side or 3/4 view highlighting full vertical travel and synchronized leg flexion.",
  },
  seqWave: {
    id: "11-seq-wave",
    label: "Sequence: Wave / Handshake",
    cameraAngle: "front-3/4",
    framingNotes:
      "Weight shift onto 3 legs followed by controlled front paw lift and wave.",
  },
  seqWiggle: {
    id: "12-seq-wiggle",
    label: "Sequence: Wiggle",
    cameraAngle: "straight-front",
    framingNotes:
      "Playful lateral hip/body oscillation with hub light and matrix expression.",
  },
  seqStretch: {
    id: "13-seq-stretch",
    label: "Sequence: Stretch",
    cameraAngle: "side",
    framingNotes: "Low front pitch-down stretch into tall recovery posture.",
  },
  gaitCrawlPrimary: {
    id: "14-gait-crawl-a",
    label: "Crawl Gait (Primary)",
    cameraAngle: "side",
    framingNotes:
      "Clear view of single-leg lift order and body weight shifting for static stability.",
  },
  gaitCrawlSecondary: {
    id: "15-gait-crawl-b",
    label: "Crawl Gait (3/4 or Dashboard)",
    cameraAngle: "front-3/4",
    framingNotes:
      "Second camera or stability-polygon visualization synced to the crawl cycle.",
  },
  gaitTrotHero: {
    id: "16-gait-trot",
    label: "Trot Gait",
    cameraAngle: "front-3/4",
    framingNotes:
      "Diagonal leg pairs lifting together at steady cadence across the studio sweep.",
  },
  gaitOmniOverhead: {
    id: "17-gait-omni-overhead",
    label: "Omnidirectional & Turn in Place (Overhead)",
    cameraAngle: "overhead",
    framingNotes:
      "Top-down view over subtle floor markers: forward, strafe, diagonal, and 360° turn in place.",
  },
  gaitOmniPip: {
    id: "18-gait-omni-pip",
    label: "Omnidirectional (3/4 Accent)",
    cameraAngle: "front-3/4",
    framingNotes:
      "Optional corner PIP synchronized with the overhead omnidirectional clip.",
  },
  outroHero: {
    id: "19-outro-hero",
    label: "Closing Hero Move",
    cameraAngle: "front-3/4",
    framingNotes:
      "Robot finishes with a crisp wave or settles smoothly into neutral stance.",
  },
} as const satisfies Record<string, ShotSpec>;

export const SCENE_DURATIONS = {
  opening: seconds(10),
  architecture: seconds(15),
  bodyPose: seconds(25),
  gamepad: seconds(15),
  sequences: seconds(20),
  gaits: seconds(25),
  outro: seconds(13),
} as const;

const SCENE_COUNT = Object.keys(SCENE_DURATIONS).length;

export const TOTAL_DURATION_FRAMES =
  Object.values(SCENE_DURATIONS).reduce((sum, frames) => sum + frames, 0) -
  (SCENE_COUNT - 1) * VIDEO_CONFIG.transitionFrames;
