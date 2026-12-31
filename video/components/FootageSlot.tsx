import type { CSSProperties } from "react";
import { Img, OffthreadVideo, staticFile } from "remotion";
import { VIDEO_CONFIG, type CameraAngle, type ShotSpec } from "../shots";
import { THEME } from "../theme";

const PLACEHOLDER_IMAGES: Record<CameraAngle, string> = {
  "front-3/4": "footage/placeholder-front.jpg",
  side: "footage/placeholder-front.jpg",
  overhead: "footage/placeholder-top.jpg",
  "straight-front": "footage/placeholder-front.jpg",
  dashboard: "footage/placeholder-front.jpg",
};

export interface FootageSlotProps {
  readonly shot: ShotSpec;
  readonly style?: CSSProperties;
  readonly compact?: boolean;
}

export function FootageSlot({
  shot,
  style,
  compact = false,
}: FootageSlotProps) {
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
        backgroundColor: "#000000",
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
      <Img
        src={staticFile(PLACEHOLDER_IMAGES[shot.cameraAngle])}
        style={{
          position: "absolute",
          inset: 0,
          width: "100%",
          height: "100%",
          objectFit: "contain",
        }}
      />

      {/* Scrim for storyboard slate legibility */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          background:
            "linear-gradient(180deg, rgba(10,10,10,0.58) 0%, rgba(10,10,10,0.46) 50%, rgba(10,10,10,0.68) 100%)",
          pointerEvents: "none",
        }}
      />

      {/* Center slate description */}
      <div
        style={{
          position: "relative",
          maxWidth: compact ? 360 : 720,
          textAlign: "center",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: compact ? 8 : 14,
          textShadow: "0 2px 12px rgba(0, 0, 0, 0.75)",
        }}
      >
        <div
          style={{
            fontFamily: THEME.monoFamily,
            fontSize: compact ? 11 : 13,
            textTransform: "uppercase",
            letterSpacing: "0.14em",
            color: "rgba(250, 250, 250, 0.78)",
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
              color: "rgba(250, 250, 250, 0.88)",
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
