import type { ReactNode } from "react";
import { interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { THEME } from "../theme";

export interface ControlLoopDiagramProps {
  readonly left: ReactNode;
  readonly right: ReactNode;
}

const COMMAND_ITEMS = [
  "12× Motor Targets",
  "Hub Lights",
  "5×5 LED Matrix",
  "Speaker Tones",
] as const;

const TELEMETRY_ITEMS = [
  "Motor Angles",
  "IMU Pitch & Roll",
  "Load & Stall",
  "Battery",
] as const;

const PACKET_OFFSETS = [0, 0.33, 0.66] as const;
const PACKET_CYCLE_FRAMES = 54;

interface DataLaneProps {
  readonly direction: "right" | "left";
  readonly title: string;
  readonly accentColor: string;
  readonly items: readonly string[];
  readonly delayFrames: number;
}

function DataLane({
  direction,
  title,
  accentColor,
  items,
  delayFrames,
}: DataLaneProps) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const entrance = spring({
    frame: Math.max(0, frame - delayFrames),
    fps,
    config: { damping: 200 },
  });

  const isRight = direction === "right";

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        gap: 12,
        padding: "16px 18px",
        borderRadius: THEME.radius.md,
        backgroundColor: "rgba(20, 20, 20, 0.92)",
        border: `1px solid ${THEME.colors.border}`,
        opacity: entrance,
        transform: `translateY(${interpolate(entrance, [0, 1], [12, 0])}px)`,
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 8,
        }}
      >
        <span
          style={{
            fontFamily: THEME.monoFamily,
            fontSize: 13,
            fontWeight: 700,
            letterSpacing: "0.08em",
            textTransform: "uppercase",
            color: accentColor,
          }}
        >
          {isRight ? `${title} →` : `← ${title}`}
        </span>
        <span
          style={{
            fontFamily: THEME.monoFamily,
            fontSize: 11,
            fontWeight: 600,
            letterSpacing: "0.06em",
            textTransform: "uppercase",
            color: THEME.colors.mutedForeground,
          }}
        >
          {isRight ? "App → Hubs" : "Hubs → App"}
        </span>
      </div>

      {/* Animated signal track */}
      <div
        style={{
          position: "relative",
          height: 28,
          display: "flex",
          alignItems: "center",
        }}
      >
        <svg
          width="100%"
          height="28"
          viewBox="0 0 320 28"
          preserveAspectRatio="none"
          style={{ display: "block", overflow: "visible" }}
        >
          <line
            x1={10}
            y1={14}
            x2={310}
            y2={14}
            stroke={accentColor}
            strokeOpacity={0.28}
            strokeWidth={2}
            strokeDasharray="6 6"
          />
          {isRight ? (
            <polygon points="314,14 302,8 302,20" fill={accentColor} />
          ) : (
            <polygon points="6,14 18,8 18,20" fill={accentColor} />
          )}
        </svg>

        {PACKET_OFFSETS.map((offset) => {
          const rawProgress =
            (((frame / PACKET_CYCLE_FRAMES + offset) % 1) + 1) % 1;
          const progress = isRight ? rawProgress : 1 - rawProgress;
          const edgeFade =
            Math.min(rawProgress / 0.14, 1) *
            Math.min((1 - rawProgress) / 0.14, 1);

          return (
            <div
              key={offset}
              style={{
                position: "absolute",
                top: "50%",
                left: `${interpolate(progress, [0, 1], [6, 94])}%`,
                transform: "translate(-50%, -50%)",
                width: 26,
                height: 8,
                borderRadius: THEME.radius.pill,
                backgroundColor: accentColor,
                boxShadow: `0 0 14px ${accentColor}`,
                opacity: edgeFade,
              }}
            />
          );
        })}
      </div>

      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: 6,
        }}
      >
        {items.map((item) => (
          <span
            key={item}
            style={{
              fontFamily: THEME.monoFamily,
              fontSize: 12,
              fontWeight: 500,
              color: THEME.colors.foreground,
              backgroundColor: "rgba(255, 255, 255, 0.05)",
              border: `1px solid ${THEME.colors.border}`,
              borderRadius: THEME.radius.sm,
              padding: "4px 8px",
            }}
          >
            {item}
          </span>
        ))}
      </div>
    </div>
  );
}

export function ControlLoopDiagram({ left, right }: ControlLoopDiagramProps) {
  const frame = useCurrentFrame();
  const pulse = 0.6 + 0.4 * Math.sin((frame / 30) * Math.PI * 2.2);

  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        padding: "48px 48px 148px 48px",
        display: "grid",
        gridTemplateColumns: "1fr 390px 1fr",
        gap: 20,
        alignItems: "stretch",
        boxSizing: "border-box",
        fontFamily: THEME.fontFamily,
      }}
    >
      {/* Left: Control Center */}
      <div
        style={{
          position: "relative",
          borderRadius: THEME.radius.lg,
          overflow: "hidden",
          border: `1px solid ${THEME.colors.border}`,
          backgroundColor: THEME.colors.surface,
        }}
      >
        {left}
        <div
          style={{
            position: "absolute",
            top: 16,
            right: 16,
            fontFamily: THEME.monoFamily,
            fontSize: 12,
            fontWeight: 600,
            letterSpacing: "0.08em",
            textTransform: "uppercase",
            color: THEME.colors.foreground,
            backgroundColor: "rgba(10, 10, 10, 0.8)",
            border: `1px solid ${THEME.colors.border}`,
            borderRadius: THEME.radius.pill,
            padding: "6px 12px",
          }}
        >
          Control Center · Browser
        </div>
      </div>

      {/* Center: Bidirectional Web Bluetooth Data Bridge */}
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          gap: 18,
        }}
      >
        <div
          style={{
            alignSelf: "center",
            display: "inline-flex",
            alignItems: "center",
            gap: 8,
            padding: "7px 14px",
            borderRadius: THEME.radius.pill,
            backgroundColor: THEME.colors.surfaceElevated,
            border: `1px solid ${THEME.colors.borderStrong}`,
          }}
        >
          <span
            style={{
              width: 8,
              height: 8,
              borderRadius: THEME.radius.pill,
              backgroundColor: THEME.colors.success,
              boxShadow: `0 0 10px ${THEME.colors.success}`,
              opacity: pulse,
            }}
          />
          <span
            style={{
              fontFamily: THEME.monoFamily,
              fontSize: 12,
              fontWeight: 600,
              letterSpacing: "0.08em",
              textTransform: "uppercase",
              color: THEME.colors.foreground,
            }}
          >
            Web Bluetooth · pybricks-direct
          </span>
        </div>

        <DataLane
          direction="right"
          title="Commands"
          accentColor={THEME.colors.primary}
          items={COMMAND_ITEMS}
          delayFrames={4}
        />

        <DataLane
          direction="left"
          title="Telemetry"
          accentColor={THEME.colors.info}
          items={TELEMETRY_ITEMS}
          delayFrames={10}
        />
      </div>

      {/* Right: Physical Robot / 3D Twin */}
      <div
        style={{
          position: "relative",
          borderRadius: THEME.radius.lg,
          overflow: "hidden",
          border: `1px solid ${THEME.colors.border}`,
          backgroundColor: THEME.colors.surface,
        }}
      >
        {right}
      </div>
    </div>
  );
}
