import {
  Audio,
  Sequence,
  interpolate,
  staticFile,
  useVideoConfig,
} from "remotion";
import { SCENE_START_FRAMES, VIDEO_CONFIG, type SceneId } from "../shots";

/**
 * Background music options for QuadrupedShowcase:
 * - Mixkit tracks: Mixkit Stock Music Free License (free for YouTube, social,
 *   and commercial video projects, no attribution required).
 * - Alex-Productions tracks: Creative Commons Attribution 3.0 (CC BY 3.0) —
 *   free for YouTube/commercial use with credit in the video description.
 * - Scribbletune tracks: procedurally generated via `bun run video:audio`.
 */
export const MUSIC_TRACKS = {
  /** Clean, modern curious groove by Diego Nava (Mixkit — no attribution required). */
  curiosity: "audio/curiosity.mp3",
  /** Same composer as Curiosity (Diego Nava) — slightly more forward energy (Mixkit). */
  "what-about-action": "audio/what-about-action.mp3",
  /** Airy, futuristic tech/product-demo groove by Alejandro Magaña (Mixkit). */
  "digital-clouds": "audio/digital-clouds.mp3",
  /** Minimal technology corporate groove by Alex-Productions (CC BY 3.0, 2:32 — no loop needed). */
  startup: "audio/startup.mp3",
  /** Uplifting, curious electronic showcase track by Alex-Productions (CC BY 3.0). */
  exploring: "audio/exploring.mp3",
  /** Warm, easygoing smooth jazz by Ahjay Stelino (Mixkit — no attribution required). */
  "smooth-like-jazz": "audio/smooth-like-jazz.mp3",
  /** Classy lounge swing by Diego Nava, same composer as Curiosity (Mixkit). */
  "swing-is-the-answer": "audio/swing-is-the-answer.mp3",
  /** Effortless, easy-on-the-ears chill groove by Arulo (Mixkit). */
  "serene-view": "audio/serene-view.mp3",
  /** Warm SoundCloud jazzhop / lo-fi groove by Artificial.Music (CC BY 3.0). */
  "city-life": "audio/city-life.mp3",
  /** Stylish smooth jazzhop / lounge beat by | e s c p | (CC BY 4.0). */
  "rhythm-boulevard": "audio/rhythm-boulevard.mp3",
  /** Catchy upbeat dance-pop groove by Arulo (Mixkit — no attribution required). */
  "one-more-dance": "audio/one-more-dance.mp3",
  /** Energetic eurodance / house festival vibe by Alejandro Magaña (Mixkit). */
  "techno-fest-vibes": "audio/techno-fest-vibes.mp3",
  /** Playful, catchy electro-dance track by | e s c p | (CC BY 4.0, 3:27). */
  "funky-robot-dance": "audio/funky-robot-dance.mp3",
  /** High-energy catchy synth/eurodance hook by Alex-Productions (CC BY 3.0). */
  stardust: "audio/stardust.mp3",
  /** Dreamy, modern ambient synth texture by Eugenio Mininni (Mixkit). */
  opalescent: "audio/opalescent.mp3",
  /** Warm, spacious ambient bed by Alejandro Magaña (Mixkit). */
  "valley-sunset": "audio/valley-sunset.mp3",
  /** Airy, serene chill-ambient soundscape by | e s c p | (CC BY 4.0). */
  "sun-and-clouds": "audio/sun-and-clouds.mp3",
  /** Polished, cinematic warm ambient track by Scott Buckley (CC BY 4.0). */
  wildflowers: "audio/wildflowers.mp3",
  /** Understated, widescreen cinematic synth-score by Eugenio Mininni (Mixkit). */
  skyline: "audio/skyline.mp3",
  /** Brooding, atmospheric cinematic electronic pulse by Eugenio Mininni (Mixkit). */
  "silent-descent": "audio/silent-descent.mp3",
  /** Restrained dramatic film-score feel by Diego Nava, same composer as Curiosity (Mixkit). */
  "beautiful-dream": "audio/beautiful-dream.mp3",
  /** Sleek, understated cinematic synth pulse by | e s c p | (CC BY 4.0). */
  "parallel-synthesis": "audio/parallel-synthesis.mp3",
  /** Atmospheric cinematic electronic drive by Alex-Productions (CC BY 3.0). */
  reset: "audio/reset.mp3",
  /** Hybrid orchestral + synth sci-fi film score by Scott Buckley (CC BY 4.0). */
  convergence: "audio/convergence.mp3",
  /** Warm, emotional orchestral film build by Scott Buckley (CC BY 4.0). */
  "chasing-daylight": "audio/chasing-daylight.mp3",
  /** Understated, reflective cinematic film score by Scott Buckley (CC BY 4.0). */
  "a-kind-of-hope": "audio/a-kind-of-hope.mp3",
  /** Modern sci-fi / tech documentary film score by Alex-Productions (CC BY 3.0). */
  futurology: "audio/futurology.mp3",
  /** Orchestral film score of wonder & discovery by Eugenio Mininni (Mixkit). */
  discover: "audio/discover.mp3",
  /** Purposeful documentary / film underscore by Ahjay Stelino (Mixkit). */
  "driving-ambition": "audio/driving-ambition.mp3",
  /** Classic uplifting melodic trance drive by Alejandro Magaña (Mixkit). */
  "trance-party": "audio/trance-party.mp3",
  /** Sleek melodic tech-trance / atmospheric pulse by Eugenio Mininni (Mixkit). */
  born: "audio/born.mp3",
  /** Soaring futuristic melodic electronic track by Arulo (Mixkit). */
  infinity: "audio/infinity.mp3",
  /** Driving melodic synth/trance atmosphere by | e s c p | (CC BY 4.0). */
  neonscapes: "audio/neonscapes.mp3",
  /** Uplifting futuristic melodic synth lead by Alex-Productions (CC BY 3.0). */
  "digital-world": "audio/digital-world.mp3",
  /** Custom trance soundtrack for the quadruped showcase. */
  "little-legs-trance": "audio/little-legs-trance.mp3",
  /** Phonk / NCS tracks added to public/audio/. */
  "angelplaya-let-them-have-it": "audio/ANGELPLAYA - LET THEM HAVE IT.mp3",
  "angelplaya-playas-never-die": "audio/ANGELPLAYA - PLAYAS NEVER DIE.mp3",
  "angelplaya-pull-up": "audio/ANGELPLAYA - PULL UP.mp3",
  "atsmxn-enemies": "audio/ATSMXN, XTOM - Enemies.mp3",
  "cryjaxx-la-vida": "audio/Cryjaxx, MVRPHiN & Lucy Malfroy - LA VIDA!.mp3",
  "dipiens-industry-kiss": "audio/DIPIENS, HRXSTAL - INDUSTRY KISS.mp3",
  "hxi-lock-n-load": "audio/HXI - Lock n' Load.mp3",
  "kdh-fly-high": "audio/KDH x Tatsunoshin - Fly High.mp3",
  "niviro-dancefloor-dreamer": "audio/NIVIRO - Dancefloor Dreamer.mp3",
  "strybo-curse": "audio/Strybo - Curse.mp3",
  "twisted-bussin": "audio/TWISTED - BUSSIN' (xxephyrr remix).mp3",
  "volt-vision-dangerous-instrumental":
    "audio/VOLT VISION, Beneath My Shade - Dangerous - Instrumental.mp3",
  "volt-vision-dangerous":
    "audio/VOLT VISION, Beneath My Shade - Dangerous.mp3",
  /** Bright Maker — 120 BPM D major Scribbletune score (`bun run video:audio`). */
  scribbletune: "audio/scribbletune-score.mp3",
  /** Workshop Lo-Fi — 90 BPM F major warm Rhodes & laid-back Scribbletune score. */
  "scribbletune-lofi": "audio/scribbletune-lofi.mp3",
  /** Kinetic Minimal — 128 BPM A minor driving robotics synth Scribbletune score. */
  "scribbletune-kinetic": "audio/scribbletune-kinetic.mp3",
} as const;

