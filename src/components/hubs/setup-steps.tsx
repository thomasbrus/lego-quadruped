import { Link } from "@tanstack/react-router";
import { cn } from "cn";
import {
  ArrowRightIcon,
  BatteryIcon,
  CheckIcon,
  CpuIcon,
  CrosshairIcon,
  EraserIcon,
  GaugeIcon,
  LoaderCircleIcon,
  PlugIcon,
  RotateCcwIcon,
  UnfoldHorizontalIcon,
  UnlockIcon,
} from "lucide-react";

import { HubDisconnectSplitButton } from "@/components/hubs/hub-disconnect-split-button";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Text } from "@/components/ui/text";
import {
  HUB_IDS,
  MAX_IMU_TARE_RAW_TILT_DEG,
  getActuatorCalibrationSpec,
  getActuatorMotorSize,
  isSameHardwareHighlight,
  type DualHubController,
  type DualHubSnapshot,
  type HardwareHighlight,
  type SliderHomingStatus,
} from "@/hubs";
import { m } from "@/paraglide/messages";
import {
  LEG_IDS,
  motorAnglesToJoints,
  solveRobotFromMotorAngles,
  type LegId,
  type LegMotorAngles,
  type RobotConfig,
  type RobotPoseSolution,
  type Vec3,
} from "@/robot";

import {
  HipAngleGauge,
  ImuLevelGauge,
  LegSliderGauge,
  getHomingBadgeVariant,
  getHomingStatusLabel,
} from "./calibration-gauges";
import {
  getConnectionStatusLabel,
  getHubTitle,
  getMotorSizeLabel,
} from "./hub-labels";
import {
  HubConnectionProgress,
  PortBadge,
  PortDeviceStatus,
} from "./hub-telemetry";

function summarizeLegSliderStatus(
  statuses: readonly SliderHomingStatus[]
): SliderHomingStatus {
  if (statuses.some((s) => s === "homing")) return "homing";
  if (statuses.some((s) => s === "error")) return "error";
  if (statuses.length > 0 && statuses.every((s) => s === "homed")) {
    return "homed";
  }
  return "unhomed";
}

export function computeCollapsedHomeSolution(
  config: RobotConfig,
  motorsByLeg: Record<LegId, LegMotorAngles>,
  nominalFeet: Record<LegId, Vec3>
): RobotPoseSolution {
  const collapsedMotors = {} as Record<LegId, LegMotorAngles>;
  for (const legId of LEG_IDS) {
    const hipRollDeg = motorAnglesToJoints(
      motorsByLeg[legId],
      config.drive,
      config.mounts[legId]
    ).hipRollDeg;
    const rearSpec = getActuatorCalibrationSpec(
      config,
      legId,
      "rearSlider",
      hipRollDeg
    );
    const frontSpec = getActuatorCalibrationSpec(
      config,
      legId,
      "frontSlider",
      hipRollDeg
    );
    collapsedMotors[legId] = {
      hipDeg: motorsByLeg[legId].hipDeg,
      rearSliderDeg:
        rearSpec.collapseStopAngleDeg ?? motorsByLeg[legId].rearSliderDeg,
      frontSliderDeg:
        frontSpec.collapseStopAngleDeg ?? motorsByLeg[legId].frontSliderDeg,
    };
  }
  return solveRobotFromMotorAngles(config, collapsedMotors, nominalFeet);
}

