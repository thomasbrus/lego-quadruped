import { createContext, type Context } from "react";

import type { BalanceController, BalanceSnapshot } from "./balance-controller";
import type { DualHubController, DualHubSnapshot } from "./dual-hub-controller";
import type { GaitController, GaitSnapshot } from "./gait-controller";
import type {
  SequenceController,
  SequenceSnapshot,
} from "./sequence-controller";

export interface DualHubContextValue {
  readonly controller: DualHubController;
  readonly snapshot: DualHubSnapshot;
  readonly balanceController: BalanceController;
  readonly balanceSnapshot: BalanceSnapshot;
  readonly gaitController: GaitController;
  readonly gaitSnapshot: GaitSnapshot;
  readonly sequenceController: SequenceController;
  readonly sequenceSnapshot: SequenceSnapshot;
}

const existingContext = import.meta.hot?.data.DualHubContext as
  Context<DualHubContextValue | null> | undefined;

export const DualHubContext =
  existingContext ?? createContext<DualHubContextValue | null>(null);

if (import.meta.hot) {
  import.meta.hot.data.DualHubContext = DualHubContext;
}
