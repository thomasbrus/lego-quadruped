import { create } from "zustand";
import { Pose } from "@/lib/poses/pose2";
import { solveTransitionDuration } from "./lib/kinematics/transition2";
import { motorMaxSpeed } from "./lib/kinematics/config2";
import { clamp } from "./lib/kinematics/utils2";
import { centerPose } from "./lib/poses/presets";

type Settings = { motorSpeed: number };

interface StoreState {
  pose: Pose;
  targetPose: Pose;
  setTargetPose: (pose: Pose) => void;
  transitionToPose: (targetPose: Pose) => void;
  isAnimating: boolean;
  settings: Settings;
  setSettings: (settings: Settings) => void;
}

export const useStore = create<StoreState>((set, get) => ({
  pose: centerPose(),
  targetPose: centerPose(),
  isAnimating: false,
  settings: { motorSpeed: 500 },
  setSettings: (settings: Settings) => set({ settings: { ...get().settings, ...settings } }),
  setTargetPose: (targetPose) => {
    set({ targetPose });
    if (!get().isAnimating) get().transitionToPose(get().targetPose);
  },
  transitionToPose: (targetPose: Pose) => {
    const startPose = get().pose;
    const startTime = performance.now();
    const duration = solveTransitionDuration(startPose, targetPose) * (motorMaxSpeed / get().settings.motorSpeed);

    const animate = (currentTime: number) => {
      const elapsedTime = currentTime - startTime;
      const progress = clamp(Math.min(elapsedTime / duration, 1), 0, 1);

      set({ pose: startPose.lerp(targetPose, progress) });

      if (progress < 1) {
        requestAnimationFrame(animate);
        set({ isAnimating: true });
      } else {
        set({ isAnimating: false, pose: targetPose });
      }
    };

    requestAnimationFrame(animate);
    set({ isAnimating: true });
  },
}));
