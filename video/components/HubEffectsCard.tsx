import type { CSSProperties } from "react";
import type { HubIndicatorsById } from "@/components/viewport/hub-visuals";
import {
  flattenDisplayMatrix,
  getOrientedMatrixPixels,
  type HubLightColor,
  type Matrix5x5,
} from "@/robot";
import { THEME } from "../theme";

export function hsvToCss(color: HubLightColor): string {
  const h = ((color.h % 360) + 360) % 360;
  const s = Math.max(0, Math.min(100, color.s)) / 100;
  const v = Math.max(0, Math.min(100, color.v)) / 100;

  const c = v * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = v - c;

  let r = 0;
  let g = 0;
  let b = 0;
  if (h < 60) {
    r = c;
    g = x;
  } else if (h < 120) {
    r = x;
    g = c;
  } else if (h < 180) {
    g = c;
    b = x;
  } else if (h < 240) {
    g = x;
    b = c;
  } else if (h < 300) {
    r = x;
    b = c;
  } else {
    r = c;
    b = x;
  }

  const to255 = (n: number) => Math.round((n + m) * 255);
  return `rgb(${to255(r)}, ${to255(g)}, ${to255(b)})`;
}

export function createHubIndicators({
  frontLight,
  rearLight,
  frontMatrix,
  rearMatrix,
}: {
  readonly frontLight: HubLightColor;
  readonly rearLight?: HubLightColor;
  readonly frontMatrix: Matrix5x5;
  readonly rearMatrix?: Matrix5x5;
}): HubIndicatorsById {
  const resolvedRearLight = rearLight ?? frontLight;
  const resolvedRearMatrix = rearMatrix ?? frontMatrix;

  return {
    front: {
      light: { on: true, ...frontLight },
      display: { pixels: getOrientedMatrixPixels(frontMatrix, 180) },
    },
    rear: {
      light: { on: true, ...resolvedRearLight },
      display: { pixels: getOrientedMatrixPixels(resolvedRearMatrix, 0) },
    },
  };
}

export interface HubEffectsCardProps {
  readonly title: string;
  readonly light: HubLightColor;
  readonly matrix: Matrix5x5;
  readonly soundLabel?: string;
  readonly soundActive?: boolean;
  readonly size?: "default" | "large";
  readonly style?: CSSProperties;
}

export function HubEffectsCard({
  title,
  light,
  matrix,
  soundLabel,
  soundActive = false,
  size = "default",
  style,
}: HubEffectsCardProps) {
  const lightCss = hsvToCss(light);
  const flatPixels = flattenDisplayMatrix(matrix);
  const isLarge = size === "large";
  const pixelSize = isLarge ? 48 : 12;

  return (
    <div
      style={{
        backgroundColor: THEME.colors.scrim,
        border: `1px solid ${THEME.colors.borderStrong}`,
        borderRadius: THEME.radius.lg,
        padding: isLarge ? "36px 44px" : "16px 20px",
        display: "flex",
        alignItems: "center",
        gap: isLarge ? 44 : 18,
        boxSizing: "border-box",
        fontFamily: THEME.fontFamily,
        boxShadow: "0 20px 50px rgba(0,0,0,0.5)",
        ...style,
      }}
    >
      {/* 5x5 LEGO Hub LED Matrix */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: `repeat(5, ${pixelSize}px)`,
          gap: isLarge ? 14 : 5,
          padding: isLarge ? 24 : 10,
          borderRadius: isLarge ? THEME.radius.lg : THEME.radius.md,
          backgroundColor: "#1a1c20",
          border: `1px solid ${THEME.colors.border}`,
          flexShrink: 0,
        }}
      >
        {flatPixels.map((brightness, idx) => {
          const level = Math.max(0, Math.min(100, brightness)) / 100;
          const glowRadius = Math.round((isLarge ? 18 : 8) * level);
          return (
            <div
              key={idx}
              style={{
                width: pixelSize,
                height: pixelSize,
                borderRadius: isLarge ? 10 : 3,
                backgroundColor:
                  level > 0
                    ? `rgba(255, 240, 170, ${0.25 + 0.75 * level})`
                    : "rgba(255, 255, 255, 0.08)",
                boxShadow:
                  level > 0.2
                    ? `0 0 ${glowRadius}px rgba(255, 224, 138, ${0.65 * level})`
                    : "none",
              }}
            />
          );
        })}
      </div>

      {/* Hub light + sound cue metadata */}
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          gap: isLarge ? 22 : 8,
          minWidth: isLarge ? 0 : 168,
          flex: isLarge ? 1 : undefined,
        }}
      >
        <div
          style={{
            fontFamily: THEME.monoFamily,
            fontSize: isLarge ? 21 : 12,
            fontWeight: isLarge ? 700 : 400,
            letterSpacing: "0.1em",
            textTransform: "uppercase",
            color: isLarge
              ? THEME.colors.primary
              : THEME.colors.mutedForeground,
          }}
        >
          {title}
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: isLarge ? 16 : 10,
          }}
        >
          <div
            style={{
              width: isLarge ? 28 : 14,
              height: isLarge ? 28 : 14,
              borderRadius: "50%",
              backgroundColor: lightCss,
              boxShadow: `0 0 ${isLarge ? 22 : 12}px ${lightCss}`,
              flexShrink: 0,
            }}
          />
          <span
            style={{
              fontSize: isLarge ? 34 : 15,
              fontWeight: isLarge ? 700 : 600,
              letterSpacing: isLarge ? "-0.02em" : undefined,
              color: THEME.colors.foreground,
            }}
          >
            Hub LED Active
          </span>
        </div>

        {soundLabel ? (
          <div
            style={{
              display: "inline-flex",
              alignItems: "center",
              alignSelf: isLarge ? "flex-start" : undefined,
              gap: isLarge ? 12 : 8,
              padding: isLarge ? "12px 18px" : undefined,
              borderRadius: isLarge ? THEME.radius.md : undefined,
              backgroundColor: isLarge
                ? soundActive
                  ? THEME.colors.primarySoft
                  : "rgba(255, 255, 255, 0.04)"
                : undefined,
              border: isLarge
                ? `1px solid ${
                    soundActive
                      ? THEME.colors.primaryBorder
                      : THEME.colors.border
                  }`
                : undefined,
              fontFamily: THEME.monoFamily,
              fontSize: isLarge ? 21 : 12,
              fontWeight: isLarge ? 600 : 400,
              color: soundActive
                ? THEME.colors.primary
                : isLarge
                  ? THEME.colors.foreground
                  : THEME.colors.mutedForeground,
            }}
          >
            <span>♪</span>
            <span>{soundLabel}</span>
          </div>
        ) : null}
      </div>
    </div>
  );
}
