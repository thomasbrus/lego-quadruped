import { QUADRUPED_ASSEMBLY, deriveRobotConfig } from "@/assembly";

import type { RobotConfig } from "./types";

/**
 * Default LEGO quadruped kinematic configuration, derived directly from the
 * physical submodel assembly (`QUADRUPED_ASSEMBLY`).
 */
export const DEFAULT_ROBOT_CONFIG: RobotConfig =
  deriveRobotConfig(QUADRUPED_ASSEMBLY);
