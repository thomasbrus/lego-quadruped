import { create } from "zustand";
import { Pose } from "@/lib/pose";

interface StoreState {
  debug: boolean;
  setDebug: (debug: boolean) => void;
  paused: boolean;
  setPaused: (paused: boolean) => void;
  pose: Pose;
  setPose: (pose: Pose) => void;
  resetPose: () => void;
}

export const useStore = create<StoreState>((set) => ({
  debug: false,
  setDebug: (debug: boolean) => set({ debug }),
  paused: true,
  setPaused: (paused: boolean) => set({ paused }),
  pose: Pose.zero(),
  setPose: (pose: Pose) => set({ pose }),
  resetPose: () => set({ pose: Pose.zero() }),
}));
