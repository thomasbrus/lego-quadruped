import { create } from "zustand";

interface ShoulderAngles {
  frontLeft: number;
  frontRight: number;
  backLeft: number;
  backRight: number;
}

interface LegAngles {
  leftHipAngle: number;
  rightHipAngle: number;
}

interface AnglesState {
  shoulder: ShoulderAngles;
  frontLeftLeg: LegAngles;
  frontRightLeg: LegAngles;
  backLeftLeg: LegAngles;
  backRightLeg: LegAngles;
}

export const useAnglesStore = create<AnglesState>(() => ({
  shoulder: {
    frontLeft: 0,
    frontRight: 0,
    backLeft: 0,
    backRight: 0,
  },
  frontLeftLeg: {
    leftHipAngle: 0,
    rightHipAngle: 0,
  },
  frontRightLeg: {
    leftHipAngle: 0,
    rightHipAngle: 0,
  },
  backLeftLeg: {
    leftHipAngle: 0,
    rightHipAngle: 0,
  },
  backRightLeg: {
    leftHipAngle: 0,
    rightHipAngle: 0,
  },
}));
