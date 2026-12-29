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
  UnplugIcon,
} from "lucide-react";
import { useState } from "react";

import { DEFAULT_ROBOT_CONFIG, type Vec3Tuple } from "@/assembly";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Text } from "@/components/ui/text";
import { RobotViewport } from "@/components/viewport/robot-viewport";
import {
  HUB_IDS,
  MAX_IMU_TARE_RAW_TILT_DEG,
  getActuatorCalibrationSpec,
  resolveDisplayMotorsByLeg,
  type DualHubController,
  type DualHubSnapshot,
  type HardwareHighlight,
  type HubId,
  type SliderHomingStatus,
} from "@/hubs";
import { m } from "@/paraglide/messages";
import {
  LEG_IDS,
  computeNominalWorldFeet,
  motorAnglesToJoints,
  solveRobotFromMotorAngles,
  type LegId,
  type LegMotorAngles,
} from "@/robot";

import {
  HipAngleGauge,
  ImuLevelGauge,
  LegSliderGauge,
  getHomingBadgeVariant,
  getHomingStatusLabel,
} from "./calibration-gauges";
import { getConnectionStatusLabel, getHubTitle } from "./hub-labels";

type CalibrationStepId = "connect" | "hips" | "home" | "imu";

const SETUP_CAMERA_TARGET: Vec3Tuple = [0, 11, 0];
const SETUP_CAMERA_POS: Vec3Tuple = [28, 28, -58];

interface HubSetupWizardProps {
  controller: DualHubController;
  snapshot: DualHubSnapshot;
  externalHighlight: HardwareHighlight | null;
  onClearExternalHighlight: () => void;
}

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

function StepButton({
  index,
  label,
  active,
  done,
  onClick,
}: {
  index: number;
  label: string;
  active: boolean;
  done: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-current={active ? "step" : undefined}
      onClick={onClick}
      className={cn(
        "flex flex-1 items-center gap-2.5 rounded-lg border px-3.5 py-2.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-ring",
        active
          ? "border-primary bg-primary/10 text-foreground"
          : "border-border bg-card text-muted-foreground hover:bg-muted/50 hover:text-foreground"
      )}
    >
      <span
        className={cn(
          "inline-flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold",
          done
            ? "bg-success/15 text-success"
            : active
              ? "bg-primary text-primary-foreground"
              : "bg-muted text-foreground"
        )}
      >
        {done ? (
          <CheckIcon className="size-3.5" aria-hidden="true" />
        ) : (
          index + 1
        )}
      </span>
      <Text
        variant="label"
        className={cn("truncate", active && "text-foreground")}
      >
        {label}
      </Text>
    </button>
  );
}

