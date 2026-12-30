import { cn } from "cn";
import type { HubImuSnapshot } from "pybricks-direct";

import { Badge } from "@/components/ui/badge";
import { Text } from "@/components/ui/text";
import {
  MAX_IMU_TARE_RAW_TILT_DEG,
  type HubId,
  type ImuTareOffset,
  type SliderHomingStatus,
} from "@/hubs";
import { m } from "@/paraglide/messages";
import { clamp, type LegId } from "@/robot";

import { getHubTitle, getLegLabel } from "./hub-labels";

export function getHomingStatusLabel(status: SliderHomingStatus): string {
  switch (status) {
    case "homed":
      return m.calibration_status_homed();
    case "homing":
      return m.calibration_status_homing();
    case "unhomed":
      return m.calibration_status_unhomed();
    case "error":
      return m.calibration_status_error();
  }
}

export function getHomingBadgeVariant(
  status: SliderHomingStatus
): "success" | "secondary" | "destructive" {
  switch (status) {
    case "homed":
      return "success";
    case "error":
      return "destructive";
    case "homing":
    case "unhomed":
      return "secondary";
  }
}

interface HipAngleGaugeProps {
  legId: LegId;
  connected: boolean;
  /** Turntable roll angle in degrees (range roughly [-30, 30]). */
  hipRollDeg: number;
  maxRollDeg?: number;
}

export function HipAngleGauge({
  legId,
  connected,
  hipRollDeg,
  maxRollDeg = 30,
}: HipAngleGaugeProps) {
  const isCentered = connected && Math.abs(hipRollDeg) <= 1;
  const clamped = clamp(hipRollDeg, -maxRollDeg, maxRollDeg);
  // Map [-maxRollDeg, +maxRollDeg] to [-65°, +65°] for clear visual deflection.
  const needleAngleDeg = (clamped / maxRollDeg) * 65;

  return (
    <div className="flex flex-col items-center gap-1.5 rounded-lg border border-border/70 bg-background/60 px-3 py-2.5">
      <div className="flex w-full items-center justify-between gap-1.5">
        <Text variant="caption" weight="medium" className="truncate">
          {getLegLabel(legId)}
        </Text>
        <Text
          variant="mono"
          className={cn("shrink-0", isCentered && "text-success")}
        >
          {connected
            ? `${Math.round(hipRollDeg)}${m.common_deg()}`
            : m.hubs_not_available()}
        </Text>
      </div>

      <svg
        viewBox="0 0 80 42"
        className="h-11 w-[84px] overflow-visible"
        aria-hidden="true"
      >
        {/* Outer arc track */}
        <path
          d="M 10 38 A 30 30 0 0 1 70 38"
          fill="none"
          stroke="currentColor"
          strokeWidth="3"
          strokeLinecap="round"
          className="text-border"
        />
        {/* Center neutral tick at 0° */}
        <line
          x1="40"
          y1="4"
          x2="40"
          y2="12"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          className={isCentered ? "text-success" : "text-muted-foreground"}
        />
        {/* Needle */}
        {connected && (
          <g transform={`rotate(${needleAngleDeg} 40 38)`}>
            <line
              x1="40"
              y1="38"
              x2="40"
              y2="11"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              className={isCentered ? "text-success" : "text-primary"}
            />
          </g>
        )}
        <circle
          cx="40"
          cy="38"
          r="3"
          fill="currentColor"
          className={
            !connected
              ? "text-muted-foreground/50"
              : isCentered
                ? "text-success"
                : "text-primary"
          }
        />
      </svg>
    </div>
  );
}

interface LegSliderGaugeProps {
  legId: LegId;
  connected: boolean;
  status: SliderHomingStatus;
  /** Normalized [0..1] where 0 = outer (collapsed) stop, 1 = inner stop. */
  rearFraction: number;
  /** Normalized [0..1] where 0 = outer (collapsed) stop, 1 = inner stop. */
  frontFraction: number;
}

