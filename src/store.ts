import { create } from "zustand";
import { Pose } from "@/lib/poses/pose";
import { solveTransitionDuration } from "./lib/kinematics/transition";
import { motorMaxSpeed } from "./lib/kinematics/config";
import { forwardKinematics } from "./lib/kinematics/forward";

type RenderMode = "skeleton" | "model";
type Settings = { motorSpeed: number };

interface StoreState {
  renderMode: RenderMode;
  setRenderMode: (renderMode: RenderMode) => void;
  pose: Pose;
  targetPose: Pose;
  setTargetPose: (pose: Pose) => void;
  transitionToPose: (getTargetPose: () => Pose) => void;
  animationFrameId: number | null;
  settings: Settings;
  setSettings: (settings: Settings) => void;
}

export const useStore = create<StoreState>((set, get) => ({
  renderMode: "skeleton",
  setRenderMode: (renderMode: RenderMode) => set({ renderMode }),
  pose: Pose.zero(),
  targetPose: Pose.zero(),
  animationFrameId: null,
  settings: { motorSpeed: 500 },
  setSettings: (settings: Settings) => set({ settings: { ...get().settings, ...settings } }),
  setTargetPose: (targetPose) => {
    set({ targetPose });
    if (!get().animationFrameId) get().transitionToPose(() => get().targetPose);
  },
  transitionToPose: (getTargetPose: () => Pose) => {
    const startPose = get().pose;
    const startTime = performance.now();
    const targetPose = getTargetPose();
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
        set({ animationFrameId: null, pose: targetPose });
      }
    };

    const frameId = requestAnimationFrame(animate);
    set({ animationFrameId: frameId });
  },
}));
