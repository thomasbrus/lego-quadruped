import { useContext } from "react";

import { DualHubContext, type DualHubContextValue } from "./dual-hub-provider";

export type UseDualHubResult = DualHubContextValue;

export function useDualHub(): UseDualHubResult {
  const context = useContext(DualHubContext);
  if (!context) {
    throw new Error("useDualHub must be used within a DualHubProvider");
  }
  return context;
}
