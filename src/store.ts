import { create } from "zustand";
import { Angles, Pose } from "./components/poses";

interface StoreState {
  debug: boolean;
  setDebug: (debug: boolean) => void;
  shoulderAngles: Angles;
  frontHipAngles: Angles;
  backHipAngles: Angles;
  setShoulderAngles: (angles: Angles) => void;
  setFrontHipAngles: (angles: Angles) => void;
  setBackHipAngles: (angles: Angles) => void;
  applyPose: (pose: Pose) => void;
  resetPose: () => void;
}

export const useStore = create<StoreState>((set) => ({
  debug: false,
  setDebug: (debug: boolean) => set({ debug }),
  shoulderAngles: [0, 0, 0, 0],
  frontHipAngles: [0, 0, 0, 0],
  backHipAngles: [0, 0, 0, 0],
  setShoulderAngles: (angles: Angles) => set({ shoulderAngles: angles }),
  setFrontHipAngles: (angles: Angles) => set({ frontHipAngles: angles }),
  setBackHipAngles: (angles: Angles) => set({ backHipAngles: angles }),
  applyPose: ({ shoulderAngles, frontHipAngles, backHipAngles }) => set({ shoulderAngles, frontHipAngles, backHipAngles }),
  resetPose: () => set({ shoulderAngles: [0, 0, 0, 0], frontHipAngles: [0, 0, 0, 0], backHipAngles: [0, 0, 0, 0] }),
}));
