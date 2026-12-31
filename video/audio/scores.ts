import { arp, clip, type NoteObject } from "scribbletune";
import {
  SCENE_ORDER,
  SCENE_START_FRAMES,
  TOTAL_DURATION_FRAMES,
  VIDEO_CONFIG,
  type SceneId,
} from "../shots";
import type { SynthTrack } from "./synth";

export interface ScoreDefinition {
  readonly id: string;
  readonly filename: string;
  readonly bpm: number;
  readonly description: string;
  readonly buildTracks: () => readonly SynthTrack[];
}

function sceneBars(bpm: number): Readonly<Record<SceneId, number>> {
  const secondsPerBar = (60 / bpm) * 4;
  const result = {} as Record<SceneId, number>;
  const totalSec = TOTAL_DURATION_FRAMES / VIDEO_CONFIG.fps;

  for (let i = 0; i < SCENE_ORDER.length; i++) {
    const id = SCENE_ORDER[i]!;
    const startSec = SCENE_START_FRAMES[id] / VIDEO_CONFIG.fps;
    const nextId = SCENE_ORDER[i + 1];
    const nextStartSec =
      nextId !== undefined
        ? SCENE_START_FRAMES[nextId] / VIDEO_CONFIG.fps
        : totalSec;
    result[id] = Math.max(
      1,
      Math.round((nextStartSec - startSec) / secondsPerBar)
    );
  }
  return result;
}

function restBars(bars: number): NoteObject[] {
  if (bars <= 0) return [];
  return clip({
    notes: ["C4"],
    pattern: "-".repeat(bars),
    subdiv: "1m",
  });
}

function chordBars(
  bars: number,
  chords: readonly (readonly string[])[],
  amp: number,
  patternPerBar = "x"
): NoteObject[] {
  const subdiv = patternPerBar.length === 1 ? "1m" : "8n";
  const out: NoteObject[] = [];
  for (let i = 0; i < bars; i++) {
    const chord = [...chords[i % chords.length]!];
    out.push(
      ...clip({
        notes: [chord],
        pattern: patternPerBar,
        subdiv,
        amp,
      })
    );
  }
  return out;
}

function rootLine(
  bars: number,
  roots: readonly string[],
  patternPerBar: string,
  subdiv: "8n" | "16n",
  amp: number
): NoteObject[] {
  const out: NoteObject[] = [];
  for (let i = 0; i < bars; i++) {
    const root = roots[i % roots.length]!;
    out.push(
      ...clip({
        notes: [root],
        pattern: patternPerBar,
        subdiv,
        amp,
        accent: "x---x---",
        accentLow: Math.round(amp * 0.72),
      })
    );
  }
  return out;
}

function arpBars(
  bars: number,
  arpPool: readonly string[],
  patternPerBar: string,
  subdiv: "8n" | "16n",
  amp: number
): NoteObject[] {
  const out: NoteObject[] = [];
  const stepCount = 8;
  const chordCount = Math.max(1, Math.floor(arpPool.length / stepCount));
  for (let i = 0; i < bars; i++) {
    const sliceStart = (i % chordCount) * stepCount;
    const barNotes = arpPool.slice(sliceStart, sliceStart + stepCount);
    out.push(
      ...clip({
        notes: barNotes,
        pattern: patternPerBar,
        subdiv,
        amp,
        sizzle: "sin",
        accentLow: Math.round(amp * 0.62),
      })
    );
  }
  return out;
}

function melodyBars(
  bars: number,
  notes: readonly string[],
  pattern: string,
  amp: number,
  subdiv: "8n" | "16n" = "8n"
): NoteObject[] {
  const out: NoteObject[] = [];
  for (let i = 0; i < bars; i++) {
    const offset = (i * 2) % notes.length;
    const shifted = [...notes.slice(offset), ...notes.slice(0, offset)];
    out.push(
      ...clip({
        notes: shifted,
        pattern,
        subdiv,
        amp,
        accent: "x--x--x-",
        accentLow: Math.round(amp * 0.7),
      })
    );
  }
  return out;
}

function drumBars(
  bars: number,
  patternPerBar: string,
  subdiv: "8n" | "16n",
  amp: number
): NoteObject[] {
  return clip({
    notes: ["C4"],
    pattern: patternPerBar.repeat(bars),
    subdiv,
    amp,
    accent: "x---",
    accentLow: Math.round(amp * 0.68),
  });
}