export function LegSliderGauge({
  legId,
  connected,
  status,
  rearFraction,
  frontFraction,
}: LegSliderGaugeProps) {
  // Rail spans x = 8..92; rear slider travels x = 12..44, front slider travels x = 88..56.
  const showSliderPositions = connected && status === "homed";
  const rearX = 12 + clamp(rearFraction, 0, 1) * 32;
  const frontX = 88 - clamp(frontFraction, 0, 1) * 32;

  return (
    <div className="flex flex-col gap-1.5 rounded-lg border border-border/70 bg-background/60 px-2.5 py-2.5">
      <div className="flex items-center justify-between gap-1.5">
        <Text variant="caption" weight="medium" className="truncate">
          {getLegLabel(legId)}
        </Text>
        <Badge variant={getHomingBadgeVariant(status)} className="shrink-0">
          {getHomingStatusLabel(status)}
        </Badge>
      </div>

      <svg viewBox="0 0 100 22" className="h-5 w-full" aria-hidden="true">
        {/* Rail track */}
        <line
          x1="8"
          y1="11"
          x2="92"
          y2="11"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
          className="text-border"
        />
        {/* Outer collapse end-stops */}
        <line
          x1="8"
          y1="5"
          x2="8"
          y2="17"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          className={
            status === "homed" ? "text-success" : "text-muted-foreground"
          }
        />
        <line
          x1="92"
          y1="5"
          x2="92"
          y2="17"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          className={
            status === "homed" ? "text-success" : "text-muted-foreground"
          }
        />
        {/* Center pivot marker */}
        <line
          x1="50"
          y1="8"
          x2="50"
          y2="14"
          stroke="currentColor"
          strokeWidth="1.5"
          className="text-muted-foreground/60"
        />
        {/* Rear & front slider positions */}
        {showSliderPositions && (
          <>
            <circle
              cx={rearX}
              cy={11}
              r="4"
              fill="currentColor"
              className="text-success"
            />
            <circle
              cx={frontX}
              cy={11}
              r="4"
              fill="currentColor"
              className="text-success"
            />
          </>
        )}
      </svg>
    </div>
  );
}

interface ImuLevelGaugeProps {
  hubId: HubId;
  connected: boolean;
  imu: HubImuSnapshot | null;
  imuTare: ImuTareOffset | null;
  levelToleranceDeg?: number;
  highlighted?: boolean;
  onMouseEnter?: () => void;
  onMouseLeave?: () => void;
  onPointerDown?: () => void;
}

export function ImuLevelGauge({
  hubId,
  connected,
  imu,
  imuTare,
  levelToleranceDeg = 1.5,
  highlighted = false,
  onMouseEnter,
  onMouseLeave,
  onPointerDown,
}: ImuLevelGaugeProps) {
  const hasReading = connected && imu !== null;
  const isLevel =
    hasReading &&
    Math.abs(imu.pitch) <= levelToleranceDeg &&
    Math.abs(imu.roll) <= levelToleranceDeg;
  const isExcessiveTilt =
    hasReading &&
    (Math.abs(imu.pitch) > MAX_IMU_TARE_RAW_TILT_DEG ||
      Math.abs(imu.roll) > MAX_IMU_TARE_RAW_TILT_DEG);

  const maxVisualDeg = MAX_IMU_TARE_RAW_TILT_DEG;
  const dotX = hasReading
    ? 32 + (clamp(imu.roll, -maxVisualDeg, maxVisualDeg) / maxVisualDeg) * 20
    : 32;
  const dotY = hasReading
    ? 32 + (clamp(imu.pitch, -maxVisualDeg, maxVisualDeg) / maxVisualDeg) * 20
    : 32;

  return (
    <div
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
      onPointerDown={onPointerDown}
      className={cn(
        "flex flex-col items-center gap-2 rounded-lg border border-border/70 bg-background/60 px-3 py-2.5 transition-colors",
        highlighted && "border-primary/60 bg-primary/5"
      )}
    >
      <div className="flex w-full items-center justify-between gap-1.5">
        <Text variant="caption" weight="medium" className="truncate">
          {getHubTitle(hubId)}
        </Text>
        <Text
          variant="mono"
          className={cn(
            "shrink-0",
            isLevel && "text-success",
            isExcessiveTilt && "text-destructive"
          )}
        >
          {hasReading
            ? m.hubs_imu_value({
                pitch: Math.round(imu.pitch),
                roll: Math.round(imu.roll),
              })
            : m.hubs_not_available()}
        </Text>
      </div>

      <svg
        viewBox="0 0 64 64"
        className="size-16 overflow-visible"
        aria-hidden="true"
      >
        <circle
          cx="32"
          cy="32"
          r="26"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          className="text-border"
        />
        <line
          x1="10"
          y1="32"
          x2="54"
          y2="32"
          stroke="currentColor"
          strokeWidth="1"
          className="text-border"
        />
        <line
          x1="32"
          y1="10"
          x2="32"
          y2="54"
          stroke="currentColor"
          strokeWidth="1"
          className="text-border"
        />
        <circle
          cx="32"
          cy="32"
          r="6"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          className={isLevel ? "text-success" : "text-muted-foreground"}
        />
        {hasReading && (
          <circle
            cx={dotX}
            cy={dotY}
            r="4.5"
            fill="currentColor"
            className={
              isLevel
                ? "text-success"
                : isExcessiveTilt
                  ? "text-destructive"
                  : "text-primary"
            }
          />
        )}
      </svg>

      {imuTare && (
        <Text variant="caption" className="truncate">
          {m.calibration_imu_offset_value({
            pitch: Math.round(imuTare.pitchDeg),
            roll: Math.round(imuTare.rollDeg),
          })}
        </Text>
      )}
    </div>
  );
}
