import { useEffect, useRef, useState } from "react";

import type {
  BalanceController,
  GaitController,
  SequenceController,
} from "@/hubs";
import {
  CONTROL_MODES,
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
  BODY_POSE_PRESETS,
  GAIT_TYPES,
  SEQUENCES,
  clamp,
  createNeutralBodyPose,
  resolveBodyPosePreset,
  type BodyPose,
  type BodyPosePreset,
  type BodyPosePresetId,
  type LegId,
  type RobotConfig,
  type SequenceId,
  type Vec3,
} from "@/robot";

const UI_UPDATE_INTERVAL_MS = 33;
const POSE_DISPATCH_INTERVAL_MS = 75;
const SPEED_STEP = 0.1;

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
  basePose: BodyPose;
  balanceController: BalanceController;
  gaitController: GaitController;
  sequenceController: SequenceController;
  selectedPresetId: BodyPosePresetId;
  selectedSequenceId: SequenceId;
  onSelectPreset: (id: BodyPosePresetId) => void;
  onApplyPreset: (preset: BodyPosePreset) => void;
  onSelectSequence: (id: SequenceId) => void;
  onStartBalance: () => void;
  onStopBalance: () => void;
  onStartSequence: (id: SequenceId) => void;
  onStopSequence: () => void;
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
  basePose,
  balanceController,
  gaitController,
  sequenceController,
  selectedPresetId,
  selectedSequenceId,
  onSelectPreset,
  onApplyPreset,
  onSelectSequence,
  onStartBalance,
  onStopBalance,
  onStartSequence,
  onStopSequence,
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
  const balanceControllerRef = useRef(balanceController);
  balanceControllerRef.current = balanceController;
  const gaitControllerRef = useRef(gaitController);
  gaitControllerRef.current = gaitController;
  const sequenceControllerRef = useRef(sequenceController);
  sequenceControllerRef.current = sequenceController;
  const selectedPresetIdRef = useRef(selectedPresetId);
  selectedPresetIdRef.current = selectedPresetId;
  const selectedSequenceIdRef = useRef(selectedSequenceId);
  selectedSequenceIdRef.current = selectedSequenceId;
  const onSelectPresetRef = useRef(onSelectPreset);
  onSelectPresetRef.current = onSelectPreset;
  const onApplyPresetRef = useRef(onApplyPreset);
  onApplyPresetRef.current = onApplyPreset;
  const onSelectSequenceRef = useRef(onSelectSequence);
  onSelectSequenceRef.current = onSelectSequence;
  const onStartBalanceRef = useRef(onStartBalance);
  onStartBalanceRef.current = onStartBalance;
  const onStopBalanceRef = useRef(onStopBalance);
  onStopBalanceRef.current = onStopBalance;
  const onStartSequenceRef = useRef(onStartSequence);
  onStartSequenceRef.current = onStartSequence;
  const onStopSequenceRef = useRef(onStopSequence);
  onStopSequenceRef.current = onStopSequence;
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

  const basePoseRef = useRef<BodyPose>(basePose);
  const prevButtonsRef = useRef<Record<number, boolean>>({});
  const gamepadWalkingRef = useRef(false);
  const gamepadBalanceRef = useRef(false);
  const gamepadSequenceRef = useRef(false);
  const lastPoseSentRef = useRef<BodyPose | null>(null);
  const lastPoseSentAtRef = useRef(0);

  // Sync pose baseline when not in control so taking control starts seamlessly
  useEffect(() => {
    if (!inControl) {
      basePoseRef.current = basePose;
    }
  }, [inControl, basePose]);

  const releaseControl = (reason?: string, options?: { silent?: boolean }) => {
    const wasInControl = inControlRef.current;
    if (gamepadWalkingRef.current) {
      gamepadWalkingRef.current = false;
      gaitControllerRef.current.requestStop();
    }
    if (gamepadBalanceRef.current) {
      gamepadBalanceRef.current = false;
      balanceControllerRef.current.stop();
    }
    if (gamepadSequenceRef.current) {
      gamepadSequenceRef.current = false;
      sequenceControllerRef.current.requestStop();
    }
    lastPoseSentRef.current = null;
    inControlRef.current = false;
    setInControl(false);
    if (wasInControl && !options?.silent) {
      gaitControllerRef.current.notifyControlReleased();
    }
    if (reason) {
      setFailsafeReason(reason);
    }
  };
  const releaseControlRef = useRef(releaseControl);
  releaseControlRef.current = releaseControl;

  const takeControl = () => {
    if (!enabledRef.current) return;
    if (snapshotGamepads().length === 0) return;
    const wasInControl = inControlRef.current;
    basePoseRef.current = basePose;
    lastPoseSentRef.current = null;
    setFailsafeReason(null);
    inControlRef.current = true;
    setInControl(true);
    if (!wasInControl) {
      gaitControllerRef.current.notifyControlTaken();
    }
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
    let lastUiUpdateAt = 0;

    const justPressed = (gp: GamepadSnapshot, index: number): boolean => {
      const pressed = readButtonPressed(gp, index);
      const prev = prevButtonsRef.current[index] ?? false;
      prevButtonsRef.current[index] = pressed;
      return pressed && !prev;
    };

    const poll = () => {
      const now = performance.now();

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
        const modePrevPressed = justPressed(chosen, GAMEPAD_BUTTON.MODE_PREV);
        const modeNextPressed = justPressed(chosen, GAMEPAD_BUTTON.MODE_NEXT);
        const resetPosePressed = justPressed(chosen, GAMEPAD_BUTTON.RESET_POSE);
        const actionPressed = justPressed(chosen, GAMEPAD_BUTTON.POSE_APPLY);
        const dpadUpPressed = justPressed(chosen, GAMEPAD_BUTTON.DPAD_UP);
        const dpadDownPressed = justPressed(chosen, GAMEPAD_BUTTON.DPAD_DOWN);
        const dpadLeftPressed = justPressed(chosen, GAMEPAD_BUTTON.DPAD_LEFT);
        const dpadRightPressed = justPressed(chosen, GAMEPAD_BUTTON.DPAD_RIGHT);

        if (estopPressed) {
          releaseControlRef.current(undefined, { silent: true });
          gaitControllerRef.current.notifyEmergencyStop();
          onEmergencyStopRef.current();
        } else if (releaseControlPressed && inControlRef.current) {
          releaseControlRef.current();
        } else if (takeControlPressed && !inControlRef.current) {
          takeControlRef.current();
        }

        if (inControlRef.current) {
          const balanceCtrl = balanceControllerRef.current;
          const balanceSnap = balanceCtrl.getSnapshot();
          const gaitCtrl = gaitControllerRef.current;
          const gaitSnap = gaitCtrl.getSnapshot();
          const seqCtrl = sequenceControllerRef.current;
          const seqSnap = seqCtrl.getSnapshot();

          if (!balanceSnap.active) {
            gamepadBalanceRef.current = false;
          }
          if (!seqSnap.active) {
            gamepadSequenceRef.current = false;
          }

          if (modePrevPressed || modeNextPressed) {
            if (balanceSnap.active || gaitSnap.active || seqSnap.active) {
              gaitCtrl.notifyBlockedGaitSwitch();
            } else {
              const currentIdx = CONTROL_MODES.indexOf(modeRef.current);
              const delta = modeNextPressed ? 1 : -1;
              const nextIdx =
                (currentIdx + delta + CONTROL_MODES.length) %
                CONTROL_MODES.length;
              const nextMode = CONTROL_MODES[nextIdx]!;
              modeRef.current = nextMode;
              onModeChangeRef.current(nextMode);
              lastPoseSentRef.current = null;
              gaitCtrl.notifyModeSwitch(nextMode);
            }
          }

          if (dpadUpPressed || dpadDownPressed) {
            const delta = dpadUpPressed ? SPEED_STEP : -SPEED_STEP;
            const nextSpeed = clamp(
              Math.round((gaitSnap.speedScale + delta) * 100) / 100,
              0.2,
              1
            );
            if (Math.abs(nextSpeed - gaitSnap.speedScale) < 1e-4) {
              gaitCtrl.notifySpeedLimit();
            } else {
              gaitCtrl.setSpeedScale(nextSpeed);
            }
          }

          if (modeRef.current === "gait") {
            if (dpadLeftPressed || dpadRightPressed) {
              if (gaitSnap.active) {
                gaitCtrl.notifyBlockedGaitSwitch();
              } else {
                const currentIdx = GAIT_TYPES.indexOf(gaitSnap.gaitType);
                const delta = dpadRightPressed ? 1 : -1;
                const nextIdx =
                  (currentIdx + delta + GAIT_TYPES.length) % GAIT_TYPES.length;
                gaitCtrl.setGaitType(GAIT_TYPES[nextIdx]!);
              }
            }
            if (
              resetPosePressed &&
              !balanceSnap.active &&
              !gaitSnap.active &&
              !seqSnap.active
            ) {
              gaitCtrl.notifyResetPose();
              onResetPoseRef.current();
            }

            const evalResult = evaluateGamepadGait(chosen);
            if (evalResult.active && !balanceSnap.active && !seqSnap.active) {
              gamepadWalkingRef.current = true;
              gaitCtrl.start(evalResult.command);
            } else if (gamepadWalkingRef.current) {
              gamepadWalkingRef.current = false;
              gaitCtrl.requestStop();
            }
          } else if (modeRef.current === "balance") {
            if (gamepadWalkingRef.current) {
              gamepadWalkingRef.current = false;
              gaitCtrl.requestStop();
            }

            if (actionPressed) {
              if (balanceSnap.active) {
                gamepadBalanceRef.current = false;
                onStopBalanceRef.current();
              } else if (!gaitSnap.active && !seqSnap.active) {
                gamepadBalanceRef.current = true;
                onStartBalanceRef.current();
              }
            } else if (
              resetPosePressed &&
              !balanceSnap.active &&
              !gaitSnap.active &&
              !seqSnap.active
            ) {
              gaitCtrl.notifyResetPose();
              onResetPoseRef.current();
            }
          } else if (modeRef.current === "sequence") {
            if (gamepadWalkingRef.current) {
              gamepadWalkingRef.current = false;
              gaitCtrl.requestStop();
            }

            if (dpadLeftPressed || dpadRightPressed) {
              const currentIdx = SEQUENCES.findIndex(
                (seq) => seq.id === selectedSequenceIdRef.current
              );
              const safeIdx = currentIdx >= 0 ? currentIdx : 0;
              const delta = dpadRightPressed ? 1 : -1;
              const nextIdx =
                (safeIdx + delta + SEQUENCES.length) % SEQUENCES.length;
              const nextId = SEQUENCES[nextIdx]!.id;
              selectedSequenceIdRef.current = nextId;
              onSelectSequenceRef.current(nextId);
              gaitCtrl.notifySequenceSelected();
            }

            if (actionPressed) {
              if (seqSnap.active) {
                if (!seqSnap.stopping) {
                  gamepadSequenceRef.current = false;
                  gaitCtrl.notifySequenceStop();
                  onStopSequenceRef.current();
                }
              } else if (!balanceSnap.active && !gaitSnap.active) {
                gamepadSequenceRef.current = true;
                onStartSequenceRef.current(selectedSequenceIdRef.current);
              }
            } else if (
              resetPosePressed &&
              !balanceSnap.active &&
              !gaitSnap.active &&
              !seqSnap.active
            ) {
              gaitCtrl.notifyResetPose();
              onResetPoseRef.current();
            }
          } else {
            // Pose mode (preset baseline + live 6-DOF stick/trigger offsets)
            if (gamepadWalkingRef.current) {
              gamepadWalkingRef.current = false;
              gaitCtrl.requestStop();
            }
            if (!balanceSnap.active && !gaitSnap.active && !seqSnap.active) {
              if (resetPosePressed) {
                const neutral = createNeutralBodyPose(configRef.current);
                basePoseRef.current = neutral;
                lastPoseSentRef.current = neutral;
                lastPoseSentAtRef.current = now;
                gaitCtrl.notifyResetPose();
                onResetPoseRef.current();
              } else if (dpadLeftPressed || dpadRightPressed) {
                const currentIdx = BODY_POSE_PRESETS.findIndex(
                  (preset) => preset.id === selectedPresetIdRef.current
                );
                const safeIdx = currentIdx >= 0 ? currentIdx : 0;
                const delta = dpadRightPressed ? 1 : -1;
                const nextIdx =
                  (safeIdx + delta + BODY_POSE_PRESETS.length) %
                  BODY_POSE_PRESETS.length;
                const nextId = BODY_POSE_PRESETS[nextIdx]!.id;
                selectedPresetIdRef.current = nextId;
                onSelectPresetRef.current(nextId);
                gaitCtrl.notifyPosePresetSelected();
              } else if (actionPressed) {
                const preset =
                  BODY_POSE_PRESETS.find(
                    (item) => item.id === selectedPresetIdRef.current
                  ) ?? BODY_POSE_PRESETS[0]!;
                const targetPose = resolveBodyPosePreset(
                  configRef.current,
                  preset
                );
                basePoseRef.current = targetPose;
                lastPoseSentRef.current = targetPose;
                lastPoseSentAtRef.current = now;
                onApplyPresetRef.current(preset);
              } else {
                const pose = evaluateGamepadPose(
                  chosen,
                  configRef.current,
                  nominalFeetRef.current,
                  basePoseRef.current
                );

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
