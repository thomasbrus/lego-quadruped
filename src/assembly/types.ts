import type { Vec3Tuple } from "@/lib/hmr-camera-state";
import type { DriveConfig, EulerDeg, LegId } from "@/robot/types";

export type { Vec3Tuple };

/**
 * A rigidly attached submodel instance placed in the robot body frame
 * (Three.js Y-up coordinates, in LEGO studs).
 */
export interface ChassisSubmodelPlacement {
  /** Unique instance ID within the assembly (e.g. "large-motors-front"). */
  id: string;
  /** Submodel ID matching an entry in SUBMODELS_CATALOG. */
  submodelId: string;
  /** Position relative to the body origin, in LEGO studs [x, y, z] (Y-up). */
  position: Vec3Tuple;
  /** Optional Euler rotation in degrees [rx, ry, rz] (XYZ order). */
  rotationDeg?: Vec3Tuple;
}

/**
 * Shared submodel bindings and mechanical constraints for the 4 identical
 * parallel worm-drive legs.
 */
export interface ParallelLegAssemblySpec {
  /** Submodel ID for the hip frame (rotates around the hip roll axis). */
  hipSubmodelId: string;
  /** Anchor names on `hipSubmodelId` defining the turntable roll endpoints, center pivot, and worm centers. */
  hipAnchors: {
    turntableRear: string;
    turntableFront: string;
    centerPivot: string;
    rearWormCenter: string;
    frontWormCenter: string;
  };
  /** Submodel ID for each moving worm-gear slider carriage. */
  sliderSubmodelId: string;
  /** Optional local rotation (degrees) applied to the rear/front slider submodel on the hip rail. */
  rearSliderRotationDeg?: Vec3Tuple;
  frontSliderRotationDeg?: Vec3Tuple;
  /** Optional submodel ID for the center pivoting slider guide mounted in the hip. */
  sliderGuideSubmodelId?: string;
  /** Optional local rotation (degrees) applied to the slider guide submodel around its pivot. */
  sliderGuideRotationDeg?: Vec3Tuple;
  /** Anchor name on `sliderGuideSubmodelId` that aligns with the hip center pivot. */
  sliderGuidePivotAnchor?: string;
  /** Optional submodel IDs for the parallel-leg rigid bodies (falls back to schematic when omitted). */
  rearLinkSubmodelId?: string;
  frontLinkSubmodelId?: string;
  footSubmodelId?: string;
  /** Optional local rotation (degrees) applied to the foot submodel around its coupler anchor. */
  footRotationDeg?: Vec3Tuple;
  /** Anchor name on `footSubmodelId` that aligns with the bottom coupler center. */
  footCouplerAnchor?: string;
  /** Vertical offset of the slider rail from the turntable roll axis (studs). */
  railVerticalOffset: number;
  /** Lateral offset of the planar mechanism from the turntable roll axis (studs). */
  railLateralOffset: number;
  /** Length of each of the two upper links connecting a slider to the bottom coupler (studs). */
  linkLength: number;
  /** Pin-to-pin width of the small bottom coupler link (studs). */
  couplerWidth: number;
  /** Distance along the sliding beam from the coupler center to the tire center (studs). */
  tireOffset: number;
  /** Radius of the balloon tire foot (studs). */
  tireRadius: number;
  /** Width of the balloon tire along its axle (studs). */
  tireWidth: number;
  /** Radius of the hip roll turntables (studs). */
  turntableRadius: number;
  /** Length of each worm screw along the rail (studs). */
  wormLength: number;
  /** Width of each worm slider carriage along the worm screw axis (studs). */
  sliderThickness: number;
  /** Minimum / maximum hip roll angle (degrees). */
  hipRollRangeDeg: readonly [min: number, max: number];
}

/**
 * Placement and motor direction configuration for a single leg mount
 * relative to the robot body origin (Three.js Y-up, in LEGO studs).
 */
export interface LegAssemblyMount {
  id: LegId;
  /** Position relative to the body origin, in LEGO studs [x, y, z] (Three.js Y-up). */
  position: Vec3Tuple;
  /** Optional leg mount orientation relative to the body frame (robot Z-up Euler degrees). */
  orientation?: EulerDeg;
  /** Side sign (+1 for left legs, -1 for right legs). */
  side: 1 | -1;
  invertHip: boolean;
  invertRearSlider: boolean;
  invertFrontSlider: boolean;
}

export interface StanceConfig {
  /** Optional standing height override (studs). Defaults to the midpoint of the reachable standing height range. */
  nominalHeight?: number;
  /** Default lateral foot stance offset relative to each hip mount (studs, outward from body). */
  nominalStanceOutward: number;
  /** Default fore-aft foot stance offset relative to each hip mount (studs). */
  nominalStanceForeAft: number;
}

/**
 * Declarative robot assembly combining physical submodel placement with
 * kinematic linkages and drive ratios.
 */
export interface RobotAssembly {
  id: string;
  chassis: readonly ChassisSubmodelPlacement[];
  leg: ParallelLegAssemblySpec;
  mounts: Record<LegId, LegAssemblyMount>;
  stance: StanceConfig;
  drive: DriveConfig;
}
