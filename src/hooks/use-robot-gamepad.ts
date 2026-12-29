import { useEffect, useRef, useState } from "react";

import type { GaitController } from "@/hubs";
import {
  GAMEPAD_BUTTON,
  evaluateGamepadGait,
  evaluateGamepadPose,
  readButtonPressed,
  snapshotGamepads,
  type ControlMode,
  type GamepadSnapshot,
} from "@/lib/gamepad";
import { m } from "@/paraglide/messages";
import {
  clamp,
  type BodyPose,
  type LegId,
  type RobotConfig,
  type Vec3,
} from "@/robot";

const UI_UPDATE_INTERVAL_MS = 33;
const POSE_DISPATCH_INTERVAL_MS = 75;
const GAIT_SPEED_STEP = 0.1;

function arePosesClose(a: BodyPose, b: BodyPose): boolean {
  return (
    Math.abs(a.position.x - b.position.x) < 0.03 &&
    Math.abs(a.position.y - b.position.y) < 0.03 &&
    Math.abs(a.position.z - b.position.z) < 0.02 &&
    Math.abs(a.orientation.roll - b.orientation.roll) < 0.15 &&
    Math.abs(a.orientation.pitch - b.orientation.pitch) < 0.15 &&
    Math.abs(a.orientation.yaw - b.orientation.yaw) < 0.15
  );
}

export interface UseRobotGamepadOptions {
  enabled: boolean;
  mode: ControlMode;
  config: RobotConfig;
  nominalFeet: Record<LegId, Vec3>;
  currentHeightZ: number;
  currentLateralY?: number;
  gaitController: GaitController;
  onModeChange: (mode: ControlMode) => void;
  onTakeControl?: () => void;
  onLivePose: (pose: BodyPose) => void;
  onResetPose: () => void;
  onEmergencyStop: () => void;
}

export interface RobotGamepadState {
  readonly gamepads: readonly GamepadSnapshot[];
  readonly activeGamepad: GamepadSnapshot | null;
  readonly selectedGamepadIndex: number | null;
  readonly inControl: boolean;
  readonly failsafeReason: string | null;
  readonly selectGamepad: (index: number) => void;
  readonly takeControl: () => void;
  readonly releaseControl: (reason?: string) => void;
}

