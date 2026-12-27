import { useEffect, useState, useSyncExternalStore } from "react";

import type { LegId, LegMotorAngles } from "@/robot";

import { DualHubController, type DualHubSnapshot } from "./dual-hub-controller";

export interface UseDualHubResult {
  readonly controller: DualHubController;
  readonly snapshot: DualHubSnapshot;
}

export function useDualHub(
  initialMotors: Record<LegId, LegMotorAngles>
): UseDualHubResult {
  const [controller] = useState(() => new DualHubController(initialMotors));

  useEffect(() => {
    void controller.connectSimulated(initialMotors);
    return () => {
      void controller.disconnectAll();
    };
    // Connect simulated hubs once per mount; motor targets flow through controller methods.
  }, [controller]);

  const snapshot = useSyncExternalStore(
    controller.subscribe,
    controller.getSnapshot,
    controller.getSnapshot
  );

  return { controller, snapshot };
}
