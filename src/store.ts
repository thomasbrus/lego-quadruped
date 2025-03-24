import { create } from "zustand";
import { Pose } from "@/lib/poses/pose";
import { solveTransitionDuration } from "./lib/kinematics/transition";
import { motorMaxSpeed } from "./lib/kinematics/config";

type RenderMode = "skeleton" | "model";
type Settings = { motorSpeed: number };

interface StoreState {
  renderMode: RenderMode;
  setRenderMode: (renderMode: RenderMode) => void;
  pose: Pose;
  setPose: (pose: Pose) => void;
  settings: Settings;
  setSettings: (settings: Settings) => void;
  transitionToPose: (targetPose: Pose, duration?: number, steps?: number) => void;
  animationFrameId: number | null;
}

export const useStore = create<StoreState>((set, get) => ({
  renderMode: "skeleton",
  setRenderMode: (renderMode: RenderMode) => set({ renderMode }),
  pose: Pose.zero(),
  setPose: (pose: Pose) => set({ pose }),
  settings: { motorSpeed: 500 },
  setSettings: (settings: Settings) => set({ settings: { ...get().settings, ...settings } }),
  animationFrameId: null,
  transitionToPose: (targetPose) => {
    if (get().animationFrameId) {
      cancelAnimationFrame(get().animationFrameId!);
    }

    set({ animationFrameId: null });

    const startPose = get().pose;
    const startTime = performance.now(); // Use performance.now() for accurate timing
    const duration = solveTransitionDuration(startPose, targetPose) * (motorMaxSpeed / get().settings.motorSpeed);

    const animate = (currentTime: number) => {
      const elapsedTime = currentTime - startTime;
      const progress = Math.max(0, Math.min(elapsedTime / duration, 1));
      const nextPose = startPose.lerp(targetPose, progress);
      set({ pose: nextPose });

      if (progress < 1) {
        const frameId = requestAnimationFrame(animate);
        set({ animationFrameId: frameId });
      } else {
        set({ animationFrameId: null });
      }
    };

    const frameId = requestAnimationFrame(animate);
    set({ animationFrameId: frameId });
  },
}));