export function useRobotGamepad({
  enabled,
  mode,
  config,
  nominalFeet,
  currentHeightZ,
  currentLateralY = 0,
  gaitController,
  onModeChange,
  onTakeControl,
  onLivePose,
  onResetPose,
  onEmergencyStop,
}: UseRobotGamepadOptions): RobotGamepadState {
  const [gamepads, setGamepads] = useState<GamepadSnapshot[]>([]);
  const [selectedGamepadIndex, setSelectedGamepadIndex] = useState<
    number | null
  >(null);
  const [inControl, setInControl] = useState(false);
  const [failsafeReason, setFailsafeReason] = useState<string | null>(null);

  const enabledRef = useRef(enabled);
  enabledRef.current = enabled;
  const modeRef = useRef(mode);
  modeRef.current = mode;
  const inControlRef = useRef(inControl);
  inControlRef.current = inControl;
  const selectedIndexRef = useRef(selectedGamepadIndex);
  selectedIndexRef.current = selectedGamepadIndex;
  const configRef = useRef(config);
  configRef.current = config;
  const nominalFeetRef = useRef(nominalFeet);
  nominalFeetRef.current = nominalFeet;
  const gaitControllerRef = useRef(gaitController);
  gaitControllerRef.current = gaitController;
  const onModeChangeRef = useRef(onModeChange);
  onModeChangeRef.current = onModeChange;
  const onTakeControlRef = useRef(onTakeControl);
  onTakeControlRef.current = onTakeControl;
  const onLivePoseRef = useRef(onLivePose);
  onLivePoseRef.current = onLivePose;
  const onResetPoseRef = useRef(onResetPose);
  onResetPoseRef.current = onResetPose;
  const onEmergencyStopRef = useRef(onEmergencyStop);
  onEmergencyStopRef.current = onEmergencyStop;

  const stickyZRef = useRef(currentHeightZ);
  const stickyYRef = useRef(currentLateralY);
  const prevButtonsRef = useRef<Record<number, boolean>>({});
  const gamepadWalkingRef = useRef(false);
  const lastPoseSentRef = useRef<BodyPose | null>(null);
  const lastPoseSentAtRef = useRef(0);

  // Sync sticky pose baseline when not in control so taking control starts seamlessly
  useEffect(() => {
    if (!inControl) {
      stickyZRef.current = currentHeightZ;
      stickyYRef.current = currentLateralY;
    }
  }, [inControl, currentHeightZ, currentLateralY]);

  const releaseControl = (reason?: string) => {
    if (gamepadWalkingRef.current) {
      gamepadWalkingRef.current = false;
      gaitControllerRef.current.requestStop();
    }
    lastPoseSentRef.current = null;
    inControlRef.current = false;
    setInControl(false);
    if (reason) {
      setFailsafeReason(reason);
    }
  };
  const releaseControlRef = useRef(releaseControl);
  releaseControlRef.current = releaseControl;

  const takeControl = () => {
    if (!enabledRef.current) return;
    if (snapshotGamepads().length === 0) return;
    stickyZRef.current = currentHeightZ;
    stickyYRef.current = currentLateralY;
    lastPoseSentRef.current = null;
    setFailsafeReason(null);
    inControlRef.current = true;
    setInControl(true);
    onTakeControlRef.current?.();
  };
  const takeControlRef = useRef(takeControl);
  takeControlRef.current = takeControl;

  // Release control automatically if hubs disconnect or become unhomed
  useEffect(() => {
    if (!enabled && inControlRef.current) {
      releaseControlRef.current();
    }
  }, [enabled]);

  // Safety failsafes: tab hidden, window blur, page hide, controller disconnect
  useEffect(() => {
    const handleVisibility = () => {
      if (document.visibilityState !== "visible" && inControlRef.current) {
        releaseControlRef.current(m.gamepad_failsafe_tab_hidden());
      }
    };
    const handleBlur = () => {
      if (inControlRef.current) {
        releaseControlRef.current(m.gamepad_failsafe_window_blur());
      }
    };
    const handlePageHide = () => {
      if (inControlRef.current) {
        releaseControlRef.current(m.gamepad_failsafe_page_hide());
      }
    };
    const handleGamepadDisconnected = (event: GamepadEvent) => {
      if (
        inControlRef.current &&
        event.gamepad.index === selectedIndexRef.current
      ) {
        releaseControlRef.current(m.gamepad_failsafe_disconnected());
      }
    };

    document.addEventListener("visibilitychange", handleVisibility);
    window.addEventListener("blur", handleBlur);
    window.addEventListener("pagehide", handlePageHide);
    window.addEventListener("gamepaddisconnected", handleGamepadDisconnected);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibility);
      window.removeEventListener("blur", handleBlur);
      window.removeEventListener("pagehide", handlePageHide);
      window.removeEventListener(
        "gamepaddisconnected",
        handleGamepadDisconnected
      );
    };
  }, []);

  // Main requestAnimationFrame loop for gamepad polling and robot teleop
  useEffect(() => {
    let rafId = 0;
    let lastFrameAt = performance.now();
    let lastUiUpdateAt = 0;

    const justPressed = (gp: GamepadSnapshot, index: number): boolean => {
      const pressed = readButtonPressed(gp, index);
      const prev = prevButtonsRef.current[index] ?? false;
      prevButtonsRef.current[index] = pressed;
      return pressed && !prev;
    };

    const poll = () => {
      const now = performance.now();
      const dtSec = Math.min((now - lastFrameAt) / 1000, 0.1);
      lastFrameAt = now;

      const snaps = snapshotGamepads();
      const activeIdx = selectedIndexRef.current;
      const chosen =
        snaps.find((g) => g.index === activeIdx) ?? snaps[0] ?? null;

      if (chosen && chosen.index !== activeIdx) {
        selectedIndexRef.current = chosen.index;
        setSelectedGamepadIndex(chosen.index);
      } else if (!chosen && activeIdx !== null) {
        selectedIndexRef.current = null;
        setSelectedGamepadIndex(null);
        if (inControlRef.current) {
          releaseControlRef.current(m.gamepad_failsafe_disconnected());
        }
      }

      if (chosen && enabledRef.current) {
        const takeControlPressed = justPressed(
          chosen,
          GAMEPAD_BUTTON.TAKE_CONTROL
        );
        const releaseControlPressed = justPressed(
          chosen,
          GAMEPAD_BUTTON.RELEASE_CONTROL
        );
        const estopPressed = justPressed(chosen, GAMEPAD_BUTTON.EMERGENCY_STOP);
        const switchModePressed = justPressed(
          chosen,
          GAMEPAD_BUTTON.SWITCH_MODE
        );
        const resetPosePressed = justPressed(chosen, GAMEPAD_BUTTON.RESET_POSE);
        const imuTogglePressed = justPressed(chosen, GAMEPAD_BUTTON.IMU_TOGGLE);
        const lbPressed = justPressed(chosen, GAMEPAD_BUTTON.GAIT_PREV);
        const rbPressed = justPressed(chosen, GAMEPAD_BUTTON.GAIT_NEXT);
        const dpadUpPressed = justPressed(chosen, GAMEPAD_BUTTON.DPAD_UP);
        const dpadDownPressed = justPressed(chosen, GAMEPAD_BUTTON.DPAD_DOWN);

        if (estopPressed) {
          releaseControlRef.current();
          onEmergencyStopRef.current();
        } else if (releaseControlPressed && inControlRef.current) {
          releaseControlRef.current();
        } else if (takeControlPressed && !inControlRef.current) {
          takeControlRef.current();
        }

        if (inControlRef.current) {
          const gaitCtrl = gaitControllerRef.current;
          const gaitSnap = gaitCtrl.getSnapshot();

          if (switchModePressed && !gaitSnap.active) {
            const nextMode: ControlMode =
              modeRef.current === "pose" ? "gait" : "pose";
            modeRef.current = nextMode;
            onModeChangeRef.current(nextMode);
            lastPoseSentRef.current = null;
          }

          if (modeRef.current === "gait") {
            if ((lbPressed || rbPressed) && !gaitSnap.active) {
              gaitCtrl.setGaitType(
                gaitSnap.gaitType === "crawl" ? "trot" : "crawl"
              );
            }
            if (imuTogglePressed) {
              gaitCtrl.setImuLeveling(!gaitSnap.imuLeveling);
            }
            if (dpadUpPressed) {
              gaitCtrl.setSpeedScale(
                clamp(
                  Math.round((gaitSnap.speedScale + GAIT_SPEED_STEP) * 100) /
                    100,
                  0.2,
                  1
                )
              );
            } else if (dpadDownPressed) {
              gaitCtrl.setSpeedScale(
                clamp(
                  Math.round((gaitSnap.speedScale - GAIT_SPEED_STEP) * 100) /
                    100,
                  0.2,
                  1
                )
              );
            }

            const evalResult = evaluateGamepadGait(chosen);
            if (evalResult.active) {
              gamepadWalkingRef.current = true;
              gaitCtrl.start(evalResult.command);
            } else if (gamepadWalkingRef.current) {
              gamepadWalkingRef.current = false;
              gaitCtrl.requestStop();
            }
          } else {
            // Pose mode (hybrid Spot-style)
            if (gamepadWalkingRef.current) {
              gamepadWalkingRef.current = false;
              gaitCtrl.requestStop();
            }
            if (!gaitSnap.active) {
              if (resetPosePressed) {
                stickyZRef.current = configRef.current.body.nominalHeight;
                stickyYRef.current = 0;
                lastPoseSentRef.current = null;
                onResetPoseRef.current();
              } else {
                const { pose, nextStickyZ, nextStickyY } = evaluateGamepadPose(
                  chosen,
                  configRef.current,
                  nominalFeetRef.current,
                  stickyZRef.current,
                  dtSec,
                  stickyYRef.current
                );
                stickyZRef.current = nextStickyZ;
                stickyYRef.current = nextStickyY;

                const due =
                  now - lastPoseSentAtRef.current >= POSE_DISPATCH_INTERVAL_MS;
                const changed =
                  !lastPoseSentRef.current ||
                  !arePosesClose(pose, lastPoseSentRef.current);
                if (due && changed) {
                  lastPoseSentAtRef.current = now;
                  lastPoseSentRef.current = pose;
                  onLivePoseRef.current(pose);
                }
              }
            }
          }
        }
      } else {
        prevButtonsRef.current = {};
      }

      if (now - lastUiUpdateAt >= UI_UPDATE_INTERVAL_MS) {
        lastUiUpdateAt = now;
        setGamepads((prev) =>
          prev.length === 0 && snaps.length === 0 ? prev : snaps
        );
      }

      rafId = window.requestAnimationFrame(poll);
    };

    rafId = window.requestAnimationFrame(poll);
    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, []);

  const activeGamepad =
    gamepads.find((g) => g.index === selectedGamepadIndex) ??
    gamepads[0] ??
    null;

  return {
    gamepads,
    activeGamepad,
    selectedGamepadIndex,
    inControl,
    failsafeReason,
    selectGamepad: setSelectedGamepadIndex,
    takeControl,
    releaseControl,
  };
}
