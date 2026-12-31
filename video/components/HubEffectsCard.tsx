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
}

export function HubEffectsCard({
  title,
  light,
  matrix,
  soundLabel,
  soundActive = false,
}: HubEffectsCardProps) {
  const lightCss = hsvToCss(light);
  const flatPixels = flattenDisplayMatrix(matrix);

  return (
    <div
      style={{
        backgroundColor: THEME.colors.scrim,
        border: `1px solid ${THEME.colors.borderStrong}`,
        borderRadius: THEME.radius.lg,
        padding: "16px 20px",
        display: "flex",
        alignItems: "center",
        gap: 18,
        fontFamily: THEME.fontFamily,
        boxShadow: "0 20px 50px rgba(0,0,0,0.5)",
      }}
    >
      {/* 5x5 LEGO Hub LED Matrix */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(5, 12px)",
          gap: 5,
          padding: 10,
          borderRadius: THEME.radius.md,
          backgroundColor: "#1a1c20",
          border: `1px solid ${THEME.colors.border}`,
        }}
      >
        {flatPixels.map((brightness, idx) => {
          const level = Math.max(0, Math.min(100, brightness)) / 100;
          return (
            <div
              key={idx}
              style={{
                width: 12,
                height: 12,
                borderRadius: 3,
                backgroundColor:
                  level > 0
                    ? `rgba(255, 240, 170, ${0.25 + 0.75 * level})`
                    : "rgba(255, 255, 255, 0.08)",
                boxShadow:
                  level > 0.2
                    ? `0 0 ${Math.round(8 * level)}px rgba(255, 224, 138, ${0.65 * level})`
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
          gap: 8,
          minWidth: 168,
        }}
      >
        <div
          style={{
            fontFamily: THEME.monoFamily,
            fontSize: 12,
            letterSpacing: "0.1em",
            textTransform: "uppercase",
            color: THEME.colors.mutedForeground,
          }}
        >
          {title}
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <div
            style={{
              width: 14,
              height: 14,
              borderRadius: "50%",
              backgroundColor: lightCss,
              boxShadow: `0 0 12px ${lightCss}`,
            }}
          />
          <span
            style={{
              fontSize: 15,
              fontWeight: 600,
              color: THEME.colors.foreground,
            }}
          >
            Hub LED Active
          </span>
        </div>

        {soundLabel ? (
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 8,
              fontFamily: THEME.monoFamily,
              fontSize: 12,
              color: soundActive
                ? THEME.colors.primary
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
