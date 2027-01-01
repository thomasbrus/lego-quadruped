import type { CSSProperties, ReactNode } from "react";
import {
  Audio,
  interpolate,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import {
  MUSIC_TRACKS,
  type MusicTrackId,
} from "../../components/BackgroundMusic";
import { THEME } from "../../theme";

export function SocialClipSoundtrack({
  track,
  gain = 0.24,
  trimBeforeSeconds,
}: {
  readonly track: MusicTrackId;
  readonly gain?: number;
  readonly trimBeforeSeconds?: number;
}) {
  const { durationInFrames, fps } = useVideoConfig();
  const fadeInFrames = Math.round(fps * 0.45);
  const fadeOutStart = durationInFrames - Math.round(fps * 0.8);
  const trimBefore =
    trimBeforeSeconds === undefined
      ? undefined
      : Math.round(trimBeforeSeconds * fps);

  return (
    <Audio
      src={staticFile(MUSIC_TRACKS[track])}
      trimBefore={trimBefore}
      loop
      volume={(frame) =>
        interpolate(
          frame,
          [0, fadeInFrames, fadeOutStart, durationInFrames],
          [0, gain, gain, 0],
          { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
        )
      }
    />
  );
}

export function SocialClipScrims() {
  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        zIndex: 2,
        pointerEvents: "none",
        background:
          "linear-gradient(180deg, rgba(0,0,0,0.64) 0%, transparent 25%, transparent 71%, rgba(0,0,0,0.76) 100%)",
      }}
    />
  );
}

export function SocialClipWindow({
  children,
  style,
}: {
  readonly children: ReactNode;
  readonly style: CSSProperties;
}) {
  return (
    <div
      style={{
        position: "absolute",
        left: 0,
        right: 0,
        zIndex: 1,
        overflow: "hidden",
        borderTop: `1px solid ${THEME.colors.borderStrong}`,
        borderBottom: `1px solid ${THEME.colors.borderStrong}`,
        ...style,
      }}
    >
      {children}
    </div>
  );
}

export const SOCIAL_DUAL_WINDOW_LAYOUT = {
  topY: 292,
  bottomY: 916,
  height: 608,
} as const;

