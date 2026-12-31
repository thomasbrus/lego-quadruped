import type { NoteObject } from "scribbletune";

export const SAMPLE_RATE = 44_100;
const TICKS_PER_BEAT = 128;

export type InstrumentName =
  | "pad"
  | "epiano"
  | "bass"
  | "seq"
  | "pluck"
  | "arp"
  | "kick"
  | "snare"
  | "hat";

export interface SynthTrack {
  readonly name: string;
  readonly instrument: InstrumentName;
  readonly clips: readonly NoteObject[];
  /** Linear track gain (0..1.5). */
  readonly gain: number;
  /** Stereo pan (-1 left .. 0 center .. +1 right). */
  readonly pan?: number;
  /** Send amount to stereo delay (0..0.5). */
  readonly delaySend?: number;
}

const NOTE_SEMITONES: Record<string, number> = {
  C: 0,
  D: 2,
  E: 4,
  F: 5,
  G: 7,
  A: 9,
  B: 11,
};

export function noteToFrequency(note: string): number | null {
  const match = /^([A-Ga-g])([#b]?)(-?\d+)$/.exec(note.trim());
  if (!match?.[1] || match[2] === undefined || !match[3]) return null;
  const letter = match[1].toUpperCase();
  const accidental = match[2];
  const octave = Number(match[3]);
  const base = NOTE_SEMITONES[letter];
  if (base === undefined) return null;

  let semitone = base;
  if (accidental === "#") semitone += 1;
  else if (accidental === "b") semitone -= 1;

  const midi = (octave + 1) * 12 + semitone;
  return 440 * Math.pow(2, (midi - 69) / 12);
}

/** Deterministic PRNG (Mulberry32) so drum noise is 100% reproducible. */
function createRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
}

function panGains(pan: number): readonly [number, number] {
  const clamped = Math.max(-1, Math.min(1, pan));
  const angle = ((clamped + 1) * Math.PI) / 4;
  return [Math.cos(angle), Math.sin(angle)];
}

function addStereoSample(
  left: Float32Array,
  right: Float32Array,
  index: number,
  sample: number,
  gainL: number,
  gainR: number
): void {
  if (index < 0 || index >= left.length) return;
  left[index] = left[index]! + sample * gainL;
  right[index] = right[index]! + sample * gainR;
}

function renderPadNote(
  left: Float32Array,
  right: Float32Array,
  startSample: number,
  durationSec: number,
  freq: number,
  velocity: number,
  gainL: number,
  gainR: number
): void {
  const attackSec = Math.min(0.08, durationSec * 0.25);
  const releaseSec = 0.35;
  const totalSamples = Math.ceil((durationSec + releaseSec) * SAMPLE_RATE);

  const detuneUp = freq * 1.003;
  const detuneDown = freq * 0.997;

  for (let i = 0; i < totalSamples; i++) {
    const t = i / SAMPLE_RATE;
    let env: number;
    if (t < attackSec) {
      env = t / attackSec;
    } else if (t < durationSec) {
      env = 0.85 + 0.15 * Math.exp(-(t - attackSec) * 2.2);
    } else {
      const rel = (t - durationSec) / releaseSec;
      env = 0.85 * Math.max(0, 1 - rel) * Math.max(0, 1 - rel);
    }

    const fundamental =
      Math.sin(2 * Math.PI * freq * t) * 0.55 +
      Math.sin(2 * Math.PI * detuneUp * t) * 0.22 +
      Math.sin(2 * Math.PI * detuneDown * t) * 0.22;
    const harmonic2 =
      Math.sin(2 * Math.PI * freq * 2 * t) * 0.16 * Math.exp(-t * 1.8);
    const harmonic3 =
      Math.sin(2 * Math.PI * freq * 3 * t) * 0.05 * Math.exp(-t * 3.5);

    const sample =
      (fundamental + harmonic2 + harmonic3) * env * velocity * 0.24;
    addStereoSample(left, right, startSample + i, sample, gainL, gainR);
  }
}

function renderEpianoNote(
  left: Float32Array,
  right: Float32Array,
  startSample: number,
  durationSec: number,
  freq: number,
  velocity: number,
  gainL: number,
  gainR: number
): void {
  const attackSec = 0.012;
  const releaseSec = 0.45;
  const totalSamples = Math.ceil((durationSec + releaseSec) * SAMPLE_RATE);

  for (let i = 0; i < totalSamples; i++) {
    const t = i / SAMPLE_RATE;
    let env: number;
    if (t < attackSec) {
      env = t / attackSec;
    } else if (t < durationSec) {
      env = Math.exp(-(t - attackSec) * 1.15);
    } else {
      const held = Math.exp(-(durationSec - attackSec) * 1.15);
      const rel = (t - durationSec) / releaseSec;
      env = held * Math.max(0, 1 - rel) * Math.max(0, 1 - rel);
    }

    // Warm Rhodes-like body + gentle tremolo + soft metallic tine transient
    const tremolo = 0.92 + 0.08 * Math.sin(2 * Math.PI * 3.8 * t);
    const body =
      Math.sin(2 * Math.PI * freq * t) * 0.72 +
      Math.sin(2 * Math.PI * freq * 2 * t) * 0.14 * Math.exp(-t * 2.5);
    const tine =
      Math.sin(2 * Math.PI * freq * 7 * t) * 0.07 * Math.exp(-t * 26);

    const sample = (body + tine) * tremolo * env * velocity * 0.28;
    addStereoSample(left, right, startSample + i, sample, gainL, gainR);
  }
}

function renderSeqNote(
  left: Float32Array,
  right: Float32Array,
  startSample: number,
  durationSec: number,
  freq: number,
  velocity: number,
  gainL: number,
  gainR: number
): void {
  const totalSec = Math.min(durationSec + 0.06, 0.32);
  const totalSamples = Math.ceil(totalSec * SAMPLE_RATE);

  for (let i = 0; i < totalSamples; i++) {
    const t = i / SAMPLE_RATE;
    const attack = t < 0.003 ? t / 0.003 : 1;
    const env = attack * Math.exp(-t * 14);
    const filt = Math.exp(-t * 18);

    // Band-limited analog-style sawtooth harmonics with snappy filter decay
    const h1 = Math.sin(2 * Math.PI * freq * t) * 0.55;
    const h2 = Math.sin(2 * Math.PI * freq * 2 * t) * (0.28 * filt + 0.08);
    const h3 = Math.sin(2 * Math.PI * freq * 3 * t) * 0.2 * filt;
    const h4 = Math.sin(2 * Math.PI * freq * 4 * t) * 0.12 * filt * filt;

    const sample = (h1 + h2 + h3 + h4) * env * velocity * 0.36;
    addStereoSample(left, right, startSample + i, sample, gainL, gainR);
  }
}

function renderBassNote(
  left: Float32Array,
  right: Float32Array,
  startSample: number,
  durationSec: number,
  freq: number,
  velocity: number,
  gainL: number,
  gainR: number
): void {
  const attackSec = 0.008;
  const releaseSec = 0.08;
  const totalSamples = Math.ceil((durationSec + releaseSec) * SAMPLE_RATE);

  for (let i = 0; i < totalSamples; i++) {
    const t = i / SAMPLE_RATE;
    let env: number;
    if (t < attackSec) {
      env = t / attackSec;
    } else if (t < durationSec) {
      env = 0.65 + 0.35 * Math.exp(-(t - attackSec) * 8);
    } else {
      const rel = (t - durationSec) / releaseSec;
      env = 0.65 * Math.max(0, 1 - rel);
    }

    const brightness = Math.exp(-t * 10);
    const sub = Math.sin(2 * Math.PI * freq * t) * 0.72;
    const second =
      Math.sin(2 * Math.PI * freq * 2 * t) * (0.22 + 0.18 * brightness);
    const third = Math.sin(2 * Math.PI * freq * 3 * t) * 0.12 * brightness;

    const sample = (sub + second + third) * env * velocity * 0.42;
    addStereoSample(left, right, startSample + i, sample, gainL, gainR);
  }
}

function renderPluckNote(
  left: Float32Array,
  right: Float32Array,
  startSample: number,
  durationSec: number,
  freq: number,
  velocity: number,
  gainL: number,
  gainR: number,
  isArp: boolean
): void {
  const decayRate = isArp ? 10 : 6.5;
  const totalSec = Math.min(durationSec + 0.45, isArp ? 0.55 : 0.9);
  const totalSamples = Math.ceil(totalSec * SAMPLE_RATE);
  const modRatio = isArp ? 3 : 2;
  const modIndex = isArp ? 1.1 : 1.6;

  for (let i = 0; i < totalSamples; i++) {
    const t = i / SAMPLE_RATE;
    const attack = t < 0.004 ? t / 0.004 : 1;
    const env = attack * Math.exp(-t * decayRate);
    const modEnv = Math.exp(-t * (decayRate * 2.2));
    const mod = Math.sin(2 * Math.PI * freq * modRatio * t) * modIndex * modEnv;
    const carrier = Math.sin(2 * Math.PI * freq * t + mod);

    const sample = carrier * env * velocity * (isArp ? 0.22 : 0.3);
    addStereoSample(left, right, startSample + i, sample, gainL, gainR);
  }
}

function renderKick(
  left: Float32Array,
  right: Float32Array,
  startSample: number,
  velocity: number,
  gainL: number,
  gainR: number
): void {
  const totalSamples = Math.ceil(0.24 * SAMPLE_RATE);
  let phase = 0;

  for (let i = 0; i < totalSamples; i++) {
    const t = i / SAMPLE_RATE;
    const pitch = 44 + 105 * Math.exp(-t * 36);
    phase += (2 * Math.PI * pitch) / SAMPLE_RATE;
    const env = Math.exp(-t * 14);
    const click = Math.exp(-t * 220) * Math.sin(2 * Math.PI * 1400 * t) * 0.18;
    const sample = (Math.sin(phase) * env + click) * velocity * 0.62;
    addStereoSample(left, right, startSample + i, sample, gainL, gainR);
  }
}

function renderSnare(
  left: Float32Array,
  right: Float32Array,
  startSample: number,
  velocity: number,
  gainL: number,
  gainR: number,
  rng: () => number
): void {
  const totalSamples = Math.ceil(0.16 * SAMPLE_RATE);
  let prevNoise = 0;

  for (let i = 0; i < totalSamples; i++) {
    const t = i / SAMPLE_RATE;
    const white = rng() * 2 - 1;
    // Simple high-pass emphasis for crisp snare snap
    const hpNoise = white - prevNoise * 0.72;
    prevNoise = white;

    const body =
      Math.sin(2 * Math.PI * (195 - 45 * Math.min(1, t * 20)) * t) *
      Math.exp(-t * 28);
    const noise = hpNoise * Math.exp(-t * 24) * 0.55;
    const sample = (body * 0.45 + noise) * velocity * 0.34;
    addStereoSample(left, right, startSample + i, sample, gainL, gainR);
  }
}

function renderHat(
  left: Float32Array,
  right: Float32Array,
  startSample: number,
  velocity: number,
  gainL: number,
  gainR: number,
  rng: () => number
): void {
  const totalSamples = Math.ceil(0.065 * SAMPLE_RATE);
  let prev = 0;
  let prev2 = 0;

  for (let i = 0; i < totalSamples; i++) {
    const t = i / SAMPLE_RATE;
    const white = rng() * 2 - 1;
    // Double high-pass difference for airy metallic shimmer
    const hp = white - 1.4 * prev + 0.5 * prev2;
    prev2 = prev;
    prev = white;

    const env = Math.exp(-t * 72);
    const sample = hp * env * velocity * 0.14;
    addStereoSample(left, right, startSample + i, sample, gainL, gainR);
  }
}

function applyStereoDelay(
  dryL: Float32Array,
  dryR: Float32Array,
  sendL: Float32Array,
  sendR: Float32Array,
  bpm: number
): void {
  // Dotted-eighth / quarter ping-pong delay locked to tempo
  const delaySamplesL = Math.round((60 / bpm) * 0.75 * SAMPLE_RATE);
  const delaySamplesR = Math.round((60 / bpm) * 0.5 * SAMPLE_RATE);
  const feedback = 0.28;

  const wetL = new Float32Array(sendL.length);
  const wetR = new Float32Array(sendR.length);

  for (let i = 0; i < sendL.length; i++) {
    const tapL =
      i >= delaySamplesL
        ? sendL[i - delaySamplesL]! + wetR[i - delaySamplesL]! * feedback
        : 0;
    const tapR =
      i >= delaySamplesR
        ? sendR[i - delaySamplesR]! + wetL[i - delaySamplesR]! * feedback
        : 0;
    wetL[i] = tapL;
    wetR[i] = tapR;
    dryL[i] = dryL[i]! + tapL * 0.45;
    dryR[i] = dryR[i]! + tapR * 0.45;
  }
}

export function renderTracksToStereoPcm(
  tracks: readonly SynthTrack[],
  bpm: number,
  durationSeconds: number
): { readonly left: Float32Array; readonly right: Float32Array } {
  const totalSamples = Math.ceil(durationSeconds * SAMPLE_RATE);
  const masterL = new Float32Array(totalSamples);
  const masterR = new Float32Array(totalSamples);
  const delaySendL = new Float32Array(totalSamples);
  const delaySendR = new Float32Array(totalSamples);

  const secondsPerTick = 60 / bpm / TICKS_PER_BEAT;
  const rng = createRng(2026_1231);

  for (const track of tracks) {
    const [basePanL, basePanR] = panGains(track.pan ?? 0);
    const delaySend = track.delaySend ?? 0;
    const trackL = new Float32Array(totalSamples);
    const trackR = new Float32Array(totalSamples);

    let tickCursor = 0;
    let noteIndex = 0;

    for (const item of track.clips) {
      const startSec = tickCursor * secondsPerTick;
      const durSec = item.length * secondsPerTick;
      const startSample = Math.round(startSec * SAMPLE_RATE);
      const velocity = Math.max(0, Math.min(1, item.level / 127));

      if (item.note && item.note.length > 0 && startSample < totalSamples) {
        if (track.instrument === "kick") {
          renderKick(trackL, trackR, startSample, velocity, basePanL, basePanR);
        } else if (track.instrument === "snare") {
          renderSnare(
            trackL,
            trackR,
            startSample,
            velocity,
            basePanL,
            basePanR,
            rng
          );
        } else if (track.instrument === "hat") {
          renderHat(
            trackL,
            trackR,
            startSample,
            velocity,
            basePanL,
            basePanR,
            rng
          );
        } else {
          // Slight alternating stereo spread on arp notes for width
          const arpOffset =
            track.instrument === "arp"
              ? noteIndex % 2 === 0
                ? -0.22
                : 0.22
              : 0;
          const [gL, gR] = panGains((track.pan ?? 0) + arpOffset);
          const chordScale = 1 / Math.sqrt(item.note.length);

          for (const noteName of item.note) {
            const freq = noteToFrequency(noteName);
            if (!freq) continue;
            const noteVel = velocity * chordScale;

            if (track.instrument === "pad") {
              renderPadNote(
                trackL,
                trackR,
                startSample,
                durSec,
                freq,
                noteVel,
                gL,
                gR
              );
            } else if (track.instrument === "epiano") {
              renderEpianoNote(
                trackL,
                trackR,
                startSample,
                durSec,
                freq,
                noteVel,
                gL,
                gR
              );
            } else if (track.instrument === "bass") {
              renderBassNote(
                trackL,
                trackR,
                startSample,
                durSec,
                freq,
                noteVel,
                gL,
                gR
              );
            } else if (track.instrument === "seq") {
              renderSeqNote(
                trackL,
                trackR,
                startSample,
                durSec,
                freq,
                noteVel,
                gL,
                gR
              );
            } else {
              renderPluckNote(
                trackL,
                trackR,
                startSample,
                durSec,
                freq,
                noteVel,
                gL,
                gR,
                track.instrument === "arp"
              );
            }
          }
        }
        noteIndex += 1;
      }

      tickCursor += item.length;
    }

    for (let i = 0; i < totalSamples; i++) {
      const l = trackL[i]! * track.gain;
      const r = trackR[i]! * track.gain;
      masterL[i] = masterL[i]! + l;
      masterR[i] = masterR[i]! + r;
      if (delaySend > 0) {
        delaySendL[i] = delaySendL[i]! + l * delaySend;
        delaySendR[i] = delaySendR[i]! + r * delaySend;
      }
    }
  }

  applyStereoDelay(masterL, masterR, delaySendL, delaySendR, bpm);

  // Soft saturation + peak normalization to -1 dBFS (0.89)
  let peak = 0;
  for (let i = 0; i < totalSamples; i++) {
    const l = Math.tanh(masterL[i]!);
    const r = Math.tanh(masterR[i]!);
    masterL[i] = l;
    masterR[i] = r;
    peak = Math.max(peak, Math.abs(l), Math.abs(r));
  }

  if (peak > 0.001) {
    const norm = 0.89 / peak;
    for (let i = 0; i < totalSamples; i++) {
      masterL[i] = masterL[i]! * norm;
      masterR[i] = masterR[i]! * norm;
    }
  }

  return { left: masterL, right: masterR };
}

export function encodeStereoWav(
  left: Float32Array,
  right: Float32Array
): Buffer {
  const numFrames = left.length;
  const numChannels = 2;
  const bitsPerSample = 16;
  const byteRate = (SAMPLE_RATE * numChannels * bitsPerSample) / 8;
  const blockAlign = (numChannels * bitsPerSample) / 8;
  const dataSize = numFrames * blockAlign;

  const buffer = Buffer.alloc(44 + dataSize);
  buffer.write("RIFF", 0);
  buffer.writeUInt32LE(36 + dataSize, 4);
  buffer.write("WAVE", 8);
  buffer.write("fmt ", 12);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20); // PCM
  buffer.writeUInt16LE(numChannels, 22);
  buffer.writeUInt32LE(SAMPLE_RATE, 24);
  buffer.writeUInt32LE(byteRate, 28);
  buffer.writeUInt16LE(blockAlign, 32);
  buffer.writeUInt16LE(bitsPerSample, 34);
  buffer.write("data", 36);
  buffer.writeUInt32LE(dataSize, 40);

  let offset = 44;
  for (let i = 0; i < numFrames; i++) {
    const l = Math.max(-1, Math.min(1, left[i]!));
    const r = Math.max(-1, Math.min(1, right[i]!));
    buffer.writeInt16LE(Math.round(l * 32_767), offset);
    buffer.writeInt16LE(Math.round(r * 32_767), offset + 2);
    offset += 4;
  }

  return buffer;
}