// ---------------------------------------------------------------------------
// 1. Bright Maker (120 BPM, D major) — crisp, uplifting robotics showcase
// ---------------------------------------------------------------------------

function buildBrightMakerScore(): readonly SynthTrack[] {
  const bars = sceneBars(120);

  const chordsMain = [
    ["D3", "F#3", "A3", "C#4"],
    ["A2", "E3", "A3", "B3"],
    ["B2", "D3", "F#3", "A3"],
    ["G2", "D3", "F#3", "B3"],
  ];
  const chordsBright = [
    ["D3", "A3", "C#4", "F#4"],
    ["A2", "E3", "B3", "C#4"],
    ["B2", "F#3", "A3", "D4"],
    ["G2", "D3", "F#3", "A3"],
  ];
  const roots = ["D2", "A1", "B1", "G1"];
  const arpNotes = arp({
    chords: [
      ["D4", "F#4", "A4", "C#5"],
      ["A3", "E4", "A4", "B4"],
      ["B3", "D4", "F#4", "A4"],
      ["G3", "D4", "F#4", "B4"],
    ],
    count: 8,
    order: "01232103",
  });

  const pad: NoteObject[] = [];
  const bass: NoteObject[] = [];
  const pluck: NoteObject[] = [];
  const arpTrack: NoteObject[] = [];
  const kick: NoteObject[] = [];
  const snare: NoteObject[] = [];
  const hat: NoteObject[] = [];

  // Opening
  pad.push(...chordBars(bars.opening, chordsMain, 88));
  bass.push(
    ...restBars(2),
    ...rootLine(bars.opening - 2, roots, "x-------", "8n", 76)
  );
  pluck.push(...restBars(bars.opening));
  arpTrack.push(...arpBars(bars.opening, arpNotes, "x-x-x-x-", "8n", 72));
  kick.push(...restBars(bars.opening));
  snare.push(...restBars(bars.opening));
  hat.push(...restBars(2), ...drumBars(bars.opening - 2, "-x-x-x-x", "8n", 54));

  // Architecture
  pad.push(...chordBars(bars.architecture, chordsMain, 74));
  bass.push(...rootLine(bars.architecture, roots, "x--x--x-", "8n", 92));
  pluck.push(
    ...melodyBars(
      bars.architecture,
      ["F#4", "A4", "B4", "A4", "F#4", "E4", "D4", "E4"],
      "x--x-x--",
      78
    )
  );
  arpTrack.push(...restBars(bars.architecture));
  kick.push(...drumBars(bars.architecture, "x---x---", "8n", 88));
  snare.push(...drumBars(bars.architecture, "----x---", "8n", 66));
  hat.push(...drumBars(bars.architecture, "x-x-x-x-", "8n", 68));

  // Body Pose
  const poseCalm = Math.min(bars.bodyPose - 4, 8);
  const poseHero = bars.bodyPose - poseCalm;
  pad.push(
    ...chordBars(poseCalm, chordsMain, 78),
    ...chordBars(poseHero, chordsBright, 96)
  );
  bass.push(
    ...rootLine(poseCalm, roots, "x-x---x-", "8n", 92),
    ...rootLine(poseHero, roots, "x-xx-x-x", "8n", 104)
  );
  pluck.push(
    ...melodyBars(
      poseCalm,
      ["A4", "F#4", "D4", "E4", "F#4", "A4"],
      "x---x-x-",
      76
    ),
    ...melodyBars(
      poseHero,
      ["D5", "C#5", "A4", "B4", "A4", "F#4", "A4", "B4"],
      "x-x-x--x",
      94
    )
  );
  arpTrack.push(
    ...restBars(poseCalm),
    ...arpBars(poseHero, arpNotes, "xxxxxxxx", "8n", 84)
  );
  kick.push(
    ...drumBars(poseCalm, "x---x---", "8n", 92),
    ...drumBars(poseHero, "x-x-x---", "8n", 106)
  );
  snare.push(
    ...drumBars(poseCalm, "--x---x-", "8n", 74),
    ...drumBars(poseHero, "--x---x-", "8n", 88)
  );
  hat.push(
    ...drumBars(poseCalm, "x-x-x-x-", "8n", 72),
    ...drumBars(poseHero, "xxxxxxxxxxxxxxxx", "16n", 76)
  );

  // Gamepad
  pad.push(...chordBars(bars.gamepad, chordsMain, 80));
  bass.push(...rootLine(bars.gamepad, roots, "x--x-x--", "8n", 98));
  pluck.push(
    ...melodyBars(
      bars.gamepad,
      ["F#4", "A4", "D5", "B4", "A4", "F#4", "E4", "F#4"],
      "x-x--x-x",
      88
    )
  );
  arpTrack.push(...arpBars(bars.gamepad, arpNotes, "x-x-x-x-", "8n", 70));
  kick.push(...drumBars(bars.gamepad, "x--xx---", "8n", 96));
  snare.push(...drumBars(bars.gamepad, "--x---x-", "8n", 80));
  hat.push(...drumBars(bars.gamepad, "x-x-x-xx", "8n", 74));

  // Sequences (sparse for hub bleeps)
  pad.push(...chordBars(bars.sequences, chordsMain, 68));
  bass.push(...rootLine(bars.sequences, roots, "x-------", "8n", 74));
  pluck.push(...restBars(bars.sequences));
  arpTrack.push(...restBars(bars.sequences));
  kick.push(...drumBars(bars.sequences, "x-------", "8n", 64));
  snare.push(...restBars(bars.sequences));
  hat.push(...drumBars(bars.sequences, "--x---x-", "8n", 48));

  // Gaits
  const crawl = 4;
  const trot = 4;
  const omni = Math.max(1, bars.gaits - crawl - trot);
  pad.push(
    ...chordBars(crawl, chordsMain, 78),
    ...chordBars(trot, chordsBright, 92),
    ...chordBars(omni, chordsBright, 102)
  );
  bass.push(
    ...rootLine(crawl, roots, "x---x---", "8n", 90),
    ...rootLine(trot, roots, "x-x-x-x-", "8n", 102),
    ...rootLine(omni, roots, "x-xx-xx-", "8n", 112)
  );
  pluck.push(
    ...restBars(crawl),
    ...melodyBars(trot, ["A4", "B4", "D5", "A4", "F#4", "A4"], "x-x-x--x", 90),
    ...melodyBars(
      omni,
      ["D5", "E5", "F#5", "D5", "C#5", "A4", "B4", "D5"],
      "x-xx-x-x",
      100
    )
  );
  arpTrack.push(
    ...arpBars(crawl, arpNotes, "x---x---", "8n", 64),
    ...arpBars(trot, arpNotes, "x-x-x-x-", "8n", 82),
    ...arpBars(omni, arpNotes, "xxxxxxxx", "8n", 92)
  );
  kick.push(
    ...drumBars(crawl, "x---x---", "8n", 88),
    ...drumBars(trot, "x-x-x-x-", "8n", 104),
    ...drumBars(omni, "x-x-x-x-", "8n", 114)
  );
  snare.push(
    ...drumBars(crawl, "----x---", "8n", 70),
    ...drumBars(trot, "--x---x-", "8n", 88),
    ...drumBars(omni, "--x---x-", "8n", 96)
  );
  hat.push(
    ...drumBars(crawl, "x-x-x-x-", "8n", 66),
    ...drumBars(trot, "xxxxxxxxxxxxxxxx", "16n", 78),
    ...drumBars(omni, "xxxxxxxxxxxxxxxx", "16n", 86)
  );

  // Outro
  const resolveBars = Math.max(1, bars.outro - 2);
  pad.push(
    ...chordBars(resolveBars, chordsMain, 82),
    ...clip({ notes: [chordsMain[0]!], pattern: "x_", subdiv: "1m", amp: 76 })
  );
  bass.push(
    ...rootLine(resolveBars, roots, "x-------", "8n", 76),
    ...clip({ notes: ["D2"], pattern: "x_", subdiv: "1m", amp: 68 })
  );
  pluck.push(...restBars(bars.outro));
  arpTrack.push(
    ...arpBars(resolveBars, arpNotes, "x---x---", "8n", 64),
    ...restBars(2)
  );
  kick.push(...restBars(bars.outro));
  snare.push(...restBars(bars.outro));
  hat.push(...restBars(bars.outro));

  return [
    {
      name: "pad",
      instrument: "pad",
      clips: pad,
      gain: 0.72,
      pan: 0,
      delaySend: 0.22,
    },
    {
      name: "bass",
      instrument: "bass",
      clips: bass,
      gain: 0.88,
      pan: 0,
      delaySend: 0,
    },
    {
      name: "pluck",
      instrument: "pluck",
      clips: pluck,
      gain: 0.76,
      pan: -0.14,
      delaySend: 0.28,
    },
    {
      name: "arp",
      instrument: "arp",
      clips: arpTrack,
      gain: 0.56,
      pan: 0.14,
      delaySend: 0.32,
    },
    {
      name: "kick",
      instrument: "kick",
      clips: kick,
      gain: 0.92,
      pan: 0,
      delaySend: 0,
    },
    {
      name: "snare",
      instrument: "snare",
      clips: snare,
      gain: 0.68,
      pan: 0.08,
      delaySend: 0.08,
    },
    {
      name: "hat",
      instrument: "hat",
      clips: hat,
      gain: 0.55,
      pan: -0.18,
      delaySend: 0,
    },
  ];
}

