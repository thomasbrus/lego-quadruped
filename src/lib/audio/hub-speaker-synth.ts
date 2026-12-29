import { SPEAKER_DURATION_INDEFINITE, type SpeakerTone } from "pybricks-direct";

const MAX_OUTPUT_GAIN = 0.16;
const ATTACK_SEC = 0.006;
const RELEASE_SEC = 0.012;
const LOWPASS_CUTOFF_HZ = 1900;
const SCHEDULE_LEAD_SEC = 0.02;
const INDEFINITE_FALLBACK_MS = 2000;

interface ActiveVoice {
  readonly oscillator: OscillatorNode;
  readonly gain: GainNode;
}

type AudioContextConstructor = new () => AudioContext;

function resolveAudioContextConstructor(): AudioContextConstructor | null {
  if (typeof window === "undefined") return null;
  const globalAudio = window as unknown as {
    AudioContext?: AudioContextConstructor;
    webkitAudioContext?: AudioContextConstructor;
  };
  return globalAudio.AudioContext ?? globalAudio.webkitAudioContext ?? null;
}

/**
 * Lightweight Web Audio synthesizer that mirrors the LEGO SPIKE Prime / Robot Inventor
 * hub speaker by playing the same `(frequency, durationMs)` tones sent via `pybricks-direct`.
 */
export class HubSpeakerSynth {
  private ctx: AudioContext | null = null;
  private activeVoices: ActiveVoice[] = [];
  private playGeneration = 0;

  private ensureContext(): AudioContext | null {
    if (this.ctx) return this.ctx;

    const Ctor = resolveAudioContextConstructor();
    if (!Ctor) return null;

    try {
      this.ctx = new Ctor();
      return this.ctx;
    } catch {
      return null;
    }
  }

  public playTones(tones: readonly SpeakerTone[], volume = 100): void {
    this.stop();
    if (tones.length === 0) return;

    const clampedVolume = Math.max(0, Math.min(100, volume));
    if (clampedVolume <= 0) return;

    const ctx = this.ensureContext();
    if (!ctx) return;

    const generation = ++this.playGeneration;
    const schedule = () => {
      if (this.playGeneration !== generation || this.ctx !== ctx) return;
      this.scheduleTones(ctx, tones, clampedVolume);
    };

    if (ctx.state === "suspended") {
      void ctx
        .resume()
        .then(schedule)
        .catch(() => {});
      return;
    }

    schedule();
  }

  private scheduleTones(
    ctx: AudioContext,
    tones: readonly SpeakerTone[],
    clampedVolume: number
  ): void {
    const peakGain = MAX_OUTPUT_GAIN * (clampedVolume / 100);
    const sustainGain = peakGain * 0.72;
    let cursorSec = ctx.currentTime + SCHEDULE_LEAD_SEC;

    for (const tone of tones) {
      if (tone.durationMs === 0) continue;

      const isIndefinite =
        tone.durationMs < 0 || tone.durationMs === SPEAKER_DURATION_INDEFINITE;
      const durationSec =
        (isIndefinite ? INDEFINITE_FALLBACK_MS : tone.durationMs) / 1000;

      if (tone.frequency <= 0) {
        cursorSec += durationSec;
        continue;
      }

      const oscillator = ctx.createOscillator();
      oscillator.type = "triangle";
      oscillator.frequency.setValueAtTime(tone.frequency, cursorSec);

      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.setValueAtTime(LOWPASS_CUTOFF_HZ, cursorSec);

      const gain = ctx.createGain();
      const attackSec = Math.min(ATTACK_SEC, durationSec * 0.2);
      const releaseSec = Math.min(RELEASE_SEC, durationSec * 0.35);
      const releaseStartSec = Math.max(
        cursorSec + attackSec,
        cursorSec + durationSec - releaseSec
      );

      gain.gain.setValueAtTime(0.0001, cursorSec);
      gain.gain.linearRampToValueAtTime(peakGain, cursorSec + attackSec);
      gain.gain.linearRampToValueAtTime(sustainGain, releaseStartSec);
      gain.gain.linearRampToValueAtTime(0.0001, cursorSec + durationSec);

      oscillator.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);

      const voice: ActiveVoice = { oscillator, gain };
      this.activeVoices.push(voice);

      oscillator.onended = () => {
        const idx = this.activeVoices.indexOf(voice);
        if (idx !== -1) {
          this.activeVoices.splice(idx, 1);
        }
        oscillator.disconnect();
        filter.disconnect();
        gain.disconnect();
      };

      oscillator.start(cursorSec);
      oscillator.stop(cursorSec + durationSec + 0.005);

      cursorSec += durationSec;
    }
  }

  public stop(): void {
    this.playGeneration++;
    const voices = this.activeVoices;
    this.activeVoices = [];
    const now = this.ctx?.currentTime ?? 0;
    for (const voice of voices) {
      try {
        voice.gain.gain.cancelScheduledValues(now);
        voice.gain.gain.setValueAtTime(0.0001, now);
        voice.oscillator.stop(now + 0.005);
      } catch {
        // Voice may already have stopped.
      }
    }
  }

  public dispose(): void {
    this.stop();
    const ctx = this.ctx;
    this.ctx = null;
    if (ctx) {
      void ctx.close().catch(() => {});
    }
  }
}
