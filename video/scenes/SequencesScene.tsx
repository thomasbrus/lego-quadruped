import { AbsoluteFill, Sequence } from "remotion";
import { FootageSlot } from "../components/FootageSlot";
import { FadeSlide, SectionHeader } from "../components/MotionPrimitives";
import { SHOTS, seconds, type ShotSpec } from "../shots";
import { THEME } from "../theme";

interface SequenceShowcaseBeat {
  readonly shot: ShotSpec;
  readonly name: string;
  readonly detail: string;
  readonly effectsTag: string;
}

const SEQUENCE_BEATS: readonly SequenceShowcaseBeat[] = [
  {
    shot: SHOTS.seqPushups,
    name: "Push-Ups",
    detail: "Synchronized vertical travel with dynamic pitch control",
    effectsTag: "LED · AMBER · SOUND CUE",
  },
  {
    shot: SHOTS.seqWave,
    name: "Wave & Handshake",
    detail: "Center-of-mass weight shift onto 3 legs before paw lift",
    effectsTag: "MATRIX · HAPPY · PAW LIFT",
  },
  {
    shot: SHOTS.seqWiggle,
    name: "Wiggle",
    detail: "Rhythmic lateral oscillation with synchronized hub lights",
    effectsTag: "MATRIX · PLAYFUL · LOOP",
  },
  {
    shot: SHOTS.seqStretch,
    name: "Stretch",
    detail: "Low front pitch-down into full standing recovery",
    effectsTag: "LED · CYAN · RECOVERY",
  },
];

const BEAT_DURATION = seconds(5);

export function SequencesScene() {
  return (
    <AbsoluteFill style={{ backgroundColor: THEME.colors.background }}>
      {SEQUENCE_BEATS.map((beat, idx) => (
        <Sequence
          key={beat.shot.id}
          from={idx * BEAT_DURATION}
          durationInFrames={BEAT_DURATION}
        >
          <AbsoluteFill>
            <FootageSlot shot={beat.shot} />

            <div style={{ position: "absolute", top: 68, left: 68 }}>
              <SectionHeader
                index="04"
                eyebrow="Programmable Sequences"
                title={beat.name}
                subtitle={beat.detail}
                delayFrames={idx === 0 ? 6 : 2}
              />
            </div>

            {/* Progress indicator & hub effect tag */}
            <div
              style={{
                position: "absolute",
                left: 68,
                right: 68,
                bottom: 56,
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                fontFamily: THEME.fontFamily,
              }}
            >
              <FadeSlide delayFrames={6} distance={12}>
                <div style={{ display: "flex", gap: 10 }}>
                  {SEQUENCE_BEATS.map((item, dotIdx) => (
                    <div
                      key={item.shot.id}
                      style={{
                        height: 6,
                        width: dotIdx === idx ? 48 : 16,
                        borderRadius: THEME.radius.pill,
                        backgroundColor:
                          dotIdx === idx
                            ? THEME.colors.primary
                            : "rgba(255,255,255,0.24)",
                      }}
                    />
                  ))}
                </div>
              </FadeSlide>

              <FadeSlide delayFrames={8} distance={12}>
                <span
                  style={{
                    fontFamily: THEME.monoFamily,
                    fontSize: 13,
                    fontWeight: 600,
                    letterSpacing: "0.1em",
                    color: THEME.colors.foreground,
                    backgroundColor: THEME.colors.scrim,
                    border: `1px solid ${THEME.colors.border}`,
                    padding: "8px 14px",
                    borderRadius: THEME.radius.pill,
                  }}
                >
                  {beat.effectsTag}
                </span>
              </FadeSlide>
            </div>
          </AbsoluteFill>
        </Sequence>
      ))}
    </AbsoluteFill>
  );
}