// ---------------------------------------------------------------------------
// 2. Workshop Lo-Fi (90 BPM, F major / D minor) — warm Rhodes, laid-back groove
// ---------------------------------------------------------------------------

function buildWorkshopLofiScore(): readonly SynthTrack[] {
  const bars = sceneBars(90);

  // Warm jazz-tinted progression: Fmaj7 → Em7 → Dm9 → Cmaj7
  const chordsWarm = [
    ["F3", "A3", "C4", "E4"],
    ["E3", "G3", "B3", "D4"],
    ["D3", "F3", "A3", "C4", "E4"],
    ["C3", "E3", "G3", "B3"],
  ];
  const chordsLush = [
    ["F3", "A3", "C4", "E4", "G4"],
    ["G3", "B3", "D4", "F4"],
    ["E3", "G3", "B3", "D4"],
    ["A3", "C4", "E4", "G4"],
  ];
  const roots = ["F2", "E2", "D2", "C2"];
  const arpNotes = arp({
    chords: [
      ["F4", "A4", "C5", "E5"],
      ["E4", "G4", "B4", "D5"],
      ["D4", "F4", "A4", "C5"],
      ["C4", "E4", "G4", "B4"],
    ],
    count: 8,
    order: "02132031",
  });

  const epiano: NoteObject[] = [];
  const pad: NoteObject[] = [];
  const bass: NoteObject[] = [];
  const pluck: NoteObject[] = [];
  const kick: NoteObject[] = [];
  const snare: NoteObject[] = [];
  const hat: NoteObject[] = [];

  // Opening: intimate Rhodes chords + delicate bell droplets
  epiano.push(...chordBars(bars.opening, chordsWarm, 92, "x--x--x-"));
  pad.push(...chordBars(bars.opening, chordsWarm, 52));
  bass.push(
    ...restBars(1),
    ...rootLine(bars.opening - 1, roots, "x-------", "8n", 76)
  );
  pluck.push(...arpBars(bars.opening, arpNotes, "x---x---", "8n", 62));
  kick.push(...restBars(bars.opening));
  snare.push(...restBars(bars.opening));
  hat.push(...restBars(2), ...drumBars(bars.opening - 2, "-x-x-x-x", "8n", 44));

  // Architecture: relaxed head-nod lo-fi beat enters
  epiano.push(...chordBars(bars.architecture, chordsWarm, 88, "x---x-x-"));
  pad.push(...chordBars(bars.architecture, chordsWarm, 46));
  bass.push(...rootLine(bars.architecture, roots, "x---x--x", "8n", 92));
  pluck.push(
    ...melodyBars(
      bars.architecture,
      ["C5", "A4", "G4", "F4", "E4", "G4"],
      "x---x-x-",
      68
    )
  );
  kick.push(...drumBars(bars.architecture, "x----x--", "8n", 88));
  snare.push(...drumBars(bars.architecture, "--x---x-", "8n", 68));
  hat.push(...drumBars(bars.architecture, "x-x-x-x-", "8n", 56));

  // Body Pose: smooth Rhodes groove → lush chords on 6-DOF Hero
  const poseCalm = Math.min(bars.bodyPose - 3, 6);
  const poseHero = bars.bodyPose - poseCalm;
  epiano.push(
    ...chordBars(poseCalm, chordsWarm, 86, "x--x--x-"),
    ...chordBars(poseHero, chordsLush, 98, "x-x-x--x")
  );
  pad.push(
    ...chordBars(poseCalm, chordsWarm, 48),
    ...chordBars(poseHero, chordsLush, 64)
  );
  bass.push(
    ...rootLine(poseCalm, roots, "x--x--x-", "8n", 90),
    ...rootLine(poseHero, roots, "x-x--x-x", "8n", 98)
  );
  pluck.push(
    ...melodyBars(
      poseCalm,
      ["A4", "G4", "F4", "E4", "D4", "F4"],
      "x----x--",
      68
    ),
    ...melodyBars(
      poseHero,
      ["E5", "C5", "A4", "G4", "A4", "C5"],
      "x-x--x-x",
      84
    )
  );
  kick.push(
    ...drumBars(poseCalm, "x----x--", "8n", 90),
    ...drumBars(poseHero, "x--x-x--", "8n", 96)
  );
  snare.push(
    ...drumBars(poseCalm, "--x---x-", "8n", 70),
    ...drumBars(poseHero, "--x---x-", "8n", 78)
  );
  hat.push(
    ...drumBars(poseCalm, "x-x-x-x-", "8n", 58),
    ...drumBars(poseHero, "x-xxx-xx", "8n", 66)
  );

  // Gamepad: bouncy, warm playful Rhodes + pluck call-and-response
  epiano.push(...chordBars(bars.gamepad, chordsWarm, 90, "x-x---x-"));
  pad.push(...chordBars(bars.gamepad, chordsWarm, 48));
  bass.push(...rootLine(bars.gamepad, roots, "x--x-x--", "8n", 94));
  pluck.push(
    ...melodyBars(
      bars.gamepad,
      ["F4", "A4", "C5", "D5", "C5", "A4", "G4", "A4"],
      "-x-x--x-",
      80
    )
  );
  kick.push(...drumBars(bars.gamepad, "x--x-x--", "8n", 92));
  snare.push(...drumBars(bars.gamepad, "--x---x-", "8n", 74));
  hat.push(...drumBars(bars.gamepad, "x-x-x-xx", "8n", 62));

  // Sequences: ultra-gentle Rhodes sustained chords only (leaves space for hub bleeps)
  epiano.push(...chordBars(bars.sequences, chordsWarm, 72));
  pad.push(...restBars(bars.sequences));
  bass.push(...rootLine(bars.sequences, roots, "x-------", "8n", 68));
  pluck.push(...restBars(bars.sequences));
  kick.push(...drumBars(bars.sequences, "x-------", "8n", 56));
  snare.push(...restBars(bars.sequences));
  hat.push(...drumBars(bars.sequences, "--x---x-", "8n", 40));

  // Gaits: steady warm shuffle → fuller Rhodes & bell melody for Trot & Omni
  const crawl = 3;
  const trot = 3;
  const omni = Math.max(1, bars.gaits - crawl - trot);
  epiano.push(
    ...chordBars(crawl, chordsWarm, 86, "x---x---"),
    ...chordBars(trot, chordsLush, 94, "x--x--x-"),
    ...chordBars(omni, chordsLush, 100, "x-x-x--x")
  );
  pad.push(
    ...chordBars(crawl, chordsWarm, 48),
    ...chordBars(trot, chordsLush, 60),
    ...chordBars(omni, chordsLush, 68)
  );
  bass.push(
    ...rootLine(crawl, roots, "x---x---", "8n", 88),
    ...rootLine(trot, roots, "x--x-x--", "8n", 96),
    ...rootLine(omni, roots, "x-x--x-x", "8n", 104)
  );
  pluck.push(
    ...restBars(crawl),
    ...melodyBars(trot, ["C5", "D5", "E5", "C5", "A4", "G4"], "x-x--x--", 80),
    ...melodyBars(
      omni,
      ["F5", "E5", "C5", "A4", "G4", "A4", "C5", "E5"],
      "x-x-x-x-",
      88
    )
  );
  kick.push(
    ...drumBars(crawl, "x---x---", "8n", 86),
    ...drumBars(trot, "x--x-x--", "8n", 96),
    ...drumBars(omni, "x-x--x-x", "8n", 102)
  );
  snare.push(
    ...drumBars(crawl, "--x---x-", "8n", 66),
    ...drumBars(trot, "--x---x-", "8n", 76),
    ...drumBars(omni, "--x---x-", "8n", 82)
  );
  hat.push(
    ...drumBars(crawl, "x-x-x-x-", "8n", 54),
    ...drumBars(trot, "x-xxx-xx", "8n", 66),
    ...drumBars(omni, "xxxxxxxxxxxxxxxx", "16n", 68)
  );

  // Outro: warm resolving Fmaj7 Rhodes chord fading peacefully
  const resolveBars = Math.max(1, bars.outro - 1);
  epiano.push(
    ...chordBars(resolveBars, chordsWarm, 82, "x---x---"),
    ...clip({ notes: [chordsWarm[0]!], pattern: "x", subdiv: "1m", amp: 76 })
  );
  pad.push(...chordBars(bars.outro, chordsWarm, 46));
  bass.push(
    ...rootLine(resolveBars, roots, "x-------", "8n", 70),
    ...clip({ notes: ["F2"], pattern: "x", subdiv: "1m", amp: 64 })
  );
  pluck.push(
    ...arpBars(resolveBars, arpNotes, "x-------", "8n", 56),
    ...restBars(1)
  );
  kick.push(...restBars(bars.outro));
  snare.push(...restBars(bars.outro));
  hat.push(...restBars(bars.outro));

  return [
    {
      name: "epiano",
      instrument: "epiano",
      clips: epiano,
      gain: 0.92,
      pan: -0.08,
      delaySend: 0.18,
    },
    {
      name: "pad",
      instrument: "pad",
      clips: pad,
      gain: 0.48,
      pan: 0.08,
      delaySend: 0.24,
    },
    {
      name: "bass",
      instrument: "bass",
      clips: bass,
      gain: 0.88,
      pan: 0,
      delaySend: 0,
    },
    {
      name: "pluck",
      instrument: "pluck",
      clips: pluck,
      gain: 0.68,
      pan: 0.16,
      delaySend: 0.34,
    },
    {
      name: "kick",
      instrument: "kick",
      clips: kick,
      gain: 0.86,
      pan: 0,
      delaySend: 0,
    },
    {
      name: "snare",
      instrument: "snare",
      clips: snare,
      gain: 0.58,
      pan: 0.1,
      delaySend: 0.12,
    },
    {
      name: "hat",
      instrument: "hat",
      clips: hat,
      gain: 0.44,
      pan: -0.2,
      delaySend: 0,
    },
  ];
}

