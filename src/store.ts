import { create } from "zustand";

interface StoreState {
  debugPhysics: boolean;
  setDebugPhysics: (debug: boolean) => void;
  shoulderAngles: [number, number, number, number];
  frontHipAngles: [number, number, number, number];
  backHipAngles: [number, number, number, number];
}

export interface LimbAngles {
  shoulderAngle: number;
  leftHipAngle: number;
  rightHipAngle: number;
}

interface MotorAngles {
  portA: number;
  portB: number;
  portC: number;
  portD: number;
}

export const useStore = create<StoreState>((set, get) => ({
  debugPhysics: false,
  setDebugPhysics: (debugPhysics: boolean) => set({ debugPhysics }),
  shoulderAngles: [0, 0, 0, 0],
  frontHipAngles: [0, 0, 0, 0],
  backHipAngles: [0, 0, 0, 0],

  getLimbAngles: (index: number): LimbAngles => {
    const shoulderAngle = get().shoulderAngles[index];
    const frontHipAngles = get().frontHipAngles;
    const backHipAngles = get().backHipAngles;

    const arr = [
      { shoulderAngle, leftHipAngle: frontHipAngles[0], rightHipAngle: frontHipAngles[1] },
      { shoulderAngle, leftHipAngle: frontHipAngles[2], rightHipAngle: frontHipAngles[3] },
      { shoulderAngle, leftHipAngle: backHipAngles[0], rightHipAngle: backHipAngles[1] },
      { shoulderAngle, leftHipAngle: backHipAngles[2], rightHipAngle: backHipAngles[3] },
    ];

    return arr[index];
  },

  getMotorAngles: (hub: "front" | "back" | "center"): MotorAngles => {
    const obj = {
      front: () => {
        const [portA, portB, portC, portD] = get().frontHipAngles;
        return { portA, portB, portC, portD };
      },
      back: () => {
        const [portA, portB, portC, portD] = get().backHipAngles;
        return { portA, portB, portC, portD };
      },
      center: () => {
        const [portA, portB, portC, portD] = get().shoulderAngles;
        return { portA, portB, portC, portD };
      },
    };

    return obj[hub]();
  },
}));