export type MusicTrackId = keyof typeof MUSIC_TRACKS;

function sceneFrame(scene: SceneId, offsetSeconds = 0): number {
  return (
    SCENE_START_FRAMES[scene] + Math.round(offsetSeconds * VIDEO_CONFIG.fps)
  );
}

interface VolumeKeyframe {
  readonly frame: number;
  /** Relative gain multiplier (0..1), scaled by `baseVolume`. */
  readonly level: number;
}

/**
 * Declarative volume automation tied to scene milestones:
 * - Soft behind robot footage & motor audio
 * - Ducked lowest during Sequences so all 14 hub speaker bleeps stay clear
 * - Gently lifted to emphasize highlight beats (Opening, 6-DOF Hero, Trot, Omni)
 */
function buildVolumeKeyframes(totalFrames: number): readonly VolumeKeyframe[] {
  const fps = VIDEO_CONFIG.fps;
  // Tight fade-in so the 0:00 "12 MOTORS" slam hits with immediate punch
  const fadeInEnd = Math.round(0.15 * fps);
  const fadeOutStart = Math.max(
    fadeInEnd + 1,
    totalFrames - Math.round(3.2 * fps)
  );
  const fadeOutEnd = Math.max(
    fadeOutStart + 1,
    totalFrames - Math.round(0.3 * fps)
  );

  return [
    // Opening: immediate punch for rapid slam montage, hold steady on Hero Hold
    { frame: 0, level: 0 },
    { frame: fadeInEnd, level: 0.95 },
    { frame: sceneFrame("opening", 8.5), level: 0.85 },

    // Architecture: tuck softly behind hardware footage, data flow & calibration-done chime
    { frame: sceneFrame("architecture", 0.2), level: 0.62 },
    { frame: sceneFrame("architecture", 31.0), level: 0.62 },

    // Body Pose: understated during single-axis demos, hit hard on 6-DOF Climax (1:02)
    { frame: sceneFrame("bodyPose", 0.5), level: 0.64 },
    { frame: sceneFrame("bodyPose", 19.5), level: 0.66 },
    { frame: sceneFrame("bodyPose", 20.0), level: 0.96 },
    { frame: sceneFrame("bodyPose", 28.8), level: 0.82 },

    // Gamepad: steady mid-level, slight lift when switching to Walk mode
    { frame: sceneFrame("gamepad", 0.5), level: 0.72 },
    { frame: sceneFrame("gamepad", 7.6), level: 0.74 },
    { frame: sceneFrame("gamepad", 8.4), level: 0.86 },
    { frame: sceneFrame("gamepad", 15.0), level: 0.75 },

    // Sequences: duck low so all 14 robot hub bleeps take the foreground
    { frame: sceneFrame("sequences", -0.2), level: 0.44 },
    { frame: sceneFrame("sequences", 31.2), level: 0.44 },

    // Gaits: calm buildup for Crawl & Square-Up, full drop punch on Trot (2:20) & Omni
    { frame: sceneFrame("gaits", 0.6), level: 0.66 },
    { frame: sceneFrame("gaits", 19.5), level: 0.7 },
    { frame: sceneFrame("gaits", 20.0), level: 0.96 },
    { frame: sceneFrame("gaits", 28.0), level: 1.0 },
    { frame: sceneFrame("gaits", 42.8), level: 0.88 },

    // Outro: settle gently for Walk-Off & End Card, then fade to silence
    { frame: sceneFrame("outro", 0.8), level: 0.74 },
    { frame: fadeOutStart, level: 0.68 },
    { frame: fadeOutEnd, level: 0 },
  ];
}