export function ConnectStep({
  controller,
  snapshot,
  hasConnectedHub,
  hoveredConnectTarget,
  onHoverTarget,
  onNext,
}: {
  controller: DualHubController;
  snapshot: DualHubSnapshot;
  hasConnectedHub: boolean;
  hoveredConnectTarget: HardwareHighlight | null;
  onHoverTarget: (target: HardwareHighlight | null) => void;
  onNext: () => void;
}) {
  return (
    <>
      <div className="flex flex-col gap-4">
        <div className="flex items-center justify-between gap-2">
          <Text as="h4" variant="heading">
            {m.setup_step_connect()}
          </Text>
          <Badge variant={snapshot.connected ? "success" : "secondary"}>
            {m.hubs_connected_count({
              connected: snapshot.connectedHubCount,
              total: HUB_IDS.length,
            })}
          </Badge>
        </div>

        <Text variant="body" tone="muted">
          {m.setup_connect_description()}
        </Text>

        <div className="flex flex-col gap-2.5">
          {HUB_IDS.map((hubId) => {
            const hub = snapshot.hubs[hubId];
            const isConnected = hub.connectionState === "connected";
            const isBusy =
              hub.connectionState === "connecting" ||
              hub.connectionState === "flashing";
            const hubTarget: HardwareHighlight = { kind: "hub", hubId };
            const isHubHovered = hoveredConnectTarget?.hubId === hubId;

            return (
              <div
                key={hubId}
                onMouseEnter={() => onHoverTarget(hubTarget)}
                onMouseLeave={() => onHoverTarget(null)}
                className={cn(
                  "flex flex-col gap-2.5 rounded-lg border border-border/70 bg-background/60 p-3 transition-colors",
                  isHubHovered && "border-primary/60 bg-primary/5"
                )}
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-2">
                    <CpuIcon
                      className="size-4 shrink-0 text-muted-foreground"
                      aria-hidden="true"
                    />
                    <Text variant="body" weight="medium" className="truncate">
                      {getHubTitle(hubId)}
                    </Text>
                    <Badge variant={isConnected ? "success" : "secondary"}>
                      {getConnectionStatusLabel(hub.connectionState)}
                    </Badge>
                  </div>

                  <div className="flex shrink-0 items-center gap-2.5">
                    {hub.battery && (
                      <div className="flex items-center gap-1">
                        <BatteryIcon
                          className="size-3.5 text-muted-foreground"
                          aria-hidden="true"
                        />
                        <Text variant="mono">
                          {m.hubs_battery_value({
                            percent: hub.battery.percentage,
                          })}
                        </Text>
                      </div>
                    )}

                    {isConnected ? (
                      <HubDisconnectSplitButton
                        onDisconnect={() => {
                          void controller.disconnectHub(hubId);
                        }}
                        onShutdown={() => {
                          void controller.shutdownHub(hubId);
                        }}
                      />
                    ) : (
                      <Button
                        variant="default"
                        size="sm"
                        disabled={isBusy}
                        onClick={() => {
                          void controller.connectHub(hubId);
                        }}
                      >
                        {isBusy ? (
                          <LoaderCircleIcon
                            className="size-3.5 animate-spin"
                            aria-hidden="true"
                          />
                        ) : (
                          <PlugIcon className="size-3.5" aria-hidden="true" />
                        )}
                        {m.hubs_connect_button()}
                      </Button>
                    )}
                  </div>
                </div>

                {isBusy && (
                  <HubConnectionProgress flashProgress={hub.flashProgress} />
                )}

                <div className="grid grid-cols-2 gap-1.5 border-t border-border/60 pt-2.5">
                  {hub.ports.map((port) => {
                    const expectedSize = getActuatorMotorSize(port.role);
                    const portTarget: HardwareHighlight = {
                      kind: "port",
                      hubId,
                      port: port.port,
                      legId: port.legId,
                      role: port.role,
                    };
                    const isPortHovered = isSameHardwareHighlight(
                      hoveredConnectTarget,
                      portTarget
                    );
                    const hasIssue =
                      port.deviceMatch === "missing" ||
                      port.deviceMatch === "mismatch";

                    return (
                      <div
                        key={port.port}
                        onMouseEnter={() => onHoverTarget(portTarget)}
                        onMouseLeave={() => onHoverTarget(hubTarget)}
                        className={cn(
                          "flex items-center justify-between gap-1.5 rounded-md border px-2 py-1.5 transition-colors",
                          hasIssue
                            ? "border-destructive/40 bg-destructive/5"
                            : "border-border/60 bg-card/60",
                          isPortHovered && "border-primary/60 bg-primary/10"
                        )}
                      >
                        <div className="flex min-w-0 items-center gap-1.5">
                          <PortBadge port={port.port} size="sm" />
                          <Text
                            variant="caption"
                            weight="medium"
                            className="truncate"
                          >
                            {getMotorSizeLabel(expectedSize)}
                          </Text>
                        </div>
                        {port.deviceMatch === "unknown" ? (
                          <Text variant="mono" className="shrink-0">
                            {m.hubs_not_available()}
                          </Text>
                        ) : (
                          <PortDeviceStatus port={port} />
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <Button
        variant={snapshot.connected ? "default" : "outline"}
        size="lg"
        className="w-full"
        disabled={!hasConnectedHub}
        onClick={onNext}
      >
        {m.setup_step_next()}
        <ArrowRightIcon className="size-4" aria-hidden="true" />
      </Button>
    </>
  );
}

export function HipsStep({
  config,
  controller,
  snapshot,
  hasConnectedHip,
  allConnectedHipsCentered,
  hipConnectedByLeg,
  onNext,
}: {
  config: RobotConfig;
  controller: DualHubController;
  snapshot: DualHubSnapshot;
  hasConnectedHip: boolean;
  allConnectedHipsCentered: boolean;
  hipConnectedByLeg: ReadonlyMap<LegId, boolean>;
  onNext: () => void;
}) {
  return (
    <>
      <div className="flex flex-col gap-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <CrosshairIcon
              className="size-4 text-muted-foreground"
              aria-hidden="true"
            />
            <Text as="h4" variant="heading">
              {m.calibration_hips_title()}
            </Text>
          </div>
          {allConnectedHipsCentered && (
            <Badge variant="success">
              <CheckIcon data-icon="inline-start" aria-hidden="true" />
              {m.setup_ready_badge()}
            </Badge>
          )}
        </div>

        <Text variant="body" tone="muted">
          {m.calibration_hips_description()}
        </Text>

        <div className="grid grid-cols-2 gap-2.5">
          {LEG_IDS.map((legId) => {
            const joints = motorAnglesToJoints(
              snapshot.motorsByLeg[legId],
              config.drive,
              config.mounts[legId]
            );
            return (
              <HipAngleGauge
                key={legId}
                legId={legId}
                connected={Boolean(hipConnectedByLeg.get(legId))}
                hipRollDeg={joints.hipRollDeg}
                maxRollDeg={config.leg.hipRollRangeDeg[1]}
              />
            );
          })}
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant={allConnectedHipsCentered ? "outline" : "default"}
            size="lg"
            className="flex-1"
            disabled={!hasConnectedHip || snapshot.isHoming}
            onClick={() => {
              void controller.zeroHips();
            }}
          >
            <CrosshairIcon className="size-4" aria-hidden="true" />
            {m.calibration_hips_zero_button()}
          </Button>
          <Button
            variant="outline"
            size="lg"
            disabled={!hasConnectedHip || snapshot.isHoming}
            onClick={() => {
              void controller.releaseHips();
            }}
          >
            <UnlockIcon className="size-4" aria-hidden="true" />
            {m.calibration_hips_release_button()}
          </Button>
        </div>

        <Button
          variant={allConnectedHipsCentered ? "default" : "outline"}
          size="lg"
          className="w-full"
          onClick={onNext}
        >
          {m.setup_step_next()}
          <ArrowRightIcon className="size-4" aria-hidden="true" />
        </Button>
      </div>
    </>
  );
}

export function HomeSlidersStep({
  config,
  controller,
  snapshot,
  canHomeSliders,
  isRobotReady,
  overallSliderStatus,
  slidersByLeg,
  sliderConnectedByLeg,
  onHoverHomeButton,
  onNext,
}: {
  config: RobotConfig;
  controller: DualHubController;
  snapshot: DualHubSnapshot;
  canHomeSliders: boolean;
  isRobotReady: boolean;
  overallSliderStatus: SliderHomingStatus;
  slidersByLeg: ReadonlyMap<LegId, readonly SliderHomingStatus[]>;
  sliderConnectedByLeg: ReadonlyMap<LegId, boolean>;
  onHoverHomeButton: (hovering: boolean) => void;
  onNext: () => void;
}) {
  const [rearMin, rearMax] = config.leg.rearSliderRange;
  const [frontMin, frontMax] = config.leg.frontSliderRange;
  const rearSpan = Math.max(1e-6, rearMax - rearMin);
  const frontSpan = Math.max(1e-6, frontMax - frontMin);

  return (
    <>
      <div className="flex flex-col gap-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <UnfoldHorizontalIcon
              className="size-4 text-muted-foreground"
              aria-hidden="true"
            />
            <Text as="h4" variant="heading">
              {m.calibration_sliders_title()}
            </Text>
          </div>
          <Badge variant={getHomingBadgeVariant(overallSliderStatus)}>
            {overallSliderStatus === "homed" && (
              <CheckIcon data-icon="inline-start" aria-hidden="true" />
            )}
            {getHomingStatusLabel(overallSliderStatus)}
          </Badge>
        </div>

        <Text variant="body" tone="muted">
          {m.calibration_sliders_description()}
        </Text>

        <div className="grid grid-cols-2 gap-2.5">
          {LEG_IDS.map((legId) => {
            const joints = motorAnglesToJoints(
              snapshot.motorsByLeg[legId],
              config.drive,
              config.mounts[legId]
            );
            const rearFraction = (joints.rearSlider - rearMin) / rearSpan;
            const frontFraction = (frontMax - joints.frontSlider) / frontSpan;
            const status = summarizeLegSliderStatus(
              slidersByLeg.get(legId) ?? []
            );
            return (
              <LegSliderGauge
                key={legId}
                legId={legId}
                connected={Boolean(sliderConnectedByLeg.get(legId))}
                status={status}
                rearFraction={rearFraction}
                frontFraction={frontFraction}
              />
            );
          })}
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant={isRobotReady ? "outline" : "default"}
            size="lg"
            className="grow-3"
            disabled={!canHomeSliders || snapshot.isHoming}
            onMouseEnter={() => onHoverHomeButton(true)}
            onMouseLeave={() => onHoverHomeButton(false)}
            onFocus={() => onHoverHomeButton(true)}
            onBlur={() => onHoverHomeButton(false)}
            onClick={() => {
              void controller.homeSliders();
            }}
          >
            <UnfoldHorizontalIcon className="size-4" aria-hidden="true" />
            {snapshot.isHoming
              ? m.calibration_sliders_homing_button()
              : m.calibration_sliders_home_button()}
          </Button>
          <Button
            variant="outline"
            size="lg"
            className="grow"
            disabled={!snapshot.anySliderHomed || snapshot.isHoming}
            onClick={() => {
              void controller.forgetHoming();
            }}
          >
            <EraserIcon className="size-4" aria-hidden="true" />
            {m.calibration_sliders_forget_button()}
          </Button>
        </div>

        <Button
          variant={isRobotReady ? "default" : "outline"}
          size="lg"
          className="w-full"
          onClick={onNext}
        >
          {m.setup_step_next()}
          <ArrowRightIcon className="size-4" aria-hidden="true" />
        </Button>
      </div>
    </>
  );
}

export function ImuStep({
  controller,
  snapshot,
  hasConnectedHub,
  hasAnyImuTelemetry,
  isRobotReady,
  imuZeroError,
  onSetImuZeroError,
}: {
  controller: DualHubController;
  snapshot: DualHubSnapshot;
  hasConnectedHub: boolean;
  hasAnyImuTelemetry: boolean;
  isRobotReady: boolean;
  imuZeroError: "no-imu" | "tilt-too-large" | null;
  onSetImuZeroError: (error: "no-imu" | "tilt-too-large" | null) => void;
}) {
  return (
    <>
      <div className="flex flex-col gap-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <GaugeIcon
              className="size-4 text-muted-foreground"
              aria-hidden="true"
            />
            <Text as="h4" variant="heading">
              {m.calibration_imu_title()}
            </Text>
          </div>
          {snapshot.isZeroingImu ? (
            <Badge variant="secondary">
              {m.calibration_imu_status_zeroing()}
            </Badge>
          ) : snapshot.allImusZeroed ? (
            <Badge variant="success">
              <CheckIcon data-icon="inline-start" aria-hidden="true" />
              {m.calibration_imu_status_zeroed()}
            </Badge>
          ) : (
            <Badge variant="secondary">{m.setup_optional_badge()}</Badge>
          )}
        </div>

        <Text variant="body" tone="muted">
          {m.calibration_imu_description()}
        </Text>

        <div className="grid grid-cols-2 gap-2.5">
          {HUB_IDS.map((hubId) => {
            const hub = snapshot.hubs[hubId];
            return (
              <ImuLevelGauge
                key={hubId}
                hubId={hubId}
                connected={hub.connectionState === "connected"}
                imu={hub.imu}
                imuTare={hub.imuTare}
              />
            );
          })}
        </div>

        {imuZeroError === "tilt-too-large" && (
          <Text variant="body" tone="destructive" role="alert">
            {m.calibration_imu_tilt_error({
              maxDeg: MAX_IMU_TARE_RAW_TILT_DEG,
            })}
          </Text>
        )}
      </div>

      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant={snapshot.allImusZeroed ? "outline" : "default"}
            size="lg"
            className={snapshot.anyImuZeroed ? "grow-3" : "w-full"}
            disabled={
              !hasConnectedHub || !hasAnyImuTelemetry || snapshot.isZeroingImu
            }
            onClick={() => {
              onSetImuZeroError(null);
              void controller.zeroImu().then((result) => {
                onSetImuZeroError(result.ok ? null : result.reason);
              });
            }}
          >
            {snapshot.isZeroingImu ? (
              <LoaderCircleIcon
                className="size-4 animate-spin"
                aria-hidden="true"
              />
            ) : (
              <GaugeIcon className="size-4" aria-hidden="true" />
            )}
            {snapshot.isZeroingImu
              ? m.calibration_imu_zeroing_button()
              : m.calibration_imu_zero_button()}
          </Button>
          {snapshot.anyImuZeroed && (
            <Button
              variant="outline"
              size="lg"
              className="grow"
              disabled={snapshot.isZeroingImu}
              onClick={() => {
                controller.clearImuZero();
                onSetImuZeroError(null);
              }}
            >
              <RotateCcwIcon className="size-4" aria-hidden="true" />
              {m.calibration_imu_reset_button()}
            </Button>
          )}
        </div>

        {isRobotReady && (
          <Link
            to="/"
            className={cn(
              buttonVariants({
                variant: snapshot.allImusZeroed ? "default" : "outline",
                size: "lg",
              }),
              "w-full"
            )}
          >
            {snapshot.allImusZeroed
              ? m.setup_control_robot()
              : m.setup_skip_control_robot()}
            <ArrowRightIcon className="size-4" aria-hidden="true" />
          </Link>
        )}
      </div>
    </>
  );
}
