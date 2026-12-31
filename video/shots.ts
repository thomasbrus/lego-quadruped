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
  /**
   * Optional recorded telemetry JSON inside `public/` (e.g. `"footage/04-pose-translate.json"`).
   * When set, paired DigitalTwinView and HUD overlays replay real recorded motor telemetry.
   */
  readonly telemetryFile?: string;
  /**
   * Offset in seconds relative to the recording's sync mark (or start if no sync mark exists).
   * Use this to match the clip's `startFromSeconds` offset after the hub sync flash.
   */
  readonly telemetryOffsetSeconds?: number;
  /** Which sync mark in `syncMarksMs` to anchor to (defaults to 0; set null to anchor to t=0). */
  readonly telemetrySyncMarkIndex?: number | null;
}

export const SHOTS = {
  openingHero: {
    id: "01-opening-hero",
    label: "Opening Hero Move",
    cameraAngle: "front-3/4",
    framingNotes:
      "Clean matte grey sweep. Robot wakes up into a smooth look-around or compound sway.",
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
      "Dashboard screen capture or live Three.js digital twin turning in place from a fixed camera to show the full assembly.",
  },
  setupCalibration: {
    id: "03b-setup-calibration",
    label: "Guided Setup & Calibration",
    cameraAngle: "dashboard",
    framingNotes:
      "Dashboard /setup wizard or split footage with robot on its back: zeroing the hips, stall-homing leg sliders against their stops, returning to neutral, and zeroing the IMU.",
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
      "Simultaneous translation + rotation keeping all four feet locked.",
  },
  gamepadLive: {
    id: "09-gamepad-live",
    label: "Live Gamepad Control",
    cameraAngle: "front-3/4",
    framingNotes:
      "Real-time responsive pose & steering adjustments driven from the gamepad.",
  },
  seqPushupsSide: {
    id: "10a-seq-pushups-side",
    label: "Push-Ups (Side)",
    cameraAngle: "side",
    framingNotes:
      "Side profile showcasing full vertical dip to min height and -5.2° pitch-up lift.",
  },
  seqPushupsFront34: {
    id: "10b-seq-pushups-front34",
    label: "Push-Ups (Front 3/4)",
    cameraAngle: "front-3/4",
    framingNotes:
      "Simultaneous 3/4 view showing full stance symmetry and amber ↔ green hub light transitions.",
  },
  seqWaveFront34: {
    id: "11a-seq-wave-front34",
    label: "Wave (Front 3/4)",
    cameraAngle: "front-3/4",
    framingNotes:
      "Shows weight shift onto 3 legs and full max-height paw lift.",
  },
  seqWaveFront: {
    id: "11b-seq-wave-front",
    label: "Wave (Straight Front)",
    cameraAngle: "straight-front",
    framingNotes:
      "Simultaneous front view making the wide side-to-side paw wave unmistakably clear.",
  },
  seqCircleSwayFront34: {
    id: "12a-seq-circle-sway-front34",
    label: "Circle Sway (Front 3/4)",
    cameraAngle: "front-3/4",
    framingNotes:
      "Continuous 4-quadrant orbital sway combining X/Y shift with roll/pitch and 4-color hub LEDs.",
  },
  seqCircleSwayOverhead: {
    id: "12b-seq-circle-sway-overhead",
    label: "Circle Sway (Overhead)",
    cameraAngle: "overhead",
    framingNotes:
      "Simultaneous overhead view showing the clean circular body trajectory above planted feet.",
  },
  seqStretchSide: {
    id: "13a-seq-stretch-side",
    label: "Stretch (Side)",
    cameraAngle: "side",
    framingNotes:
      "Side profile highlighting the dramatic +5° forward stretch into -5° backward arch.",
  },
  seqStretchFront34: {
    id: "13b-seq-stretch-front34",
    label: "Stretch (Front 3/4)",
    cameraAngle: "front-3/4",
    framingNotes:
      "Simultaneous 3/4 view showing the dog-like posture and cyan → blue hub lighting.",
  },
  gaitCrawlPrimary: {
    id: "14-gait-crawl-a",
    label: "Crawl Gait (Side)",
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
  gaitSquareUp: {
    id: "15b-gait-square-up",
    label: "Stance Recovery (Square-Up)",
    cameraAngle: "front-3/4",
    framingNotes:
      "Robot starts in an arbitrary staggered stance and squares up one statically stable leg at a time into the neutral standing rectangle.",
  },
  gaitTrotPrimary: {
    id: "16a-gait-trot-front34",
    label: "Trot Gait (Front 3/4)",
    cameraAngle: "front-3/4",
    framingNotes:
      "Diagonal leg pairs lifting together at steady cadence across the studio sweep.",
  },
  gaitTrotSide: {
    id: "16b-gait-trot-side",
    label: "Trot Gait (Side)",
    cameraAngle: "side",
    framingNotes:
      "Simultaneous side view showing stride length, foot clearance, and level body posture.",
  },
  gaitStrafeOverhead: {
    id: "17a-gait-strafe-overhead",
    label: "Sideways Strafe (Overhead)",
    cameraAngle: "overhead",
    framingNotes:
      "Top-down view over subtle floor markers showing pure lateral (vy) crab-walking.",
  },
  gaitStrafePip: {
    id: "17b-gait-strafe-front34",
    label: "Sideways Strafe (3/4 PIP)",
    cameraAngle: "front-3/4",
    framingNotes:
      "Simultaneous 3/4 view showing hip abduction/adduction during lateral strafing.",
  },
  gaitDiagonalOverhead: {
    id: "18a-gait-diagonal-overhead",
    label: "Diagonal Walking (Overhead)",
    cameraAngle: "overhead",
    framingNotes:
      "Top-down view showing clean 45° diagonal translation (vx + vy) without body rotation.",
  },
  gaitDiagonalPip: {
    id: "18b-gait-diagonal-front34",
    label: "Diagonal Walking (3/4 PIP)",
    cameraAngle: "front-3/4",
    framingNotes:
      "Simultaneous 3/4 view synchronized with the overhead diagonal walk.",
  },
  gaitTurnOverhead: {
    id: "19a-gait-turn-overhead",
    label: "Turn in Place (Overhead)",
    cameraAngle: "overhead",
    framingNotes:
      "Top-down view showing a clean 360° pivot around the body center (pure yawRate).",
  },
  gaitTurnPip: {
    id: "19b-gait-turn-front34",
    label: "Turn in Place (3/4 PIP)",
    cameraAngle: "front-3/4",
    framingNotes:
      "Simultaneous 3/4 view showing coordinated yaw stepping in place.",
  },
  gaitCurveOverhead: {
    id: "20a-gait-curve-overhead",
    label: "Walking While Turning (Overhead)",
    cameraAngle: "overhead",
    framingNotes:
      "Top-down view showing simultaneous translation and yaw rotation (vx + vy + yawRate) along a smooth arc.",
  },
  gaitCurvePip: {
    id: "20b-gait-curve-front34",
    label: "Walking While Turning (3/4 PIP)",
    cameraAngle: "front-3/4",
    framingNotes:
      "Simultaneous 3/4 view capturing full holonomic curved locomotion.",
  },
  outroHero: {
    id: "21-outro-hero",
    label: "Closing Hero Move (Handshake)",
    cameraAngle: "front-3/4",
    framingNotes:
      "Robot offers a friendly handshake (or wave) and settles smoothly into neutral stance.",
  },
} as const satisfies Record<string, ShotSpec>;

export const SCENE_ORDER = [
  "opening",
  "architecture",
  "bodyPose",
  "gamepad",
  "sequences",
  "gaits",
  "outro",
] as const;

export type SceneId = (typeof SCENE_ORDER)[number];

export const SCENE_DURATIONS: Readonly<Record<SceneId, number>> = {
  opening: seconds(10),
  architecture: seconds(26),
  bodyPose: seconds(26),
  gamepad: seconds(14),
  sequences: seconds(24),
  gaits: seconds(40),
  outro: seconds(14),
};

function computeSceneStartFrames(): Readonly<Record<SceneId, number>> {
  const starts = {} as Record<SceneId, number>;
  let cursor = 0;
  for (const id of SCENE_ORDER) {
    starts[id] = cursor;
    cursor += SCENE_DURATIONS[id] - VIDEO_CONFIG.transitionFrames;
  }
  return starts;
}

export const SCENE_START_FRAMES = computeSceneStartFrames();

export const TOTAL_DURATION_FRAMES =
  Object.values(SCENE_DURATIONS).reduce((sum, frames) => sum + frames, 0) -
  (SCENE_ORDER.length - 1) * VIDEO_CONFIG.transitionFrames;
