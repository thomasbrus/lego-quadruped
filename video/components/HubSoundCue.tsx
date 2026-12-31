import type { SpeakerTone } from "pybricks-direct";
import { Audio } from "remotion";

const SAMPLE_RATE = 22050;
const ATTACK_SEC = 0.006;
const RELEASE_SEC = 0.012;
const AMPLITUDE = 0.42;

const wavCache = new Map<string, string>();

function encodeBase64(bytes: Uint8Array): string {
  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}

/**
 * Synthesizes a `SpeakerTone[]` sequence into a base64 PCM WAV data URI
 * matching the triangle-wave timbre and envelope of `HubSpeakerSynth`.
 */
export function tonesToWavDataUri(tones: readonly SpeakerTone[]): string {
  const key = tones.map((t) => `${t.frequency}:${t.durationMs}`).join(",");
  const cached = wavCache.get(key);
  if (cached) return cached;

  const totalSamples = tones.reduce((sum, tone) => {
    const durationSec = Math.max(0, tone.durationMs) / 1000;
    return sum + Math.round(durationSec * SAMPLE_RATE);
  }, 0);

  const dataByteLength = totalSamples * 2;
  const buffer = new ArrayBuffer(44 + dataByteLength);
  const view = new DataView(buffer);

  const writeAscii = (offset: number, text: string) => {
    for (let i = 0; i < text.length; i++) {
      view.setUint8(offset + i, text.charCodeAt(i));
    }
  };

  // Standard 16-bit mono PCM WAV header
  writeAscii(0, "RIFF");
  view.setUint32(4, 36 + dataByteLength, true);
  writeAscii(8, "WAVE");
  writeAscii(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // Mono
  view.setUint32(24, SAMPLE_RATE, true);
  view.setUint32(28, SAMPLE_RATE * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeAscii(36, "data");
  view.setUint32(40, dataByteLength, true);

  let sampleOffset = 0;
  for (const tone of tones) {
    const durationSec = Math.max(0, tone.durationMs) / 1000;
    const count = Math.round(durationSec * SAMPLE_RATE);
    if (count === 0) continue;

    if (tone.frequency <= 0) {
      sampleOffset += count;
      continue;
    }

    const attackSamples = Math.max(
      1,
      Math.min(Math.round(ATTACK_SEC * SAMPLE_RATE), Math.floor(count * 0.2))
    );
    const releaseSamples = Math.max(
      1,
      Math.min(Math.round(RELEASE_SEC * SAMPLE_RATE), Math.floor(count * 0.35))
    );
    const releaseStart = Math.max(attackSamples, count - releaseSamples);

    for (let i = 0; i < count; i++) {
      const t = i / SAMPLE_RATE;
      const cycle = (t * tone.frequency) % 1;
      // Triangle wave in [-1, 1]
      const tri = 4 * Math.abs(cycle - 0.5) - 1;

      let env = 1;
      if (i < attackSamples) {
        env = i / attackSamples;
      } else if (i >= releaseStart) {
        env = Math.max(0, (count - i) / releaseSamples);
      } else {
        const sustainRatio =
          (i - attackSamples) / Math.max(1, releaseStart - attackSamples);
        env = 1 - sustainRatio * 0.28;
      }

      const sample = Math.max(-1, Math.min(1, tri * env * AMPLITUDE));
      view.setInt16(
        44 + (sampleOffset + i) * 2,
        Math.round(sample * 32767),
        true
      );
    }

    sampleOffset += count;
  }

  const uri = `data:audio/wav;base64,${encodeBase64(new Uint8Array(buffer))}`;
  wavCache.set(key, uri);
  return uri;
}

export interface HubSoundCueProps {
  readonly tones: readonly SpeakerTone[];
  readonly volume?: number;
}

export function HubSoundCue({ tones, volume = 0.55 }: HubSoundCueProps) {
  if (tones.length === 0) return null;
  const src = tonesToWavDataUri(tones);
  return <Audio src={src} volume={volume} />;
}
