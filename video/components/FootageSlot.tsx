import type { CSSProperties } from "react";
import { OffthreadVideo, staticFile, useCurrentFrame } from "remotion";
import { VIDEO_CONFIG, type CameraAngle, type ShotSpec } from "../shots";
import { THEME } from "../theme";

const ANGLE_LABELS: Record<CameraAngle, string> = {
  "front-3/4": "CAM · FRONT 3/4",
  side: "CAM · SIDE",
  overhead: "CAM · OVERHEAD",
  "straight-front": "CAM · STRAIGHT FRONT",
  dashboard: "CAPTURE · DASHBOARD / 3D",
};

function formatTimecode(frame: number, fps: number): string {
  const totalSeconds = Math.floor(frame / fps);
  const mins = String(Math.floor(totalSeconds / 60)).padStart(2, "0");
  const secs = String(totalSeconds % 60).padStart(2, "0");
  const remFrames = String(frame % fps).padStart(2, "0");
  return `${mins}:${secs}:${remFrames}`;
}

export interface FootageSlotProps {
  readonly shot: ShotSpec;
  readonly style?: CSSProperties;
  readonly compact?: boolean;
  readonly showTimecode?: boolean;
}

export function FootageSlot({
  shot,
  style,
  compact = false,
  showTimecode = true,
}: FootageSlotProps) {
  const frame = useCurrentFrame();

  if (shot.file) {
    const startFrom = Math.round(
      (shot.startFromSeconds ?? 0) * VIDEO_CONFIG.fps
    );
    return (
      <div
        style={{
          position: "relative",
          width: "100%",
          height: "100%",
          overflow: "hidden",
          backgroundColor: THEME.colors.surface,
          ...style,
        }}
      >
        <OffthreadVideo
          src={staticFile(shot.file)}
          startFrom={startFrom}
          volume={shot.volume ?? 0.35}
          style={{
            width: "100%",
            height: "100%",
            objectFit: "cover",
          }}
        />
      </div>
    );
  }

  return (
    <div
      style={{
        position: "relative",
        width: "100%",
        height: "100%",
        overflow: "hidden",
        backgroundColor: THEME.colors.surface,
        backgroundImage:
          "radial-gradient(circle at 50% 42%, rgba(255,255,255,0.045) 0%, rgba(20,20,20,0) 68%), linear-gradient(rgba(255,255,255,0.03) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.03) 1px, transparent 1px)",
        backgroundSize: "100% 100%, 48px 48px, 48px 48px",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        padding: compact ? 20 : 48,
        boxSizing: "border-box",
        fontFamily: THEME.fontFamily,
        color: THEME.colors.foreground,
        ...style,
      }}
    >
      {/* Rule-of-thirds framing crosshairs */}
      <div
        style={{
          position: "absolute",
          inset: compact ? 14 : 28,
          border: `1px dashed ${THEME.colors.border}`,
          borderRadius: THEME.radius.md,
          pointerEvents: "none",
        }}
      />

      {/* Top metadata bar */}
      <div
        style={{
          position: "absolute",
          top: compact ? 22 : 40,
          left: compact ? 22 : 42,
          right: compact ? 22 : 42,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 12,
        }}
      >
        <span
          style={{
            fontFamily: THEME.monoFamily,
            fontSize: compact ? 12 : 14,
            fontWeight: 600,
            letterSpacing: "0.08em",
            color: THEME.colors.primary,
            backgroundColor: THEME.colors.primarySoft,
            border: `1px solid ${THEME.colors.primaryBorder}`,
            padding: compact ? "4px 10px" : "6px 12px",
            borderRadius: THEME.radius.pill,
          }}
        >
          {ANGLE_LABELS[shot.cameraAngle]}
        </span>

        {showTimecode ? (
          <span
            style={{
              fontFamily: THEME.monoFamily,
              fontSize: compact ? 12 : 14,
              color: THEME.colors.mutedForeground,
              letterSpacing: "0.06em",
            }}
          >
            {shot.id} · {formatTimecode(frame, VIDEO_CONFIG.fps)}
          </span>
        ) : null}
      </div>

      {/* Center slate description */}
      <div
        style={{
          maxWidth: compact ? 360 : 720,
          textAlign: "center",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: compact ? 8 : 14,
        }}
      >
        <div
          style={{
            fontFamily: THEME.monoFamily,
            fontSize: compact ? 11 : 13,
            textTransform: "uppercase",
            letterSpacing: "0.14em",
            color: THEME.colors.subtleForeground,
          }}
        >
          Footage Placeholder
        </div>
        <div
          style={{
            fontSize: compact ? 20 : 34,
            fontWeight: 600,
            letterSpacing: "-0.02em",
            lineHeight: 1.15,
          }}
        >
          {shot.label}
        </div>
        {!compact ? (
          <div
            style={{
              fontSize: 18,
              lineHeight: 1.5,
              color: THEME.colors.mutedForeground,
              maxWidth: 620,
            }}
          >
            {shot.framingNotes}
          </div>
        ) : null}
      </div>
    </div>
  );
}
