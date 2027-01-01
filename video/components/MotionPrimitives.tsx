import type { CSSProperties, ReactNode } from "react";
import { interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { THEME } from "../theme";

export interface FadeSlideProps {
  readonly children: ReactNode;
  readonly delayFrames?: number;
  readonly distance?: number;
  readonly style?: CSSProperties;
}

export function FadeSlide({
  children,
  delayFrames = 0,
  distance = 22,
  style,
}: FadeSlideProps) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const progress = spring({
    frame: Math.max(0, frame - delayFrames),
    fps,
    config: { damping: 200 },
  });

  const opacity = interpolate(progress, [0, 1], [0, 1]);
  const translateY = interpolate(progress, [0, 1], [distance, 0]);

  return (
    <div
      style={{
        opacity,
        transform: `translateY(${translateY}px)`,
        ...style,
      }}
    >
      {children}
    </div>
  );
}

export interface ChapterTagProps {
  readonly index: string;
  readonly label: string;
  readonly detail?: string;
  readonly delayFrames?: number;
}

export function ChapterTag({
  index,
  label,
  detail,
  delayFrames = 4,
}: ChapterTagProps) {
  return (
    <FadeSlide delayFrames={delayFrames} distance={10}>
      <div
        style={{
          display: "inline-flex",
          alignItems: "center",
          gap: 10,
          backgroundColor: "rgba(10, 10, 10, 0.78)",
          border: `1px solid ${THEME.colors.border}`,
          borderRadius: THEME.radius.pill,
          padding: "8px 16px",
          fontFamily: THEME.fontFamily,
        }}
      >
        <span
          style={{
            fontFamily: THEME.monoFamily,
            fontSize: 13,
            fontWeight: 600,
            letterSpacing: "0.08em",
            color: THEME.colors.primary,
          }}
        >
          {index}
        </span>
        <span
          style={{
            width: 1,
            height: 12,
            backgroundColor: THEME.colors.borderStrong,
          }}
        />
        <span
          style={{
            fontSize: 15,
            fontWeight: 600,
            letterSpacing: "-0.01em",
            color: THEME.colors.foreground,
          }}
        >
          {label}
        </span>
        {detail ? (
          <>
            <span
              style={{
                color: THEME.colors.subtleForeground,
                fontSize: 14,
              }}
            >
              ·
            </span>
            <span
              style={{
                fontSize: 14,
                fontWeight: 500,
                color: THEME.colors.mutedForeground,
              }}
            >
              {detail}
            </span>
          </>
        ) : null}
      </div>
    </FadeSlide>
  );
}

export const STORY_CAPTION_BAND_HEIGHT = 148;

export interface StoryCaptionProps {
  readonly text: string;
  /** Duration of the enclosing Sequence so the caption gently fades out before the cut. */
  readonly durationInFrames?: number;
  /**
   * How long the caption stays visible before fading out (seconds) so the viewer
   * can read once and then watch the rest of the shot cleanly. Set `null` to hold
   * for the full sequence duration.
   */
  readonly visibleSeconds?: number | null;
  /** Set true on full-bleed footage scenes to add a soft bottom vignette behind the text. */
  readonly scrim?: boolean;
  readonly delayFrames?: number;
}

export function StoryCaption({
  text,
  durationInFrames,
  visibleSeconds = null,
  scrim = false,
  delayFrames = 6,
}: StoryCaptionProps) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const fadeIn = interpolate(frame, [delayFrames, delayFrames + 12], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const timedFadeEnd =
    visibleSeconds !== null
      ? delayFrames + Math.round(visibleSeconds * fps)
      : undefined;
  const sequenceFadeEnd = durationInFrames ? durationInFrames - 2 : undefined;
  const fadeOutEnd =
    timedFadeEnd !== undefined && sequenceFadeEnd !== undefined
      ? Math.min(timedFadeEnd, sequenceFadeEnd)
      : (timedFadeEnd ?? sequenceFadeEnd);

  const fadeOut =
    fadeOutEnd !== undefined
      ? interpolate(frame, [fadeOutEnd - 14, fadeOutEnd], [1, 0], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        })
      : 1;

  const opacity = Math.min(fadeIn, fadeOut);
  const translateY = interpolate(
    frame,
    [delayFrames, delayFrames + 14],
    [8, 0],
    {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    }
  );

  if (opacity <= 0.001) {
    return null;
  }

  return (
    <div
      style={{
        position: "absolute",
        left: 0,
        right: 0,
        bottom: 0,
        height: STORY_CAPTION_BAND_HEIGHT,
        padding: "0 72px",
        background: scrim
          ? "linear-gradient(180deg, rgba(10,10,10,0) 0%, rgba(10,10,10,0.78) 42%, rgba(10,10,10,0.94) 100%)"
          : "linear-gradient(180deg, rgba(10,10,10,0) 0%, rgba(10,10,10,0.92) 32%)",
        opacity,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        pointerEvents: "none",
        boxSizing: "border-box",
      }}
    >
      <div
        style={{
          width: "100%",
          maxWidth: 1320,
          transform: `translateY(${translateY}px)`,
          fontFamily: THEME.fontFamily,
          fontSize: 23,
          fontWeight: 450,
          lineHeight: 1.42,
          letterSpacing: "-0.01em",
          color: THEME.colors.foreground,
          textShadow: scrim ? "0 2px 12px rgba(0,0,0,0.7)" : "none",
        }}
      >
        {text}
      </div>
    </div>
  );
}

