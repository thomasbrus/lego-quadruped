import { create } from "zustand";
import { Pose } from "@/lib/pose";

interface StoreState {
  physics: boolean;
  setPhysics: (physics: boolean) => void;
  model: boolean;
  setModel: (model: boolean) => void;
  pose: Pose;
  setPose: (pose: Pose) => void;
}

export const useStore = create<StoreState>((set) => ({
  physics: false,
  setPhysics: (physics: boolean) => set({ physics }),
  model: false,
  setModel: (model: boolean) => set({ model }),
  pose: Pose.zero(),
  setPose: (pose: Pose) => set({ pose }),
}));