export interface MusicCue {
  readonly track: MusicTrackId;
  /** Timeline frame where this cue starts playing (defaults to 0). */
  readonly fromFrame?: number;
  /** Timeline frame where this cue stops playing (defaults to composition end). */
  readonly toFrame?: number;
  /** Offset into the source audio file in seconds (maps to `trimBefore`). */
  readonly trimBeforeSeconds?: number;
  /** Crossfade-in duration in seconds at the start of this cue. */
  readonly fadeInSeconds?: number;
  /** Crossfade-out duration in seconds at the end of this cue. */
  readonly fadeOutSeconds?: number;
  /** Per-cue gain multiplier (defaults to 1) to balance track loudness. */
  readonly gain?: number;
  /** Loop the track if shorter than its assigned span (defaults to false). */
  readonly loop?: boolean;
}

/**
 * Curated soundtrack arrangements aligned to the 181s timeline (Gaits at 2:00, Trot drop at 2:20):
 * Two-track presets crossfade at Gaits (120s) so Act 2's main drop lands dead-on at Trot (140s)
 * and rides through Omni and the Outro. All included tracks are clean (no explicit lyrics).
 */
export const MUSIC_PRESETS = {
  /** Pure instrumental: driving synth riff into heavy midtempo electro bass drop at Trot. */
  "dangerous-into-lock-n-load": [
    {
      track: "volt-vision-dangerous-instrumental",
      fromFrame: 0,
      toFrame: sceneFrame("gaits", 1.2),
      fadeOutSeconds: 2.0,
    },
    {
      track: "hxi-lock-n-load",
      fromFrame: sceneFrame("gaits", 0),
      trimBeforeSeconds: 39,
      fadeInSeconds: 1.2,
    },
  ],
  /** Instrumental Act 1 into catchy melodic phonk/house climax at Trot. */
  "dangerous-into-let-them-have-it": [
    {
      track: "volt-vision-dangerous-instrumental",
      fromFrame: 0,
      toFrame: sceneFrame("gaits", 1.2),
      fadeOutSeconds: 2.0,
    },
    {
      track: "angelplaya-let-them-have-it",
      fromFrame: sceneFrame("gaits", 0),
      trimBeforeSeconds: 46.5,
      fadeInSeconds: 1.2,
    },
  ],
  /** Instrumental Act 1 into Thunder-style heavy phonk/electro drop at Trot. */
  "dangerous-into-bussin": [
    {
      track: "volt-vision-dangerous-instrumental",
      fromFrame: 0,
      toFrame: sceneFrame("gaits", 1.2),
      fadeOutSeconds: 2.0,
    },
    {
      track: "twisted-bussin",
      fromFrame: sceneFrame("gaits", 0),
      trimBeforeSeconds: 42.5,
      fadeInSeconds: 1.2,
      loop: true,
    },
  ],
  /** Instrumental Act 1 into euphoric high-tempo hardstyle climax at Trot & Outro. */
  "dangerous-into-fly-high": [
    {
      track: "volt-vision-dangerous-instrumental",
      fromFrame: 0,
      toFrame: sceneFrame("gaits", 1.2),
      fadeOutSeconds: 2.0,
    },
    {
      track: "kdh-fly-high",
      fromFrame: sceneFrame("gaits", 0),
      trimBeforeSeconds: 70.5,
      fadeInSeconds: 1.2,
    },
  ],
  /** Heavy bass Act 1 (looped cleanly across Sequences) into melodic phonk climax at Trot. */
  "lock-n-load-into-let-them-have-it": [
    {
      track: "hxi-lock-n-load",
      fromFrame: 0,
      toFrame: sceneFrame("gaits", 1.2),
      fadeOutSeconds: 2.0,
      loop: true,
    },
    {
      track: "angelplaya-let-them-have-it",
      fromFrame: sceneFrame("gaits", 0),
      trimBeforeSeconds: 46.5,
      fadeInSeconds: 1.2,
    },
  ],
  /** Single seamless 3:05 high-energy festival EDM track with a natural synth outro at 2:48. */
  "dancefloor-dreamer-full": [
    {
      track: "niviro-dancefloor-dreamer",
      fromFrame: 0,
    },
  ],
} as const satisfies Record<string, readonly MusicCue[]>;

