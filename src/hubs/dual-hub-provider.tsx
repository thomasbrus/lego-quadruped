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
import { GaitController, type GaitSnapshot } from "./gait-controller";

export interface DualHubContextValue {
  readonly controller: DualHubController;
  readonly snapshot: DualHubSnapshot;
  readonly gaitController: GaitController;
  readonly gaitSnapshot: GaitSnapshot;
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
  const [gaitController] = useState(() => new GaitController(controller));

  useEffect(() => {
    gaitController.attach();
    void controller.connectSimulated(initialMotors);
    return () => {
      gaitController.detach();
      void controller.disconnectAll();
    };
    // Connect simulated hubs once per provider mount; mode and motor changes flow through controller methods.
  }, [controller, gaitController]);

  const snapshot = useSyncExternalStore(
    controller.subscribe,
    controller.getSnapshot,
    controller.getSnapshot
  );

  const gaitSnapshot = useSyncExternalStore(
    gaitController.subscribe,
    gaitController.getSnapshot,
    gaitController.getSnapshot
  );

  return (
    <DualHubContext.Provider
      value={{ controller, snapshot, gaitController, gaitSnapshot }}
    >
      {children}
    </DualHubContext.Provider>
  );
}
