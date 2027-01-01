export const VIDEO_CONFIG = {
  fps: 30,
  width: 1920,
  height: 1080,
  transitionFrames: 0,
} as const;

export const seconds = (value: number) => Math.round(value * VIDEO_CONFIG.fps);

export type CameraAngle =
  | "front-3/4"
  | "side"
  | "overhead"
  | "straight-front"
  | "dashboard"
  | "low-hero"
  | "macro-leg"
  | "macro-hub";

export type VisualWorld = "studio" | "dark-rim" | "mono-high-contrast";

export type PreviewMotion =
  | "idle"
  | "wakeup"
  | "translate"
  | "rotate"
  | "compound"
  | "pushups"
  | "wave"
  | "sway"
  | "stretch"
  | "crawl"
  | "square-up"
  | "trot"
  | "strafe"
  | "curve"
  | "inverted-setup"
  | "walk-off";

export type CameraMove = "static" | "push-in" | "orbit" | "low-sweep";

export interface ShotSpec {
  readonly id: string;
  readonly label: string;
  readonly cameraAngle: CameraAngle;
  readonly visualWorld?: VisualWorld;
  readonly previewMotion?: PreviewMotion;
  readonly cameraMove?: CameraMove;
  readonly framingNotes: string;
  /**
   * Relative path inside `public/` (e.g. `"footage/opening-hero.mp4"`).
   * Leave undefined to display the live 3D robot placeholder preview.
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
  openingMacroLeg: {
    id: "01a-opening-macro-leg",
    label: "Macro · Leg Linkage & Foot",
    cameraAngle: "macro-leg",
    visualWorld: "dark-rim",
    previewMotion: "trot",
    cameraMove: "push-in",
    framingNotes:
      "Dark room + single rim light. Extreme close-up of front leg linkage & rubber foot snapping into motion.",
  },
  openingMacroHub: {
    id: "01b-opening-macro-hub",
    label: "Macro · Glowing Hub Matrix",
    cameraAngle: "macro-hub",
    visualWorld: "dark-rim",
    previewMotion: "wakeup",
    cameraMove: "push-in",
    framingNotes:
      "Dark room. Tight top-front close-up on the glowing 5×5 hub LED matrix and Technic frame.",
  },
  openingBwHero: {
    id: "01c-opening-bw-hero",
    label: "High-Contrast B&W Power Stance",
    cameraAngle: "low-hero",
    visualWorld: "mono-high-contrast",
    previewMotion: "compound",
    cameraMove: "low-sweep",
    framingNotes:
      "Floor-level dead-center wide lens graded high-contrast B&W. Robot leans aggressively toward camera.",
  },
  openingFlashOverhead: {
    id: "01d-opening-flash-overhead",
    label: "Quick Flash · Overhead Symmetry",
    cameraAngle: "overhead",
    visualWorld: "studio",
    previewMotion: "sway",
    cameraMove: "static",
    framingNotes:
      "Dead-center top-down symmetry shot of all four legs fanning out on the matte floor.",
  },
  openingFlashSide: {
    id: "01e-opening-flash-side",
    label: "Quick Flash · Low Side Profile",
    cameraAngle: "side",
    visualWorld: "dark-rim",
    previewMotion: "pushups",
    cameraMove: "push-in",
    framingNotes:
      "Low side silhouette on dark backdrop showing the full mechanical leg geometry.",
  },
  openingHero: {
    id: "01f-opening-hero-hold",
    label: "Opening Low-Angle Hero Hold",
    cameraAngle: "low-hero",
    visualWorld: "studio",
    previewMotion: "wakeup",
    cameraMove: "push-in",
    framingNotes:
      "Camera literally on the floor, dead-center looking up. Slow push-in as robot wakes up and looks around.",
  },
  hardwareOverview: {
    id: "02-hardware-overview",
    label: "Physical Robot Overview",
    cameraAngle: "front-3/4",
    visualWorld: "studio",
    previewMotion: "idle",
    cameraMove: "orbit",
    framingNotes:
      "Crisp studio sweep or slow orbit showing 4 articulated legs, 12 LEGO motors, and 2 hubs.",
  },
  dashboardOverview: {
    id: "03-dashboard-overview",
    label: "Web Dashboard & 3D Twin",
    cameraAngle: "dashboard",
    visualWorld: "studio",
    previewMotion: "idle",
    cameraMove: "static",
    framingNotes:
      "Dashboard screen capture or live Three.js digital twin turning in place from a fixed camera to show the full assembly.",
  },
  setupCalibration: {
    id: "03b-setup-calibration",
    label: "Guided Setup & Calibration",
    cameraAngle: "front-3/4",
    visualWorld: "studio",
    previewMotion: "inverted-setup",
    cameraMove: "static",
    framingNotes:
      "Robot on its back: zeroing the hips, stall-homing leg sliders against their stops, returning to neutral, and zeroing the IMU.",
  },
  poseTranslatePrimary: {
    id: "04-pose-translate-a",
    label: "3-Axis Translation",
    cameraAngle: "front-3/4",
    visualWorld: "studio",
    previewMotion: "translate",
    cameraMove: "static",
    framingNotes:
      "Robot translates smoothly along X (forward/back), Y (left/right), and Z (up/down) while feet stay planted.",
  },
  poseTranslateSecondary: {
    id: "05-pose-translate-b",
    label: "3-Axis Translation (Overhead / Side)",
    cameraAngle: "overhead",
    visualWorld: "studio",
    previewMotion: "translate",
    cameraMove: "static",
    framingNotes:
      "Optional second angle making X/Y body shift unmistakable against the floor.",
  },
  poseRotatePrimary: {
    id: "06-pose-rotate-a",
    label: "3-Axis Rotation",
    cameraAngle: "front-3/4",
    visualWorld: "studio",
    previewMotion: "rotate",
    cameraMove: "static",
    framingNotes: "Pure roll, pitch, and yaw rotations about the body center.",
  },
  poseRotateSecondary: {
    id: "07-pose-rotate-b",
    label: "3-Axis Rotation (Front / Side)",
    cameraAngle: "straight-front",
    visualWorld: "studio",
    previewMotion: "rotate",
    cameraMove: "static",
    framingNotes:
      "Optional second angle emphasizing symmetrical roll and pitch articulation.",
  },
  poseCompoundLowHero: {
    id: "08a-pose-compound-low",
    label: "6-DOF Combined (Low Hero)",
    cameraAngle: "low-hero",
    visualWorld: "dark-rim",
    previewMotion: "compound",
    cameraMove: "push-in",
    framingNotes:
      "Floor-level dead-center shot with dramatic rim lighting. Robot orbits its body in all 6 axes while feet stay locked.",
  },
  poseCompoundMacro: {
    id: "08b-pose-compound-macro",
    label: "6-DOF Combined (Macro Foot Lock)",
    cameraAngle: "macro-leg",
    visualWorld: "mono-high-contrast",
    previewMotion: "compound",
    cameraMove: "static",
    framingNotes:
      "High-contrast B&W macro on a planted foot while the leg above articulates wildly to keep it glued to the floor.",
  },
  poseCompoundHero: {
    id: "08c-pose-compound",
    label: "Combined 6-DOF Motion",
    cameraAngle: "front-3/4",
    visualWorld: "studio",
    previewMotion: "compound",
    cameraMove: "orbit",
    framingNotes:
      "Simultaneous translation + rotation keeping all four feet locked.",
  },
  gamepadLive: {
    id: "09-gamepad-live",
    label: "Live Gamepad Control",
    cameraAngle: "front-3/4",
    visualWorld: "studio",
    previewMotion: "compound",
    cameraMove: "static",
    framingNotes:
      "Real-time responsive pose & steering adjustments driven from the gamepad (frame controller in foreground if possible).",
  },
  seqPushupsSide: {
    id: "10a-seq-pushups-side",
    label: "Push-Ups (Low Side)",
    cameraAngle: "side",
    visualWorld: "studio",
    previewMotion: "pushups",
    cameraMove: "static",
    framingNotes:
      "Low side profile showcasing full vertical dip to min height and -5.2° pitch-up lift.",
  },
  seqPushupsFront34: {
    id: "10b-seq-pushups-low-hero",
    label: "Push-Ups (Floor-Level Front)",
    cameraAngle: "low-hero",
    visualWorld: "dark-rim",
    previewMotion: "pushups",
    cameraMove: "push-in",
    framingNotes:
      "Floor-level dead-center rim-lit shot showing stance symmetry and amber ↔ green hub light transitions.",
  },
  seqWaveFront34: {
    id: "11a-seq-wave-front34",
    label: "Wave (Front 3/4)",
    cameraAngle: "front-3/4",
    visualWorld: "studio",
    previewMotion: "wave",
    cameraMove: "static",
    framingNotes:
      "Shows weight shift onto 3 legs and full max-height paw lift.",
  },
  seqWaveFront: {
    id: "11b-seq-wave-front",
    label: "Wave (Straight Front)",
    cameraAngle: "straight-front",
    visualWorld: "studio",
    previewMotion: "wave",
    cameraMove: "push-in",
    framingNotes:
      "Dead-center front view making the wide side-to-side paw wave unmistakably clear.",
  },
  seqCircleSwayFront34: {
    id: "12a-seq-circle-sway-front34",
    label: "Circle Sway (Front 3/4)",
    cameraAngle: "front-3/4",
    visualWorld: "studio",
    previewMotion: "sway",
    cameraMove: "static",
    framingNotes:
      "Continuous 4-quadrant orbital sway combining X/Y shift with roll/pitch and 4-color hub LEDs.",
  },
  seqCircleSwayMacroHub: {
    id: "12b-seq-circle-sway-hub",
    label: "Circle Sway (Macro LED Matrix)",
    cameraAngle: "macro-hub",
    visualWorld: "dark-rim",
    previewMotion: "sway",
    cameraMove: "push-in",
    framingNotes:
      "Dark-lit tight shot of the hub LED matrix & color ring cycling cyan → magenta → amber → green.",
  },
  seqCircleSwayOverhead: {
    id: "12c-seq-circle-sway-overhead",
    label: "Circle Sway (Overhead)",
    cameraAngle: "overhead",
    visualWorld: "studio",
    previewMotion: "sway",
    cameraMove: "static",
    framingNotes:
      "Overhead view showing the clean circular body trajectory above planted feet.",
  },
  seqStretchSide: {
    id: "13a-seq-stretch-side",
    label: "Stretch (Side)",
    cameraAngle: "side",
    visualWorld: "studio",
    previewMotion: "stretch",
    cameraMove: "static",
    framingNotes:
      "Side profile highlighting the dramatic +5° forward stretch into -5° backward arch.",
  },
  seqStretchFront34: {
    id: "13b-seq-stretch-front34",
    label: "Stretch (Front 3/4)",
    cameraAngle: "front-3/4",
    visualWorld: "studio",
    previewMotion: "stretch",
    cameraMove: "static",
    framingNotes:
      "Simultaneous 3/4 view showing the dog-like posture and cyan → blue hub lighting.",
  },
  gaitCrawlPrimary: {
    id: "14-gait-crawl-a",
    label: "Crawl Gait (Side)",
    cameraAngle: "side",
    visualWorld: "studio",
    previewMotion: "crawl",
    cameraMove: "static",
    framingNotes:
      "Clear view of single-leg lift order and body weight shifting for static stability.",
  },
  gaitCrawlSecondary: {
    id: "15-gait-crawl-b",
    label: "Crawl Gait (3/4 or Dashboard)",
    cameraAngle: "front-3/4",
    visualWorld: "studio",
    previewMotion: "crawl",
    cameraMove: "static",
    framingNotes:
      "Second camera or stability-polygon visualization synced to the crawl cycle.",
  },
  gaitSquareUp: {
    id: "15b-gait-square-up",
    label: "Stance Recovery (Square-Up)",
    cameraAngle: "front-3/4",
    visualWorld: "studio",
    previewMotion: "square-up",
    cameraMove: "static",
    framingNotes:
      "Robot starts in an arbitrary staggered stance and squares up one statically stable leg at a time into the neutral standing rectangle.",
  },
  gaitTrotLowHero: {
    id: "16a-gait-trot-low-hero",
    label: "Trot Drop (Floor-Level Charge)",
    cameraAngle: "low-hero",
    visualWorld: "dark-rim",
    previewMotion: "trot",
    cameraMove: "push-in",
    framingNotes:
      "Camera flat on the floor dead-center. Robot trots straight toward the lens with rim lighting.",
  },
  gaitTrotSide: {
    id: "16b-gait-trot-side",
    label: "Trot Gait (Side Profile)",
    cameraAngle: "side",
    visualWorld: "studio",
    previewMotion: "trot",
    cameraMove: "static",
    framingNotes:
      "Side profile showing diagonal stride length, foot clearance, and level body posture.",
  },
  gaitTrotMacroLeg: {
    id: "16c-gait-trot-macro",
    label: "Trot Gait (Macro Foot Strike)",
    cameraAngle: "macro-leg",
    visualWorld: "mono-high-contrast",
    previewMotion: "trot",
    cameraMove: "static",
    framingNotes:
      "High-contrast B&W macro close-up of the rubber foot lifting and hammering down on the beat.",
  },
  gaitTrotBwHero: {
    id: "16d-gait-trot-bw",
    label: "Trot Gait (B&W Low 3/4)",
    cameraAngle: "front-3/4",
    visualWorld: "mono-high-contrast",
    previewMotion: "trot",
    cameraMove: "low-sweep",
    framingNotes:
      "High-contrast B&W low 3/4 tracking shot of the robot trotting across frame.",
  },
  gaitTrotPrimary: {
    id: "16e-gait-trot-front34",
    label: "Trot Gait (Hero 3/4 Hold)",
    cameraAngle: "front-3/4",
    visualWorld: "studio",
    previewMotion: "trot",
    cameraMove: "orbit",
    framingNotes:
      "Diagonal leg pairs lifting together at steady cadence across the studio sweep.",
  },
  gaitStrafeOverhead: {
    id: "17-gait-strafe-overhead",
    label: "Sideways Strafe (Overhead)",
    cameraAngle: "overhead",
    visualWorld: "studio",
    previewMotion: "strafe",
    cameraMove: "static",
    framingNotes:
      "Top-down view over subtle floor markers showing pure lateral (vy) crab-walking.",
  },
  gaitCurveOverhead: {
    id: "18-gait-curve-overhead",
    label: "Walking While Turning (Overhead)",
    cameraAngle: "overhead",
    visualWorld: "studio",
    previewMotion: "curve",
    cameraMove: "static",
    framingNotes:
      "Top-down view showing simultaneous translation and yaw rotation (vx + vy + yawRate) along a smooth arc.",
  },
  outroHero: {
    id: "19-outro-walk-off",
    label: "Closing Walk-Off (Dark Rim)",
    cameraAngle: "low-hero",
    visualWorld: "dark-rim",
    previewMotion: "walk-off",
    cameraMove: "push-in",
    framingNotes:
      "Low-angle dark-lit hero shot. Robot walks smoothly out of frame with glowing hub LEDs as the shot fades to black.",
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
  architecture: seconds(32),
  bodyPose: seconds(30),
  gamepad: seconds(16),
  sequences: seconds(32),
  gaits: seconds(44),
  outro: seconds(17),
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