export function HubSetupWizard({
  controller,
  snapshot,
  externalHighlight,
  onClearExternalHighlight,
}: HubSetupWizardProps) {
  const config = DEFAULT_ROBOT_CONFIG;
  const nominalFeet = computeNominalWorldFeet(config);

  const [manualStep, setManualStep] = useState<CalibrationStepId | null>(null);
  const [hoveredConnectHub, setHoveredConnectHub] = useState<HubId | null>(
    null
  );
  const [isHoveringHomeButton, setIsHoveringHomeButton] = useState(false);
  const [imuZeroError, setImuZeroError] = useState<
    "no-imu" | "tilt-too-large" | null
  >(null);

  const selectStep = (step: CalibrationStepId) => {
    setImuZeroError(null);
    setManualStep(step);
  };

  const isRobotReady = snapshot.connected && snapshot.allSlidersHomed;
  const hasAnyImuTelemetry = HUB_IDS.some(
    (hubId) =>
      snapshot.hubs[hubId].connectionState === "connected" &&
      snapshot.hubs[hubId].rawImu !== null
  );

  const activeStep: CalibrationStepId =
    manualStep ?? (!snapshot.connected ? "connect" : "home");

  const isInvertedView = activeStep === "hips" || activeStep === "home";

  const hasConnectedHub = snapshot.connectedHubCount > 0;
  const actualSolution = solveRobotFromMotorAngles(
    config,
    resolveDisplayMotorsByLeg(config, snapshot),
    nominalFeet
  );
  const sampleLiveSolution = snapshot.isMoving
    ? () =>
        solveRobotFromMotorAngles(
          config,
          resolveDisplayMotorsByLeg(
            config,
            snapshot,
            controller.getInterpolatedMotors()
          ),
          nominalFeet
        )
    : undefined;

  const hipConnectedByLeg = new Map<LegId, boolean>();
  const slidersByLeg = new Map<LegId, SliderHomingStatus[]>();
  const sliderConnectedByLeg = new Map<LegId, boolean>();

  for (const hubId of HUB_IDS) {
    const hub = snapshot.hubs[hubId];
    const connected = hub.connectionState === "connected";
    for (const port of hub.ports) {
      if (port.role === "hip") {
        hipConnectedByLeg.set(port.legId, connected);
      } else if (port.homingStatus) {
        const list = slidersByLeg.get(port.legId) ?? [];
        list.push(port.homingStatus);
        slidersByLeg.set(port.legId, list);
        sliderConnectedByLeg.set(port.legId, connected);
      }
    }
  }

  const allConnectedHipsCentered =
    hasConnectedHub &&
    LEG_IDS.every((legId) => {
      if (!hipConnectedByLeg.get(legId)) return true;
      const joints = motorAnglesToJoints(
        snapshot.motorsByLeg[legId],
        config.drive,
        config.mounts[legId]
      );
      return Math.abs(joints.hipRollDeg) <= 1;
    });

  const overallSliderStatus: SliderHomingStatus = snapshot.isHoming
    ? "homing"
    : snapshot.allSlidersHomed
      ? "homed"
      : LEG_IDS.some((legId) =>
            (slidersByLeg.get(legId) ?? []).includes("error")
          )
        ? "error"
        : "unhomed";

  const previewHighlight: HardwareHighlight | null =
    externalHighlight ??
    (activeStep === "connect" && hoveredConnectHub
      ? { kind: "hub", hubId: hoveredConnectHub }
      : null);

  const [rearMin, rearMax] = config.leg.rearSliderRange;
  const [frontMin, frontMax] = config.leg.frontSliderRange;
  const rearSpan = Math.max(1e-6, rearMax - rearMin);
  const frontSpan = Math.max(1e-6, frontMax - frontMin);

  const showHomeGhost =
    activeStep === "home" && (isHoveringHomeButton || snapshot.isHoming);

  const homeGhostSolution = showHomeGhost
    ? (() => {
        const collapsedMotors = {} as Record<LegId, LegMotorAngles>;
        for (const legId of LEG_IDS) {
          const hipRollDeg = motorAnglesToJoints(
            snapshot.motorsByLeg[legId],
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
            hipDeg: snapshot.motorsByLeg[legId].hipDeg,
            rearSliderDeg:
              rearSpec.collapseStopAngleDeg ??
              snapshot.motorsByLeg[legId].rearSliderDeg,
            frontSliderDeg:
              frontSpec.collapseStopAngleDeg ??
              snapshot.motorsByLeg[legId].frontSliderDeg,
          };
        }
        return solveRobotFromMotorAngles(config, collapsedMotors, nominalFeet);
      })()
    : null;

  return (
    <section
      aria-label={m.calibration_section_title()}
      className="flex flex-col gap-4"
    >
      <div className="flex items-center justify-between gap-2">
        <Text as="h3" variant="heading">
          {m.calibration_section_title()}
        </Text>
        {isRobotReady && (
          <Badge variant="success">
            <CheckIcon data-icon="inline-start" aria-hidden="true" />
            {m.setup_ready_badge()}
          </Badge>
        )}
      </div>

      <nav
        aria-label={m.calibration_section_title()}
        className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4"
      >
        <StepButton
          index={0}
          label={m.setup_step_connect()}
          active={activeStep === "connect"}
          done={snapshot.connected}
          onClick={() => selectStep("connect")}
        />
        <StepButton
          index={1}
          label={m.setup_step_hips()}
          active={activeStep === "hips"}
          done={allConnectedHipsCentered}
          onClick={() => selectStep("hips")}
        />
        <StepButton
          index={2}
          label={m.setup_step_home()}
          active={activeStep === "home"}
          done={snapshot.allSlidersHomed}
          onClick={() => selectStep("home")}
        />
        <StepButton
          index={3}
          label={m.setup_step_imu()}
          active={activeStep === "imu"}
          done={snapshot.allImusZeroed}
          onClick={() => selectStep("imu")}
        />
      </nav>

      <div className="grid grid-cols-1 overflow-hidden rounded-lg border border-border bg-card lg:grid-cols-12">
        {/* Live 3D Visual Stage */}
        <div className="relative flex h-72 min-h-0 flex-col border-b border-border bg-[#141518] lg:col-span-7 lg:h-full lg:min-h-[420px] lg:border-r lg:border-b-0">
          <RobotViewport
            config={config}
            solution={actualSolution}
            ghostSolution={homeGhostSolution}
            sampleLiveSolution={sampleLiveSolution}
            hubIndicators={snapshot.hubs}
            highlight={previewHighlight}
            onClearHighlight={() => {
              setHoveredConnectHub(null);
              onClearExternalHighlight();
            }}
            showAxes={false}
            inverted={isInvertedView}
            defaultTarget={SETUP_CAMERA_TARGET}
            defaultCameraPos={SETUP_CAMERA_POS}
            showToolbar={false}
          />
        </div>

        {/* Focused Calibration Controls */}
        <div className="flex flex-col justify-between gap-5 p-5 lg:col-span-5">
          {activeStep === "connect" ? (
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
                    const isSelected = hoveredConnectHub === hubId;

                    return (
                      <div
                        key={hubId}
                        onMouseEnter={() => setHoveredConnectHub(hubId)}
                        onMouseLeave={() => setHoveredConnectHub(null)}
                        className={cn(
                          "flex items-center justify-between gap-3 rounded-lg border border-border/70 bg-background/60 p-3 transition-colors",
                          isSelected && "border-primary/60 bg-primary/5"
                        )}
                      >
                        <div className="flex min-w-0 flex-col gap-1">
                          <div className="flex items-center gap-2">
                            <CpuIcon
                              className="size-4 text-muted-foreground"
                              aria-hidden="true"
                            />
                            <Text variant="body" weight="medium">
                              {getHubTitle(hubId)}
                            </Text>
                            <Badge
                              variant={isConnected ? "success" : "secondary"}
                            >
                              {getConnectionStatusLabel(hub.connectionState)}
                            </Badge>
                          </div>
                          {hub.battery && (
                            <div className="flex items-center gap-1 pl-6">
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
                        </div>

                        {isConnected ? (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              void controller.disconnectHub(hubId);
                            }}
                          >
                            <UnplugIcon className="size-3.5" />
                            {m.hubs_disconnect_button()}
                          </Button>
                        ) : (
                          <Button
                            variant="default"
                            size="sm"
                            disabled={isBusy}
                            onClick={() => {
                              void controller.connectHub(hubId);
                            }}
                          >
                            <PlugIcon className="size-3.5" />
                            {m.hubs_connect_button()}
                          </Button>
                        )}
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
                onClick={() => selectStep("hips")}
              >
                {m.setup_step_next()}
                <ArrowRightIcon className="size-4" aria-hidden="true" />
              </Button>
            </>
          ) : activeStep === "hips" ? (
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
                    disabled={!hasConnectedHub || snapshot.isHoming}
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
                    disabled={!hasConnectedHub || snapshot.isHoming}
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
                  onClick={() => selectStep("home")}
                >
                  {m.setup_step_next()}
                  <ArrowRightIcon className="size-4" aria-hidden="true" />
                </Button>
              </div>
            </>
          ) : activeStep === "home" ? (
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
                    const rearFraction =
                      (joints.rearSlider - rearMin) / rearSpan;
                    const frontFraction =
                      (frontMax - joints.frontSlider) / frontSpan;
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
                    disabled={!hasConnectedHub || snapshot.isHoming}
                    onMouseEnter={() => setIsHoveringHomeButton(true)}
                    onMouseLeave={() => setIsHoveringHomeButton(false)}
                    onFocus={() => setIsHoveringHomeButton(true)}
                    onBlur={() => setIsHoveringHomeButton(false)}
                    onClick={() => {
                      void controller.homeSliders();
                    }}
                  >
                    <UnfoldHorizontalIcon
                      className="size-4"
                      aria-hidden="true"
                    />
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
                  onClick={() => selectStep("imu")}
                >
                  {m.setup_step_next()}
                  <ArrowRightIcon className="size-4" aria-hidden="true" />
                </Button>
              </div>
            </>
          ) : (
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
                    <Badge variant="secondary">
                      {m.setup_optional_badge()}
                    </Badge>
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
                      !hasConnectedHub ||
                      !hasAnyImuTelemetry ||
                      snapshot.isZeroingImu
                    }
                    onClick={() => {
                      setImuZeroError(null);
                      void controller.zeroImu().then((result) => {
                        setImuZeroError(result.ok ? null : result.reason);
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
                        setImuZeroError(null);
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
          )}
        </div>
      </div>
    </section>
  );
}
