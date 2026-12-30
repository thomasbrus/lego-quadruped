import { cn } from "cn";
import { CheckIcon } from "lucide-react";
import { useState } from "react";

import { DEFAULT_ROBOT_CONFIG, type Vec3Tuple } from "@/assembly";
import { Badge } from "@/components/ui/badge";
import { Text } from "@/components/ui/text";
import { RobotViewport } from "@/components/viewport/robot-viewport";
import {
  HUB_IDS,
  resolveDisplayMotorsByLeg,
  type DualHubController,
  type DualHubSnapshot,
  type HardwareHighlight,
  type SliderHomingStatus,
} from "@/hubs";
import { m } from "@/paraglide/messages";
import {
  LEG_IDS,
  computeNominalWorldFeet,
  motorAnglesToJoints,
  solveRobotFromMotorAngles,
  type LegId,
} from "@/robot";

import { ConnectStep, HipsStep, HomeSlidersStep, ImuStep } from "./setup-steps";

type CalibrationStepId = "connect" | "hips" | "home" | "imu";

const SETUP_CAMERA_TARGET: Vec3Tuple = [0, 11, 0];
const SETUP_CAMERA_POS: Vec3Tuple = [28, 28, -58];

interface HubSetupWizardProps {
  controller: DualHubController;
  snapshot: DualHubSnapshot;
  externalHighlight: HardwareHighlight | null;
  onClearExternalHighlight: () => void;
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
  const [hoveredConnectTarget, setHoveredConnectTarget] =
    useState<HardwareHighlight | null>(null);
  const [isHoveringAlignButton, setIsHoveringAlignButton] = useState(false);
  const [isHoveringHomeButton, setIsHoveringHomeButton] = useState(false);
  const [imuZeroError, setImuZeroError] = useState<
    "no-imu" | "tilt-too-large" | null
  >(null);

  const selectStep = (step: CalibrationStepId) => {
    setImuZeroError(null);
    setHoveredConnectTarget(null);
    setIsHoveringAlignButton(false);
    setIsHoveringHomeButton(false);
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
    const isHubConnected = hub.connectionState === "connected";
    for (const port of hub.ports) {
      const isMotorMatched = isHubConnected && port.deviceMatch === "match";
      if (port.role === "hip") {
        hipConnectedByLeg.set(port.legId, isMotorMatched);
      } else if (port.homingStatus) {
        const list = slidersByLeg.get(port.legId) ?? [];
        list.push(port.homingStatus);
        slidersByLeg.set(port.legId, list);
        const prev = sliderConnectedByLeg.get(port.legId) ?? true;
        sliderConnectedByLeg.set(port.legId, prev && isMotorMatched);
      }
    }
  }

  const hasConnectedHip = Array.from(hipConnectedByLeg.values()).some(Boolean);
  const allConnectedHipsCentered =
    hasConnectedHip &&
    LEG_IDS.every((legId) => {
      if (!hipConnectedByLeg.get(legId)) return true;
      const joints = motorAnglesToJoints(
        snapshot.motorsByLeg[legId],
        config.drive,
        config.mounts[legId]
      );
      return Math.abs(joints.hipRollDeg) <= 1;
    });

  const connectedHubs = HUB_IDS.map((hubId) => snapshot.hubs[hubId]).filter(
    (hub) => hub.connectionState === "connected"
  );
  const canHomeSliders =
    connectedHubs.length > 0 &&
    connectedHubs.every((hub) =>
      hub.ports
        .filter((port) => port.role !== "hip")
        .every((port) => port.deviceMatch === "match")
    );

  const overallSliderStatus: SliderHomingStatus = snapshot.isHoming
    ? "homing"
    : snapshot.allSlidersHomed
      ? "homed"
      : LEG_IDS.some((legId) =>
            (slidersByLeg.get(legId) ?? []).includes("error")
          )
        ? "error"
        : "unhomed";

  let stepHighlight: HardwareHighlight | null = null;
  if (activeStep === "connect") {
    stepHighlight = hoveredConnectTarget;
  } else if (activeStep === "hips" && isHoveringAlignButton) {
    stepHighlight = { kind: "motors", group: "hips" };
  } else if (
    activeStep === "home" &&
    (isHoveringHomeButton || snapshot.isHoming)
  ) {
    stepHighlight = { kind: "motors", group: "sliders" };
  }

  const previewHighlight: HardwareHighlight | null =
    externalHighlight ?? stepHighlight;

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
        <div className="relative flex h-72 min-h-0 flex-col border-b border-border bg-[#141518] lg:col-span-7 lg:h-full lg:min-h-72 lg:border-r lg:border-b-0">
          <RobotViewport
            config={config}
            solution={actualSolution}
            sampleLiveSolution={sampleLiveSolution}
            hubIndicators={snapshot.hubs}
            highlight={previewHighlight}
            onClearHighlight={() => {
              setHoveredConnectTarget(null);
              setIsHoveringAlignButton(false);
              setIsHoveringHomeButton(false);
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
          {activeStep === "connect" && (
            <ConnectStep
              controller={controller}
              snapshot={snapshot}
              hasConnectedHub={hasConnectedHub}
              hoveredConnectTarget={hoveredConnectTarget}
              onHoverTarget={setHoveredConnectTarget}
              onNext={() => selectStep("hips")}
            />
          )}
          {activeStep === "hips" && (
            <HipsStep
              config={config}
              controller={controller}
              snapshot={snapshot}
              hasConnectedHip={hasConnectedHip}
              allConnectedHipsCentered={allConnectedHipsCentered}
              hipConnectedByLeg={hipConnectedByLeg}
              onHoverAlignButton={setIsHoveringAlignButton}
              onNext={() => selectStep("home")}
            />
          )}
          {activeStep === "home" && (
            <HomeSlidersStep
              config={config}
              controller={controller}
              snapshot={snapshot}
              canHomeSliders={canHomeSliders}
              isRobotReady={isRobotReady}
              overallSliderStatus={overallSliderStatus}
              slidersByLeg={slidersByLeg}
              sliderConnectedByLeg={sliderConnectedByLeg}
              onHoverHomeButton={setIsHoveringHomeButton}
              onNext={() => selectStep("imu")}
            />
          )}
          {activeStep === "imu" && (
            <ImuStep
              controller={controller}
              snapshot={snapshot}
              hasConnectedHub={hasConnectedHub}
              hasAnyImuTelemetry={hasAnyImuTelemetry}
              isRobotReady={isRobotReady}
              imuZeroError={imuZeroError}
              onSetImuZeroError={setImuZeroError}
            />
          )}
        </div>
      </div>
    </section>
  );
}
