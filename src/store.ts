import { create } from "zustand";
import { Pose } from "@/lib/pose";

interface StoreState {
  usePhysics: boolean;
  setUsePhysics: (usePhysics: boolean) => void;
  renderModel: boolean;
  setRenderModel: (renderModel: boolean) => void;
  pose: Pose;
  setPose: (pose: Pose) => void;
  animateToPose: (targetPose: Pose, duration?: number, steps?: number) => void;
  animationTimeoutId: number | null;
}

export const useStore = create<StoreState>((set, get) => ({
  usePhysics: false,
  setUsePhysics: (usePhysics: boolean) => set({ usePhysics }),
  renderModel: false,
  setRenderModel: (renderModel: boolean) => set({ renderModel }),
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