export type MusicPresetId = keyof typeof MUSIC_PRESETS;

export const MUSIC_PRESET_IDS = [
  "dangerous-into-lock-n-load",
  "dangerous-into-let-them-have-it",
  "dangerous-into-bussin",
  "dangerous-into-fly-high",
  "lock-n-load-into-let-them-have-it",
  "dancefloor-dreamer-full",
] as const satisfies readonly MusicPresetId[];

function formatCueSequenceName(
  track: MusicTrackId,
  index: number,
  total: number
): string {
  const filename = MUSIC_TRACKS[track]
    .replace(/^audio\//, "")
    .replace(/\.mp3$/i, "");
  return total > 1
    ? `Music · Act ${index + 1} · ${filename}`
    : `Music · ${filename}`;
}

export interface BackgroundMusicProps {
  readonly track?: MusicTrackId;
  readonly cues?: readonly MusicCue[];
  /** Peak background volume (0..1). Defaults to 0.26 so footage & bleeps lead. */
  readonly baseVolume?: number;
}

export function BackgroundMusic({
  track = "curiosity",
  cues,
  baseVolume = 0.26,
}: BackgroundMusicProps) {
  const { durationInFrames, fps } = useVideoConfig();
  const keyframes = buildVolumeKeyframes(durationInFrames);
  const inputRange = keyframes.map((k) => k.frame);
  const outputRange = keyframes.map((k) => k.level * baseVolume);

  const resolvedCues: readonly MusicCue[] = cues ?? [{ track, loop: true }];

  return (
    <>
      {resolvedCues.map((cue, index) => {
        const fromFrame = cue.fromFrame ?? 0;
        const toFrame = cue.toFrame ?? durationInFrames;
        const segmentDuration = Math.max(1, toFrame - fromFrame);
        const trimBefore = cue.trimBeforeSeconds
          ? Math.round(cue.trimBeforeSeconds * fps)
          : undefined;
        const fadeInFrames = cue.fadeInSeconds
          ? Math.round(cue.fadeInSeconds * fps)
          : 0;
        const fadeOutFrames = cue.fadeOutSeconds
          ? Math.round(cue.fadeOutSeconds * fps)
          : 0;
        const cueGain = cue.gain ?? 1;

        return (
          <Sequence
            key={`${cue.track}-${index}`}
            name={formatCueSequenceName(cue.track, index, resolvedCues.length)}
            from={fromFrame}
            durationInFrames={segmentDuration}
            layout="none"
          >
            <Audio
              src={staticFile(MUSIC_TRACKS[cue.track])}
              trimBefore={trimBefore}
              loop={cue.loop ?? false}
              volume={(localFrame) => {
                const globalFrame = fromFrame + localFrame;
                const sceneGain = interpolate(
                  globalFrame,
                  inputRange,
                  outputRange,
                  {
                    extrapolateLeft: "clamp",
                    extrapolateRight: "clamp",
                  }
                );
                const fadeInGain =
                  fadeInFrames > 0
                    ? interpolate(localFrame, [0, fadeInFrames], [0, 1], {
                        extrapolateLeft: "clamp",
                        extrapolateRight: "clamp",
                      })
                    : 1;
                const fadeOutGain =
                  fadeOutFrames > 0
                    ? interpolate(
                        localFrame,
                        [segmentDuration - fadeOutFrames, segmentDuration],
                        [1, 0],
                        {
                          extrapolateLeft: "clamp",
                          extrapolateRight: "clamp",
                        }
                      )
                    : 1;

                return sceneGain * fadeInGain * fadeOutGain * cueGain;
              }}
            />
          </Sequence>
        );
      })}
    </>
  );
}