export interface ShotProgressIndicatorProps {
  /** Zero-based index of the active shot. */
  readonly current: number;
  readonly total: number;
}

export function ShotProgressIndicator({
  current,
  total,
}: ShotProgressIndicatorProps) {
  return (
    <div
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 12,
        padding: "8px 14px",
        borderRadius: THEME.radius.pill,
        backgroundColor: "rgba(10, 10, 10, 0.78)",
        border: `1px solid ${THEME.colors.border}`,
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        {Array.from({ length: total }, (_, dotIdx) => {
          const isActive = dotIdx === current;
          return (
            <div
              key={dotIdx}
              style={{
                width: 8,
                height: 8,
                borderRadius: THEME.radius.pill,
                backgroundColor: isActive
                  ? THEME.colors.primary
                  : "rgba(255, 255, 255, 0.3)",
                boxShadow: isActive
                  ? "0 0 8px rgba(234, 179, 8, 0.45)"
                  : "none",
              }}
            />
          );
        })}
      </div>
      <span
        style={{
          width: 1,
          height: 12,
          backgroundColor: THEME.colors.borderStrong,
        }}
      />
      <span
        style={{
          fontFamily: THEME.monoFamily,
          fontSize: 13,
          fontWeight: 600,
          letterSpacing: "0.04em",
          fontVariantNumeric: "tabular-nums",
          lineHeight: 1,
        }}
      >
        <span style={{ color: THEME.colors.primary }}>{current + 1}</span>
        <span style={{ color: THEME.colors.mutedForeground }}>/{total}</span>
      </span>
    </div>
  );
}

export interface SplitFrameProps {
  readonly left: ReactNode;
  readonly right: ReactNode;
  readonly ratio?: number;
  readonly gap?: number;
  readonly padding?: number;
  readonly paddingBottom?: number;
}

export function SplitFrame({
  left,
  right,
  ratio = 0.5,
  gap = 24,
  padding = 48,
  paddingBottom,
}: SplitFrameProps) {
  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        backgroundColor: THEME.colors.background,
        paddingTop: padding,
        paddingLeft: padding,
        paddingRight: padding,
        paddingBottom: paddingBottom ?? padding,
        boxSizing: "border-box",
        display: "flex",
        gap,
      }}
    >
      <div
        style={{
          flex: ratio,
          height: "100%",
          borderRadius: THEME.radius.lg,
          overflow: "hidden",
          border: `1px solid ${THEME.colors.border}`,
        }}
      >
        {left}
      </div>
      <div
        style={{
          flex: 1 - ratio,
          height: "100%",
          borderRadius: THEME.radius.lg,
          overflow: "hidden",
          border: `1px solid ${THEME.colors.border}`,
        }}
      >
        {right}
      </div>
    </div>
  );
}

export interface AxisReadoutItem {
  readonly label: string;
  readonly unit: string;
  readonly value: number;
  readonly min: number;
  readonly max: number;
  readonly active?: boolean;
}