export function SocialClipTitle({
  eyebrow = "LEGO QUADRUPED",
  title,
  hook,
  hookVisibleFrames = 90,
  hookFontSize = 74,
}: {
  readonly eyebrow?: string;
  readonly title: string;
  readonly hook?: ReactNode;
  readonly hookVisibleFrames?: number;
  readonly hookFontSize?: number;
}) {
  const frame = useCurrentFrame();
  const eyebrowOpacity = interpolate(frame, [0, 8], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const hookOpacity = hook
    ? interpolate(
        frame,
        [0, 8, hookVisibleFrames - 10, hookVisibleFrames],
        [0, 1, 1, 0],
        { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
      )
    : 0;
  const hookTranslateY = hook
    ? interpolate(
        frame,
        [0, 10, hookVisibleFrames - 10, hookVisibleFrames],
        [18, 0, 0, -8],
        { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
      )
    : 0;

  const titleStart = hook ? Math.max(0, hookVisibleFrames - 4) : 0;
  const titleOpacity = interpolate(
    frame,
    [titleStart, titleStart + 10],
    [0, 1],
    {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    }
  );
  const titleTranslateY = interpolate(
    frame,
    [titleStart, titleStart + 10],
    [12, 0],
    {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    }
  );

  return (
    <div
      style={{
        position: "absolute",
        top: 96,
        left: 72,
        right: 142,
        zIndex: 3,
        pointerEvents: "none",
      }}
    >
      <div
        style={{
          opacity: eyebrowOpacity,
          fontFamily: THEME.monoFamily,
          fontSize: 22,
          fontWeight: 700,
          lineHeight: 1.1,
          letterSpacing: "0.16em",
          textTransform: "uppercase",
          color: THEME.colors.primary,
          textShadow: "0 2px 16px rgba(0,0,0,0.75)",
          marginBottom: 12,
        }}
      >
        {eyebrow}
      </div>

      <div style={{ position: "relative" }}>
        {hook && hookOpacity > 0.001 ? (
          <div
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              right: 0,
              opacity: hookOpacity,
              transform: `translateY(${hookTranslateY}px)`,
              fontFamily: THEME.fontFamily,
              fontSize: hookFontSize,
              fontWeight: 850,
              lineHeight: 0.98,
              letterSpacing: "-0.055em",
              color: THEME.colors.foreground,
              textShadow: "0 4px 28px rgba(0,0,0,0.72)",
              whiteSpace: "pre-line",
            }}
          >
            {hook}
          </div>
        ) : null}

        {titleOpacity > 0.001 ? (
          <div
            style={{
              opacity: titleOpacity,
              transform: `translateY(${titleTranslateY}px)`,
              fontFamily: THEME.fontFamily,
              fontSize: 56,
              fontWeight: 800,
              lineHeight: 1.06,
              letterSpacing: "-0.035em",
              color: THEME.colors.foreground,
              textShadow: "0 4px 24px rgba(0,0,0,0.72)",
            }}
          >
            {title}
          </div>
        ) : null}
      </div>
    </div>
  );
}

export function SocialClipCaption({
  children,
  durationInFrames: sequenceDurationInFrames,
}: {
  readonly children: ReactNode;
  readonly durationInFrames?: number;
}) {
  const frame = useCurrentFrame();
  const { durationInFrames: compositionDurationInFrames } = useVideoConfig();
  const durationInFrames =
    sequenceDurationInFrames ?? compositionDurationInFrames;
  const fadeInEnd = Math.min(12, Math.floor(durationInFrames / 3));
  const fadeOutStart = Math.max(fadeInEnd, durationInFrames - 12);
  const opacity = interpolate(
    frame,
    [0, fadeInEnd, fadeOutStart, durationInFrames],
    [0, 1, 1, 0],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
  );
  const translateY = interpolate(frame, [0, fadeInEnd], [12, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <div
      style={{
        position: "absolute",
        left: 72,
        right: 142,
        bottom: 240,
        zIndex: 3,
        opacity,
        transform: `translateY(${translateY}px)`,
        padding: "22px 26px",
        border: `1px solid ${THEME.colors.borderStrong}`,
        borderRadius: THEME.radius.lg,
        backgroundColor: "rgba(10, 10, 10, 0.82)",
        fontFamily: THEME.fontFamily,
        fontSize: 40,
        fontWeight: 600,
        lineHeight: 1.16,
        letterSpacing: "-0.025em",
        color: THEME.colors.foreground,
        textShadow: "0 2px 14px rgba(0,0,0,0.5)",
      }}
    >
      {children}
    </div>
  );
}

export function SocialCaptionTerm({
  children,
}: {
  readonly children: ReactNode;
}) {
  return (
    <span
      style={{
        fontWeight: 500,
        color: THEME.colors.mutedForeground,
      }}
    >
      {" ("}
      <em style={{ fontStyle: "italic" }}>{children}</em>
      {")"}
    </span>
  );
}

export function SocialAngleLabel({
  children,
}: {
  readonly children: ReactNode;
}) {
  return (
    <div
      style={{
        position: "absolute",
        top: 18,
        left: 18,
        zIndex: 1,
        padding: "8px 14px",
        border: `1px solid ${THEME.colors.primaryBorder}`,
        borderRadius: THEME.radius.pill,
        backgroundColor: "rgba(10, 10, 10, 0.84)",
        fontFamily: THEME.monoFamily,
        fontSize: 23,
        fontWeight: 700,
        letterSpacing: "0.08em",
        color: THEME.colors.foreground,
      }}
    >
      {children}
    </div>
  );
}
