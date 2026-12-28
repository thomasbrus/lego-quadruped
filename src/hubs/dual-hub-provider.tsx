import {
  createContext,
  useEffect,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";

import { DEFAULT_ROBOT_CONFIG } from "@/assembly";
import {
  LEG_IDS,
  computeNominalWorldFeet,
  createNeutralBodyPose,
  solveRobotBodyPose,
  type LegId,
  type LegMotorAngles,
} from "@/robot";

import { DualHubController, type DualHubSnapshot } from "./dual-hub-controller";

export interface DualHubContextValue {
  readonly controller: DualHubController;
  readonly snapshot: DualHubSnapshot;
}

export const DualHubContext = createContext<DualHubContextValue | null>(null);

function createInitialNeutralMotors(): Record<LegId, LegMotorAngles> {
  const config = DEFAULT_ROBOT_CONFIG;
  const nominalFeet = computeNominalWorldFeet(config);
  const neutral = createNeutralBodyPose(config);
  const solution = solveRobotBodyPose(config, neutral, nominalFeet);
  const motors = {} as Record<LegId, LegMotorAngles>;
  for (const id of LEG_IDS) {
    motors[id] = solution.legs[id].motors;
  }
  return motors;
}

export function DualHubProvider({ children }: { children: ReactNode }) {
  const [initialMotors] = useState(createInitialNeutralMotors);
  const [controller] = useState(() => new DualHubController(initialMotors));

  useEffect(() => {
    void controller.connectSimulated(initialMotors);
    return () => {
      void controller.disconnectAll();
    };
    // Connect simulated hubs once per provider mount; mode and motor changes flow through controller methods.
  }, [controller]);

  const snapshot = useSyncExternalStore(
    controller.subscribe,
    controller.getSnapshot,
    controller.getSnapshot
  );

  return (
    <DualHubContext.Provider value={{ controller, snapshot }}>
      {children}
    </DualHubContext.Provider>
  );
}
