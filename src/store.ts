import { create } from "zustand";
import { Pose } from "@/lib/pose";

type SimulationType = "dynamic" | "kinematic";
type RenderMode = "skeleton" | "model";

interface StoreState {
  simulationType: SimulationType;
  setSimulationType: (simulationType: SimulationType) => void;
  renderMode: RenderMode;
  setRenderMode: (renderMode: RenderMode) => void;
  pose: Pose;
  setPose: (pose: Pose) => void;
  animateToPose: (targetPose: Pose, duration?: number, steps?: number) => void;
  animationTimeoutId: number | null;
}

export const useStore = create<StoreState>((set, get) => ({
  simulationType: "kinematic",
  setSimulationType: (simulationType: SimulationType) => set({ simulationType }),
  renderMode: "skeleton",
  setRenderMode: (renderMode: RenderMode) => set({ renderMode }),
  pose: Pose.zero(),
  setPose: (pose: Pose) => set({ pose }),
  animationTimeoutId: null,
  animateToPose: (targetPose, duration = 1000, steps = 30) => {
    if (get().animationTimeoutId) {
      clearTimeout(get().animationTimeoutId!);
    }

    set({ animationTimeoutId: null });

    const startPose = get().pose;
    const stepDuration = duration / steps;

    const animateStep = (step: number) => {
      if (step >= steps) {
        set({ pose: targetPose, animationTimeoutId: null });
        return;
      }

      const alpha = (step + 1) / steps;
      const nextPose = startPose.lerp(targetPose, alpha);
      set({ pose: nextPose });

      const timeoutId = window.setTimeout(() => animateStep(step + 1), stepDuration);
      set({ animationTimeoutId: timeoutId });
    };

    animateStep(0);
  },
}));
