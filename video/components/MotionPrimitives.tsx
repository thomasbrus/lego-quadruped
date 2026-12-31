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

export interface SectionHeaderProps {
  readonly index: string;
  readonly eyebrow: string;
  readonly title: string;
  readonly subtitle?: string;
  readonly delayFrames?: number;
}

export function SectionHeader({
  index,
  eyebrow,
  title,
  subtitle,
  delayFrames = 6,
}: SectionHeaderProps) {
  return (
    <FadeSlide delayFrames={delayFrames}>
      <div
        style={{
          display: "inline-flex",
          flexDirection: "column",
          gap: 10,
          backgroundColor: THEME.colors.scrim,
          border: `1px solid ${THEME.colors.border}`,
          borderRadius: THEME.radius.lg,
          padding: "20px 26px",
          fontFamily: THEME.fontFamily,
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 10,
            fontFamily: THEME.monoFamily,
            fontSize: 14,
            fontWeight: 600,
            letterSpacing: "0.12em",
            textTransform: "uppercase",
            color: THEME.colors.primary,
          }}
        >
          <span>{index}</span>
          <span style={{ opacity: 0.4 }}>/</span>
          <span>{eyebrow}</span>
        </div>
        <div
          style={{
            fontSize: 34,
            fontWeight: 650,
            letterSpacing: "-0.025em",
            lineHeight: 1.1,
            color: THEME.colors.foreground,
          }}
        >
          {title}
        </div>
        {subtitle ? (
          <div
            style={{
              fontSize: 18,
              lineHeight: 1.4,
              color: THEME.colors.mutedForeground,
              maxWidth: 560,
            }}
          >
            {subtitle}
          </div>
        ) : null}
      </div>
    </FadeSlide>
  );
}

export interface SplitFrameProps {
  readonly left: ReactNode;
  readonly right: ReactNode;
  readonly ratio?: number;
  readonly gap?: number;
  readonly padding?: number;
}

export function SplitFrame({
  left,
  right,
  ratio = 0.5,
  gap = 24,
  padding = 48,
}: SplitFrameProps) {
  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        backgroundColor: THEME.colors.background,
        padding,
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