// ---------------------------------------------------------------------------
// 3. Kinetic Minimal (128 BPM, A minor) — sleek, driving robotics synth pulse
// ---------------------------------------------------------------------------

function buildKineticMinimalScore(): readonly SynthTrack[] {
  const bars = sceneBars(128);

  // Sleek modern minor progression: Am9 → Fmaj7 → Cmaj7 → G6
  const chordsDark = [
    ["A2", "E3", "G3", "B3"],
    ["F2", "C3", "E3", "A3"],
    ["C3", "G3", "B3", "E4"],
    ["G2", "D3", "E3", "B3"],
  ];
  const chordsLift = [
    ["A2", "E3", "B3", "C4"],
    ["F2", "C3", "A3", "E4"],
    ["C3", "G3", "D4", "E4"],
    ["G2", "D3", "B3", "E4"],
  ];
  const roots = ["A1", "F1", "C2", "G1"];
  const seqRoots = ["A2", "F2", "C3", "G2"];
  const arpNotes = arp({
    chords: [
      ["A3", "C4", "E4", "B4"],
      ["F3", "A3", "C4", "E4"],
      ["C4", "E4", "G4", "B4"],
      ["G3", "B3", "D4", "E4"],
    ],
    count: 8,
    order: "01230213",
  });

  const pad: NoteObject[] = [];
  const bass: NoteObject[] = [];
  const seq: NoteObject[] = [];
  const arpTrack: NoteObject[] = [];
  const kick: NoteObject[] = [];
  const snare: NoteObject[] = [];
  const hat: NoteObject[] = [];

  // Opening: atmospheric minor pad + hypnotic 16th sequencer pulse fading in
  pad.push(...chordBars(bars.opening, chordsDark, 84));
  bass.push(
    ...restBars(2),
    ...rootLine(bars.opening - 2, roots, "x-------", "8n", 82)
  );
  seq.push(...rootLine(bars.opening, seqRoots, "x-x-x-x-x-x-x-x-", "16n", 72));
  arpTrack.push(
    ...restBars(2),
    ...arpBars(bars.opening - 2, arpNotes, "x-x-x-x-", "8n", 68)
  );
  kick.push(...restBars(bars.opening));
  snare.push(...restBars(bars.opening));
  hat.push(
    ...restBars(2),
    ...drumBars(bars.opening - 2, "--x---x---x---x-", "16n", 60)
  );

  // Architecture: precision 4-on-the-floor pulse + crisp analog sequencer
  pad.push(...chordBars(bars.architecture, chordsDark, 72));
  bass.push(...rootLine(bars.architecture, roots, "x-x-x-x-", "8n", 94));
  seq.push(
    ...rootLine(bars.architecture, seqRoots, "x-xx-x-xx-xx-x-x", "16n", 86)
  );
  arpTrack.push(...arpBars(bars.architecture, arpNotes, "x--x--x-", "8n", 74));
  kick.push(...drumBars(bars.architecture, "x-x-x-x-", "8n", 96));
  snare.push(...drumBars(bars.architecture, "--x---x-", "8n", 70));
  hat.push(...drumBars(bars.architecture, "-x-x-x-x", "8n", 72));

  // Body Pose: locked minimal groove → soaring 6-DOF Hero section
  const poseCalm = Math.min(bars.bodyPose - 4, 9);
  const poseHero = bars.bodyPose - poseCalm;
  pad.push(
    ...chordBars(poseCalm, chordsDark, 76),
    ...chordBars(poseHero, chordsLift, 96)
  );
  bass.push(
    ...rootLine(poseCalm, roots, "x-x-x-x-", "8n", 96),
    ...rootLine(poseHero, roots, "xxxxxxxx", "8n", 108)
  );
  seq.push(
    ...rootLine(poseCalm, seqRoots, "x-x-x-xx-x-x-x--", "16n", 84),
    ...rootLine(poseHero, seqRoots, "xx-xxx-xxx-xxx-x", "16n", 98)
  );
  arpTrack.push(
    ...arpBars(poseCalm, arpNotes, "x-x-x-x-", "8n", 76),
    ...arpBars(poseHero, arpNotes, "xxxxxxxxxxxxxxxx", "16n", 88)
  );
  kick.push(
    ...drumBars(poseCalm, "x-x-x-x-", "8n", 98),
    ...drumBars(poseHero, "x-x-x-x-", "8n", 110)
  );
  snare.push(
    ...drumBars(poseCalm, "--x---x-", "8n", 74),
    ...drumBars(poseHero, "--x---x-", "8n", 88)
  );
  hat.push(
    ...drumBars(poseCalm, "-x-x-x-x", "8n", 74),
    ...drumBars(poseHero, "xxxxxxxxxxxxxxxx", "16n", 80)
  );

  // Gamepad: agile syncopated groove
  pad.push(...chordBars(bars.gamepad, chordsDark, 78));
  bass.push(...rootLine(bars.gamepad, roots, "x--xx-x-", "8n", 100));
  seq.push(...rootLine(bars.gamepad, seqRoots, "x-xx--xxx-xx--x-", "16n", 92));
  arpTrack.push(...arpBars(bars.gamepad, arpNotes, "x-x--x-x", "8n", 84));
  kick.push(...drumBars(bars.gamepad, "x-x-x-x-", "8n", 100));
  snare.push(...drumBars(bars.gamepad, "--x---x-", "8n", 82));
  hat.push(...drumBars(bars.gamepad, "-x-x-xxx", "8n", 76));

  // Sequences: minimal sub + soft pad so LEGO hub speaker bleeps cut cleanly
  pad.push(...chordBars(bars.sequences, chordsDark, 64));
  bass.push(...rootLine(bars.sequences, roots, "x-------", "8n", 76));
  seq.push(...restBars(bars.sequences));
  arpTrack.push(...restBars(bars.sequences));
  kick.push(...drumBars(bars.sequences, "x---x---", "8n", 64));
  snare.push(...restBars(bars.sequences));
  hat.push(...drumBars(bars.sequences, "--x---x-", "8n", 48));

  // Gaits: Crawl tension → Trot drive → Omnidirectional full kinetic peak
  const crawl = 4;
  const trot = 5;
  const omni = Math.max(1, bars.gaits - crawl - trot);
  pad.push(
    ...chordBars(crawl, chordsDark, 76),
    ...chordBars(trot, chordsLift, 92),
    ...chordBars(omni, chordsLift, 102)
  );
  bass.push(
    ...rootLine(crawl, roots, "x---x---", "8n", 92),
    ...rootLine(trot, roots, "x-x-x-x-", "8n", 106),
    ...rootLine(omni, roots, "xxxxxxxx", "8n", 114)
  );
  seq.push(
    ...rootLine(crawl, seqRoots, "x---x---x---x---", "16n", 78),
    ...rootLine(trot, seqRoots, "x-xx-x-xx-xx-x-x", "16n", 96),
    ...rootLine(omni, seqRoots, "xx-xxx-xxx-xxx-x", "16n", 106)
  );
  arpTrack.push(
    ...arpBars(crawl, arpNotes, "x---x---", "8n", 68),
    ...arpBars(trot, arpNotes, "xxxxxxxx", "8n", 86),
    ...arpBars(omni, arpNotes, "xxxxxxxxxxxxxxxx", "16n", 94)
  );
  kick.push(
    ...drumBars(crawl, "x---x---", "8n", 92),
    ...drumBars(trot, "x-x-x-x-", "8n", 108),
    ...drumBars(omni, "x-x-x-x-", "8n", 116)
  );
  snare.push(
    ...drumBars(crawl, "----x---", "8n", 68),
    ...drumBars(trot, "--x---x-", "8n", 86),
    ...drumBars(omni, "--x---x-", "8n", 94)
  );
  hat.push(
    ...drumBars(crawl, "-x-x-x-x", "8n", 68),
    ...drumBars(trot, "xxxxxxxxxxxxxxxx", "16n", 82),
    ...drumBars(omni, "xxxxxxxxxxxxxxxx", "16n", 88)
  );

  // Outro: drop drums, resolve softly on Am9
  const resolveBars = Math.max(1, bars.outro - 2);
  pad.push(
    ...chordBars(resolveBars, chordsDark, 80),
    ...clip({ notes: [chordsDark[0]!], pattern: "x_", subdiv: "1m", amp: 74 })
  );
  bass.push(
    ...rootLine(resolveBars, roots, "x-------", "8n", 76),
    ...clip({ notes: ["A1"], pattern: "x_", subdiv: "1m", amp: 66 })
  );
  seq.push(
    ...rootLine(resolveBars, seqRoots, "x---x---x---x---", "16n", 58),
    ...restBars(2)
  );
  arpTrack.push(
    ...arpBars(resolveBars, arpNotes, "x---x---", "8n", 60),
    ...restBars(2)
  );
  kick.push(...restBars(bars.outro));
  snare.push(...restBars(bars.outro));
  hat.push(...restBars(bars.outro));

  return [
    {
      name: "pad",
      instrument: "pad",
      clips: pad,
      gain: 0.68,
      pan: 0,
      delaySend: 0.24,
    },
    {
      name: "bass",
      instrument: "bass",
      clips: bass,
      gain: 0.9,
      pan: 0,
      delaySend: 0,
    },
    {
      name: "seq",
      instrument: "seq",
      clips: seq,
      gain: 0.68,
      pan: -0.16,
      delaySend: 0.26,
    },
    {
      name: "arp",
      instrument: "arp",
      clips: arpTrack,
      gain: 0.58,
      pan: 0.16,
      delaySend: 0.32,
    },
    {
      name: "kick",
      instrument: "kick",
      clips: kick,
      gain: 0.96,
      pan: 0,
      delaySend: 0,
    },
    {
      name: "snare",
      instrument: "snare",
      clips: snare,
      gain: 0.64,
      pan: 0.06,
      delaySend: 0.1,
    },
    {
      name: "hat",
      instrument: "hat",
      clips: hat,
      gain: 0.54,
      pan: -0.18,
      delaySend: 0,
    },
  ];
}

export const SCRIBBLETUNE_SCORES: readonly ScoreDefinition[] = [
  {
    id: "scribbletune",
    filename: "scribbletune-score",
    bpm: 120,
    description: "Bright Maker — 120 BPM D major electronic groove",
    buildTracks: buildBrightMakerScore,
  },
  {
    id: "scribbletune-lofi",
    filename: "scribbletune-lofi",
    bpm: 90,
    description: "Workshop Lo-Fi — 90 BPM F major warm Rhodes & laid-back beat",
    buildTracks: buildWorkshopLofiScore,
  },
  {
    id: "scribbletune-kinetic",
    filename: "scribbletune-kinetic",
    bpm: 128,
    description: "Kinetic Minimal — 128 BPM A minor driving synth pulse",
    buildTracks: buildKineticMinimalScore,
  },
];
