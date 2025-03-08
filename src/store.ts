import { create } from "zustand";
import { Pose } from "./components/poses";

interface StoreState {
  debug: boolean;
  setDebug: (debug: boolean) => void;
  pose: Pose;
  setPose: (pose: Pose) => void;
  resetPose: () => void;
}

export const useStore = create<StoreState>((set) => ({
  debug: false,
  setDebug: (debug: boolean) => set({ debug }),
  pose: Pose.zero(),
  setPose: (pose: Pose) => set({ pose }),
  resetPose: () => set({ pose: Pose.zero() }),
}));
