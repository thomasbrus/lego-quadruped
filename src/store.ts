import { create } from "zustand";

interface StoreState {
  debugPhysics: boolean;
  setDebugPhysics: (debug: boolean) => void;
  shoulderAngles: [number, number, number, number];
  hipAngles: [number, number, number, number, number, number, number, number];
}

export const useStore = create<StoreState>((set) => ({
  debugPhysics: false,
  setDebugPhysics: (debugPhysics: boolean) => set({ debugPhysics }),
  shoulderAngles: [0, 0, 0, 0],
  hipAngles: [0, 0, 0, 0, 0, 0, 0, 0],
}));
