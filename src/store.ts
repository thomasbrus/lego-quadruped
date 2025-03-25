import { create } from "zustand";
import { Pose } from "@/lib/poses/pose";
import { solveTransitionDuration } from "./lib/kinematics/transition";
import { motorMaxSpeed } from "./lib/kinematics/config";
import { lerpPose } from "./lib/kinematics/utils";

type RenderMode = "skeleton" | "model";
type Settings = { motorSpeed: number };

interface StoreState {
  renderMode: RenderMode;
  setRenderMode: (renderMode: RenderMode) => void;
  pose: Pose;
  targetPose: Pose;
  setTargetPose: (pose: Pose) => void;
  transitionToPose: (targetPose: Pose) => void;
  isAnimating: boolean;
  settings: Settings;
  setSettings: (settings: Settings) => void;
}

export const useStore = create<StoreState>((set, get) => ({
  renderMode: "skeleton",
  setRenderMode: (renderMode: RenderMode) => set({ renderMode }),
  pose: Pose.zero(),
  targetPose: Pose.zero(),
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
      const progress = Math.min(elapsedTime / duration, 1);

      lerpPose(startPose, targetPose, progress).map((pose) => set({ pose }));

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