export function AxisTelemetryCard({
  title,
  axes,
}: {
  readonly title: string;
  readonly axes: readonly AxisReadoutItem[];
}) {
  return (
    <div
      style={{
        backgroundColor: THEME.colors.scrim,
        border: `1px solid ${THEME.colors.border}`,
        borderRadius: THEME.radius.lg,
        padding: "18px 22px",
        fontFamily: THEME.fontFamily,
        display: "flex",
        flexDirection: "column",
        gap: 12,
        minWidth: 320,
      }}
    >
      <div
        style={{
          fontFamily: THEME.monoFamily,
          fontSize: 13,
          fontWeight: 600,
          letterSpacing: "0.1em",
          textTransform: "uppercase",
          color: THEME.colors.mutedForeground,
        }}
      >
        {title}
      </div>

      {axes.map((axis) => {
        const normalized = Math.max(
          0,
          Math.min(1, (axis.value - axis.min) / (axis.max - axis.min))
        );
        const signed =
          axis.value >= 0 ? `+${axis.value.toFixed(1)}` : axis.value.toFixed(1);
        return (
          <div
            key={axis.label}
            style={{
              display: "flex",
              alignItems: "center",
              gap: 12,
            }}
          >
            <span
              style={{
                width: 56,
                fontFamily: THEME.monoFamily,
                fontSize: 14,
                fontWeight: 600,
                color: axis.active
                  ? THEME.colors.primary
                  : THEME.colors.foreground,
              }}
            >
              {axis.label}
            </span>
            <div
              style={{
                flex: 1,
                height: 6,
                borderRadius: THEME.radius.pill,
                backgroundColor: "rgba(255,255,255,0.12)",
                position: "relative",
                overflow: "hidden",
              }}
            >
              <div
                style={{
                  position: "absolute",
                  left: "50%",
                  top: 0,
                  bottom: 0,
                  width: 1,
                  backgroundColor: "rgba(255,255,255,0.28)",
                }}
              />
              <div
                style={{
                  position: "absolute",
                  left: `${Math.min(50, normalized * 100)}%`,
                  width: `${Math.abs(normalized * 100 - 50)}%`,
                  top: 0,
                  bottom: 0,
                  borderRadius: THEME.radius.pill,
                  backgroundColor: axis.active
                    ? THEME.colors.primary
                    : THEME.colors.info,
                }}
              />
            </div>
            <span
              style={{
                width: 78,
                textAlign: "right",
                fontFamily: THEME.monoFamily,
                fontSize: 14,
                color: THEME.colors.foreground,
              }}
            >
              {signed} {axis.unit}
            </span>
          </div>
        );
      })}
    </div>
  );
}

export interface TitleSlamProps {
  readonly title: string;
  readonly eyebrow?: string;
  readonly accent?: "white" | "primary";
  readonly fontSize?: number;
}

/**
 * Stark full-screen typographic slam inspired by rapid beat-locked title cards.
 * Zero fade-in: hits at full contrast on frame 0 with a tight micro-scale punch.
 */
export function TitleSlam({
  title,
  eyebrow,
  accent = "white",
  fontSize = 156,
}: TitleSlamProps) {
  const frame = useCurrentFrame();
  const scale = interpolate(frame, [0, 5], [1.07, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        backgroundColor: "#000000",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: 18,
        padding: "0 96px",
        boxSizing: "border-box",
        fontFamily: THEME.fontFamily,
      }}
    >
      {eyebrow ? (
        <div
          style={{
            fontFamily: THEME.monoFamily,
            fontSize: 22,
            fontWeight: 700,
            letterSpacing: "0.24em",
            textTransform: "uppercase",
            color: THEME.colors.primary,
          }}
        >
          {eyebrow}
        </div>
      ) : null}
      <div
        style={{
          transform: `scale(${scale})`,
          fontSize,
          fontWeight: 900,
          letterSpacing: "-0.04em",
          lineHeight: 0.94,
          textTransform: "uppercase",
          textAlign: "center",
          color:
            accent === "primary"
              ? THEME.colors.primary
              : THEME.colors.foreground,
        }}
      >
        {title}
      </div>
    </div>
  );
}

/** Pure black vacuum frame placed right before a drop or major visual hit. */
export function BlackoutHit() {
  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        backgroundColor: "#000000",
      }}
    />
  );
}

export interface WidescreenBarsProps {
  /** Bar height in px (e.g. 96 for ~2.35:1 framing on 1080p). */
  readonly height?: number;
}

export function WidescreenBars({ height = 92 }: WidescreenBarsProps) {
  if (height <= 0) return null;
  return (
    <>
      <div
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          right: 0,
          height,
          backgroundColor: "#000000",
          pointerEvents: "none",
        }}
      />
      <div
        style={{
          position: "absolute",
          bottom: 0,
          left: 0,
          right: 0,
          height,
          backgroundColor: "#000000",
          pointerEvents: "none",
        }}
      />
    </>
  );
}
