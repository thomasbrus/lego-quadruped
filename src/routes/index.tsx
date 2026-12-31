import { createFileRoute } from "@tanstack/react-router";
import { MenuIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { DEFAULT_ROBOT_CONFIG } from "@/assembly";
import { RobotControlsDrawer } from "@/components/controls/robot-controls-drawer";
import { AppHeader } from "@/components/layout/app-header";
import { IconButton } from "@/components/ui/icon-button";
import { RobotViewport } from "@/components/viewport/robot-viewport";
import { TelemetryRecorderControls } from "@/components/viewport/telemetry-recorder-controls";
import {
  validateViewportDisplaySearch,
  type ViewportDisplaySearch,
  type ViewportOrientationMode,
} from "@/components/viewport/viewport-search";
import { useRobotGamepad } from "@/hooks/use-robot-gamepad";
import { useTelemetryRecorder } from "@/hooks/use-telemetry-recorder";
import {
  getAverageHubImu,
  resolveDisplayMotorsByLeg,
  shouldRouteViaNeutral,
  useDualHub,
} from "@/hubs";
import type { ControlMode, InputSource } from "@/lib/gamepad";
import { m } from "@/paraglide/messages";
import {
  BODY_POSE_PRESETS,
  SEQUENCES,
  analyzeRobotStability,
  computeNominalWorldFeet,
  createNeutralBodyPose,
  extractMotorsByLeg,
  resolveBodyPosePreset,
  solveRobotBodyPose,
  solveRobotFromMotorAngles,
  type BodyPose,
  type BodyPosePreset,
  type BodyPosePresetId,
  type GaitCommand,
  type GaitType,
  type SequenceId,
} from "@/robot";

export const Route = createFileRoute("/")({
  validateSearch: validateViewportDisplaySearch,
  component: RobotPage,
});

const DEFAULT_GAIT_COMMAND: GaitCommand = { vx: 1, vy: 0, yawRate: 0 };

function areBodyPosesEqual(a: BodyPose, b: BodyPose, epsilon = 1e-4): boolean {
  return (
    Math.abs(a.position.x - b.position.x) < epsilon &&
    Math.abs(a.position.y - b.position.y) < epsilon &&
    Math.abs(a.position.z - b.position.z) < epsilon &&
    Math.abs(a.orientation.roll - b.orientation.roll) < epsilon &&
    Math.abs(a.orientation.pitch - b.orientation.pitch) < epsilon &&
    Math.abs(a.orientation.yaw - b.orientation.yaw) < epsilon
  );
}

function RobotPage() {
  const config = DEFAULT_ROBOT_CONFIG;
  const nominalFeet = computeNominalWorldFeet(config);
  const search = Route.useSearch();
  const navigate = Route.useNavigate();

  const showAxes = search.axes ?? false;
  const orientationMode: ViewportOrientationMode =
    search.orientation ?? "upright";
  const inverted = orientationMode === "inverted";
  const showStability = !inverted;

  const {
    controller,
    snapshot: hubSnapshot,
    balanceController,
    balanceSnapshot,
    gaitController,
    gaitSnapshot,
    sequenceController,
    sequenceSnapshot,
  } = useDualHub();

  const activeWorldFeet = gaitSnapshot.worldFootAnchors;
  const activeGroundedFeet = gaitSnapshot.active
    ? gaitSnapshot.groundedFeet
    : sequenceSnapshot.active
      ? sequenceSnapshot.groundedFeet
      : undefined;

  const getInitialPose = (): BodyPose =>
    hubSnapshot.connected && hubSnapshot.allSlidersHomed
      ? solveRobotFromMotorAngles(
          config,
          hubSnapshot.motorsByLeg,
          activeWorldFeet,
          { groundedFeet: activeGroundedFeet }
        ).bodyPose
      : createNeutralBodyPose(config);

  const [commandedPose, setCommandedPose] = useState<BodyPose>(getInitialPose);
  const [stagedPose, setStagedPose] = useState<BodyPose>(getInitialPose);
  const [selectedGaitCommand, setSelectedGaitCommand] =
    useState<GaitCommand>(DEFAULT_GAIT_COMMAND);
  const [selectedPresetId, setSelectedPresetId] = useState<BodyPosePresetId>(
    BODY_POSE_PRESETS[0]!.id
  );
  const [selectedSequenceId, setSelectedSequenceId] = useState<SequenceId>(
    SEQUENCES[0]!.id
  );
  const [controlMode, setControlMode] = useState<ControlMode>("pose");
  const [inputSource, setInputSource] = useState<InputSource>("on-screen");
  const [drawerOpen, setDrawerOpen] = useState(false);

  const isAutomatedMotionActive =
    balanceSnapshot.active || gaitSnapshot.active || sequenceSnapshot.active;
  const wasAutomatedMotionActiveRef = useRef(isAutomatedMotionActive);

  useEffect(() => {
    if (wasAutomatedMotionActiveRef.current && !isAutomatedMotionActive) {
      const liveGait = gaitController.getSnapshot();
      if (controlMode !== "gait" && liveGait.stanceSquare) {
        gaitController.resetWorldOrigin();
        const settled = solveRobotFromMotorAngles(
          config,
          controller.getSnapshot().motorsByLeg,
          nominalFeet
        );
        setCommandedPose(settled.bodyPose);
        setStagedPose(settled.bodyPose);
      } else {
        const settled = solveRobotFromMotorAngles(
          config,
          controller.getSnapshot().motorsByLeg,
          liveGait.worldFootAnchors
        );
        setCommandedPose(settled.bodyPose);
        setStagedPose(settled.bodyPose);
      }
    }
    wasAutomatedMotionActiveRef.current = isAutomatedMotionActive;
  }, [
    config,
    controlMode,
    controller,
    gaitController,
    isAutomatedMotionActive,
    nominalFeet,
  ]);

  const updateSearch = (patch: Partial<ViewportDisplaySearch>) => {
    void navigate({
      search: (prev) => ({ ...prev, ...patch }),
      replace: true,
    });
  };

  useEffect(() => {
    if (!drawerOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setDrawerOpen(false);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [drawerOpen]);

  const actualSolution = solveRobotFromMotorAngles(
    config,
    resolveDisplayMotorsByLeg(config, hubSnapshot),
    activeWorldFeet,
    { groundedFeet: activeGroundedFeet }
  );
  const averageImu = getAverageHubImu(hubSnapshot);
  const surfaceTilt =
    !inverted && balanceSnapshot.active
      ? balanceSnapshot.estimatedSurfaceTilt
      : null;
  const stabilityImu = surfaceTilt
    ? surfaceTilt
    : gaitSnapshot.imuLeveling
      ? averageImu
      : null;
  const stabilityAnalysis = analyzeRobotStability(config, actualSolution, {
    groundedFeet: activeGroundedFeet,
    imu: stabilityImu,
  });
  const stagedSolution = solveRobotBodyPose(
    config,
    stagedPose,
    activeWorldFeet
  );

  const hasStagedChanges =
    !isAutomatedMotionActive && !areBodyPosesEqual(stagedPose, commandedPose);

  const ghostSolution = hasStagedChanges ? stagedSolution : null;

  const sampleLiveSolution = hubSnapshot.isMoving
    ? () => {
        const liveGait = gaitController.getSnapshot();
        const liveSequence = sequenceController.getSnapshot();
        return solveRobotFromMotorAngles(
          config,
          resolveDisplayMotorsByLeg(
            config,
            hubSnapshot,
            controller.getInterpolatedMotors()
          ),
          liveGait.worldFootAnchors,
          {
            groundedFeet: liveGait.active
              ? liveGait.groundedFeet
              : liveSequence.active
                ? liveSequence.groundedFeet
                : undefined,
          }
        );
      }
    : undefined;

  const executePose = (
    nextPose: BodyPose,
    resetOrigin = false,
    options?: { viaNeutralIfNeeded?: boolean; playSound?: boolean }
  ) => {
    const liveHub = controller.getSnapshot();
    const liveBalance = balanceController.getSnapshot();
    const liveGait = gaitController.getSnapshot();
    const liveSequence = sequenceController.getSnapshot();
    if (
      !liveHub.connected ||
      !liveHub.allSlidersHomed ||
      liveBalance.active ||
      liveGait.active ||
      liveSequence.active
    ) {
      return;
    }
    if (options?.playSound) {
      gaitController.notifyPoseApplied();
    }
    if (resetOrigin) {
      gaitController.resetWorldOrigin();
    }
    const targetFeet = resetOrigin ? nominalFeet : liveGait.worldFootAnchors;
    setStagedPose(nextPose);
    setCommandedPose(nextPose);
    const nextSolution = solveRobotBodyPose(config, nextPose, targetFeet);
    const targetMotors = extractMotorsByLeg(nextSolution);
    if (
      options?.viaNeutralIfNeeded &&
      shouldRouteViaNeutral(
        config,
        liveHub.motorsByLeg,
        targetMotors,
        targetFeet
      )
    ) {
      const neutralSolution = solveRobotBodyPose(
        config,
        createNeutralBodyPose(config),
        targetFeet
      );
      if (neutralSolution.feasible) {
        controller.moveToTargetsVia(
          extractMotorsByLeg(neutralSolution),
          targetMotors
        );
        return;
      }
    }
    controller.moveToTargets(targetMotors);
  };

  const rezeroOriginIfSquare = () => {
    const liveGait = gaitController.getSnapshot();
    if (liveGait.active || !liveGait.stanceSquare) return;
    gaitController.resetWorldOrigin();
    const settled = solveRobotFromMotorAngles(
      config,
      controller.getSnapshot().motorsByLeg,
      nominalFeet
    );
    setCommandedPose(settled.bodyPose);
    setStagedPose(settled.bodyPose);
  };

  const handleSetGaitType = (type: GaitType) => {
    gaitController.setGaitType(type, { playSound: false });
  };

  const handleSelectDirection = (command: GaitCommand) => {
    setSelectedGaitCommand(command);
    if (
      gaitSnapshot.active &&
      !gaitSnapshot.stopping &&
      hubSnapshot.connected &&
      hubSnapshot.allSlidersHomed
    ) {
      gaitController.start(command);
    }
  };

  const handleStartBalance = () => {
    if (
      !hubSnapshot.connected ||
      !hubSnapshot.allSlidersHomed ||
      gaitSnapshot.active ||
      sequenceSnapshot.active
    ) {
      return;
    }
    setStagedPose(commandedPose);
    if (!gaitController.getSnapshot().stanceSquare) {
      gaitController.recoverStance({
        resetOriginOnComplete: true,
        onComplete: () => {
          balanceController.start();
        },
      });
      return;
    }
    gaitController.resetWorldOrigin();
    balanceController.start();
  };

  const handleStopBalance = () => {
    balanceController.stop();
  };

  const handleStartGait = () => {
    if (
      !hubSnapshot.connected ||
      !hubSnapshot.allSlidersHomed ||
      balanceSnapshot.active ||
      sequenceSnapshot.active
    ) {
      return;
    }
    setStagedPose(commandedPose);
    gaitController.start(selectedGaitCommand, { playStartSound: true });
  };

  const handleStartSequence = (id: SequenceId) => {
    if (
      !hubSnapshot.connected ||
      !hubSnapshot.allSlidersHomed ||
      balanceSnapshot.active ||
      gaitSnapshot.active
    ) {
      return;
    }
    setSelectedSequenceId(id);
    setStagedPose(commandedPose);
    if (!gaitController.getSnapshot().stanceSquare) {
      gaitController.recoverStance({
        resetOriginOnComplete: true,
        onComplete: () => {
          sequenceController.start(id);
        },
      });
      return;
    }
    gaitController.resetWorldOrigin();
    sequenceController.start(id);
  };

  const handleSelectPreset = (preset: BodyPosePreset) => {
    if (
      !hubSnapshot.connected ||
      !hubSnapshot.allSlidersHomed ||
      isAutomatedMotionActive
    ) {
      return;
    }
    setSelectedPresetId(preset.id);
    gaitController.notifyPoseApplied();
    const targetPose = resolveBodyPosePreset(config, preset);
    if (!gaitController.getSnapshot().stanceSquare) {
      gaitController.recoverStance({
        resetOriginOnComplete: true,
        onComplete: () => {
          executePose(targetPose, true, { viaNeutralIfNeeded: true });
        },
      });
      return;
    }
    executePose(targetPose, true, { viaNeutralIfNeeded: true });
  };

  const handleApplyPose = () => {
    if (!stagedSolution.feasible) return;
    executePose(stagedPose, false, {
      viaNeutralIfNeeded: true,
      playSound: true,
    });
  };

  const handleCancelStagedPose = () => {
    setStagedPose(commandedPose);
  };

  const handleResetPose = () => {
    if (
      !hubSnapshot.connected ||
      !hubSnapshot.allSlidersHomed ||
      isAutomatedMotionActive
    ) {
      return;
    }
    if (!gaitController.getSnapshot().stanceSquare) {
      gaitController.recoverStance({ resetOriginOnComplete: true });
      return;
    }
    executePose(createNeutralBodyPose(config), true);
  };

  const handleGamepadLivePose = (pose: BodyPose) => {
    if (!gaitController.getSnapshot().stanceSquare) return;
    executePose(pose, true);
  };

  useEffect(() => {
    return controller.onEmergencyStop(() => {
      balanceController.abort();
      sequenceController.abort();
      gaitController.abort();
      const stoppedSolution = solveRobotFromMotorAngles(
        config,
        controller.getSnapshot().motorsByLeg,
        gaitController.getSnapshot().worldFootAnchors
      );
      setCommandedPose(stoppedSolution.bodyPose);
      setStagedPose(stoppedSolution.bodyPose);
    });
  }, [
    balanceController,
    config,
    controller,
    gaitController,
    sequenceController,
  ]);

  const handleEmergencyStop = () => {
    controller.emergencyStop();
  };

  const handleGamepadTakeControl = () => {
    setStagedPose(commandedPose);
    if (inputSource !== "gamepad") {
      if (gaitController.getSnapshot().active) {
        gaitController.requestStop();
      }
      setInputSource("gamepad");
    }
  };

  const gamepadState = useRobotGamepad({
    enabled: hubSnapshot.connected && hubSnapshot.allSlidersHomed,
    mode: controlMode,
    config,
    nominalFeet,
    basePose: commandedPose,
    balanceController,
    gaitController,
    sequenceController,
    selectedPresetId,
    selectedSequenceId,
    onSelectPreset: setSelectedPresetId,
    onApplyPreset: handleSelectPreset,
    onSelectSequence: setSelectedSequenceId,
    onStartBalance: handleStartBalance,
    onStopBalance: handleStopBalance,
    onStartSequence: handleStartSequence,
    onStopSequence: () => sequenceController.requestStop(),
    onModeChange: (nextMode) => handleControlModeChange(nextMode),
    onTakeControl: handleGamepadTakeControl,
    onLivePose: handleGamepadLivePose,
    onResetPose: handleResetPose,
    onEmergencyStop: handleEmergencyStop,
  });

  const telemetryRecorder = useTelemetryRecorder({
    config,
    controller,
    gaitController,
    sequenceController,
    controlMode,
    activeGamepad: gamepadState.activeGamepad,
  });

  const gaitFeedbackActive =
    controlMode === "gait" &&
    !balanceSnapshot.active &&
    !sequenceSnapshot.active &&
    (inputSource === "on-screen" || gamepadState.inControl);

  useEffect(() => {
    gaitController.setFeedbackActive(gaitFeedbackActive);
    return () => {
      gaitController.setFeedbackActive(false);
    };
  }, [gaitController, gaitFeedbackActive]);

  const handleControlModeChange = (nextMode: ControlMode) => {
    if (
      (nextMode === "pose" ||
        nextMode === "balance" ||
        nextMode === "sequence") &&
      !isAutomatedMotionActive
    ) {
      rezeroOriginIfSquare();
    }
    setControlMode(nextMode);
  };

  const handleInputSourceChange = (nextSource: InputSource) => {
    if (nextSource === inputSource) return;
    if (nextSource === "on-screen") {
      if (gamepadState.inControl) {
        gamepadState.releaseControl();
      }
    } else {
      setStagedPose(commandedPose);
      if (gaitController.getSnapshot().active) {
        gaitController.requestStop();
      }
    }
    setInputSource(nextSource);
  };

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-background text-foreground">
      <AppHeader />

      <div className="relative flex min-h-0 flex-1">
        <main className="relative flex min-h-0 min-w-0 flex-1">
          <RobotViewport
            config={config}
            solution={actualSolution}
            ghostSolution={ghostSolution}
            sampleLiveSolution={sampleLiveSolution}
            groundedFeet={activeGroundedFeet ?? null}
            surfaceTilt={surfaceTilt}
            followRobot={gaitSnapshot.active}
            hubIndicators={hubSnapshot.hubs}
            showAxes={showAxes}
            onToggleAxes={() =>
              updateSearch({ axes: showAxes ? undefined : true })
            }
            showStability={showStability}
            inverted={inverted}
            orientationMode={orientationMode}
            onChangeOrientationMode={(nextMode) => {
              if (nextMode === "inverted") {
                if (gaitSnapshot.imuLeveling) {
                  gaitController.setImuLeveling(false, { playSound: false });
                }
                if (balanceSnapshot.active) {
                  balanceController.stop();
                }
              }
              if (nextMode === "upright" && !gaitSnapshot.active) {
                gaitController.resetWorldOrigin();
              }
              updateSearch({
                orientation: nextMode === "upright" ? undefined : nextMode,
              });
            }}
            endControls={
              <>
                <TelemetryRecorderControls recorder={telemetryRecorder} />
                <IconButton
                  variant="secondary"
                  side="bottom"
                  align="end"
                  className="ml-1 md:hidden"
                  label={m.controls_drawer_toggle()}
                  aria-expanded={drawerOpen}
                  aria-controls="body-pose-drawer"
                  onClick={() => setDrawerOpen((open) => !open)}
                >
                  <MenuIcon className="size-4" />
                </IconButton>
              </>
            }
          />
        </main>

        {drawerOpen && (
          <div
            aria-hidden="true"
            className="absolute inset-0 z-20 bg-black/50 md:hidden"
            onClick={() => setDrawerOpen(false)}
          />
        )}

        <RobotControlsDrawer
          config={config}
          drawerOpen={drawerOpen}
          onCloseDrawer={() => setDrawerOpen(false)}
          hubSnapshot={hubSnapshot}
          balanceSnapshot={balanceSnapshot}
          gaitSnapshot={gaitSnapshot}
          sequenceSnapshot={sequenceSnapshot}
          stabilityAnalysis={stabilityAnalysis}
          controlMode={controlMode}
          onControlModeChange={handleControlModeChange}
          inputSource={inputSource}
          onInputSourceChange={handleInputSourceChange}
          gamepadState={gamepadState}
          stagedPose={stagedPose}
          stagedSolution={stagedSolution}
          hasStagedChanges={hasStagedChanges}
          selectedGaitCommand={selectedGaitCommand}
          selectedPresetId={selectedPresetId}
          selectedSequenceId={selectedSequenceId}
          onStagePose={setStagedPose}
          onSelectPreset={handleSelectPreset}
          onApplyPose={handleApplyPose}
          onCancelStagedPose={handleCancelStagedPose}
          onResetPose={handleResetPose}
          onSetGaitType={handleSetGaitType}
          onSelectDirection={handleSelectDirection}
          onSetImuLeveling={(enabled) =>
            gaitController.setImuLeveling(enabled, { playSound: false })
          }
          onSetGaitEffectsEnabled={(enabled) =>
            gaitController.setEffectsEnabled(enabled)
          }
          onSetSpeedScale={(scale) =>
            gaitController.setSpeedScale(scale, { playSound: false })
          }
          onSetBalanceLevelChassis={(enabled) =>
            balanceController.setLevelChassis(enabled)
          }
          onSetBalanceShiftCom={(enabled) =>
            balanceController.setShiftCom(enabled)
          }
          onSetBalanceTargetHeight={(height) =>
            balanceController.setTargetHeight(height)
          }
          onSetBalanceEffectsEnabled={(enabled) =>
            balanceController.setEffectsEnabled(enabled)
          }
          onStartBalance={handleStartBalance}
          onStopBalance={handleStopBalance}
          onStartGait={handleStartGait}
          onStopGait={() => gaitController.requestStop()}
          onStartSequence={handleStartSequence}
          onStopSequence={() => sequenceController.requestStop()}
          onSetSequenceEffectsEnabled={(enabled) =>
            sequenceController.setEffectsEnabled(enabled)
          }
        />
      </div>
    </div>
  );
}
