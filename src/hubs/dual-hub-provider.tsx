import {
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

import { DualHubContext } from "./dual-hub-context";
import { DualHubController } from "./dual-hub-controller";
import { GaitController } from "./gait-controller";
import { SequenceController } from "./sequence-controller";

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
  const [sequenceController] = useState(
    () => new SequenceController(controller)
  );

  useEffect(() => {
    gaitController.attach();
    sequenceController.attach();
    void controller.connectSimulation(initialMotors);
    return () => {
      gaitController.detach();
      sequenceController.detach();
      void controller.disconnectAll();
    };
    // Connect simulated hubs once per provider mount; mode and motor changes flow through controller methods.
  }, [controller, gaitController, sequenceController]);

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

  const sequenceSnapshot = useSyncExternalStore(
    sequenceController.subscribe,
    sequenceController.getSnapshot,
    sequenceController.getSnapshot
  );

  return (
    <DualHubContext.Provider
      value={{
        controller,
        snapshot,
        gaitController,
        gaitSnapshot,
        sequenceController,
        sequenceSnapshot,
      }}
    >
      {children}
    </DualHubContext.Provider>
  );
}
