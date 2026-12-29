import {
  addVec3,
  degToRad,
  eulerDegToMat3,
  mulMat3Vec3,
  scaleVec3,
  vec3,
} from "./math";
import {
  LEG_IDS,
  type LegId,
  type RobotConfig,
  type RobotMassModel,
  type RobotPoseSolution,
  type Vec2XY,
  type Vec3,
} from "./types";

export type StabilityStatus = "stable" | "marginal" | "unstable";

export interface StabilityAnalysisOptions {
  /** Explicit grounded stance mask; when omitted, detected from foot contact Z height. */
  groundedFeet?: Record<LegId, boolean>;
  /** Height threshold (studs) below which a foot is considered grounded when auto-detecting. */
  groundContactThresholdStuds?: number;
  /** Minimum stability margin (studs) considered solidly stable (default 1.5 studs). */
  marginalThresholdStuds?: number;
  /** Optional body-local CoM calibration trim (studs) for real-world cable/battery asymmetry. */
  comTrimBody?: Vec3;
  /** Optional live IMU pitch/roll (degrees) to project CoM along the measured gravity vector. */
  imu?: { pitchDeg: number; rollDeg: number } | null;
}

export interface StabilityAnalysis {
  /** 3D center of mass in robot world Z-up coordinates (studs). */
  comWorld: Vec3;
  /** Ground-plane (`z = 0`) projection of the center of mass (studs). */
  comProjection: Vec2XY;
  /** Grounded stance mask per leg. */
  groundedFeet: Record<LegId, boolean>;
  /** Ordered list of currently grounded legs. */
  groundedLegs: readonly LegId[];
  /** Counter-clockwise 2D convex hull of grounded foot contact points (studs). */
  supportPolygon: readonly Vec2XY[];
  /**
   * Signed distance (studs) from `comProjection` to the nearest support polygon edge:
   * positive inside, negative outside.
   */
  marginStuds: number;
  status: StabilityStatus;
  /** Closest point on the support polygon boundary to `comProjection`. */
  nearestEdgePoint: Vec2XY | null;
}

export const DEFAULT_GROUND_CONTACT_THRESHOLD_STUDS = 0.25;
export const DEFAULT_MARGINAL_STABILITY_STUDS = 1.5;

const FALLBACK_MASS_MODEL: RobotMassModel = {
  chassisMassGrams: 1100,
  chassisComBody: { x: 0, y: 0, z: 0 },
  hipMassGrams: 22,
  sliderMassGrams: 2.3,
  linkMassGrams: 6.4,
  footMassGrams: 33,
};

/**
 * Determines which feet are currently resting on the ground plane (`z = 0`).
 */
export function detectGroundedFeet(
  solution: RobotPoseSolution,
  thresholdStuds = DEFAULT_GROUND_CONTACT_THRESHOLD_STUDS
): Record<LegId, boolean> {
  const result = {} as Record<LegId, boolean>;
  for (const id of LEG_IDS) {
    result[id] = solution.legs[id].pointsWorld.contactPoint.z <= thresholdStuds;
  }
  return result;
}

/**
 * Computes the 3D center of mass of the robot in world Z-up coordinates (studs),
 * combining the rigid chassis mass with each leg's moving sub-assemblies.
 */
export function computeRobotComWorld(
  config: RobotConfig,
  solution: RobotPoseSolution,
  comTrimBody?: Vec3
): Vec3 {
  const mass = config.mass ?? FALLBACK_MASS_MODEL;
  const bodyRot = eulerDegToMat3(solution.bodyPose.orientation);

  const localChassisCom = comTrimBody
    ? addVec3(mass.chassisComBody, comTrimBody)
    : mass.chassisComBody;
  const worldChassisCom = addVec3(
    solution.bodyPose.position,
    mulMat3Vec3(bodyRot, localChassisCom)
  );

  let totalMass = mass.chassisMassGrams;
  let weighted = scaleVec3(worldChassisCom, mass.chassisMassGrams);

  const addPointMass = (pos: Vec3, m: number) => {
    if (m <= 0) return;
    totalMass += m;
    weighted = addVec3(weighted, scaleVec3(pos, m));
  };

  for (const id of LEG_IDS) {
    const pts = solution.legs[id].pointsWorld;
    addPointMass(pts.centerPivot, mass.hipMassGrams);
    addPointMass(pts.rearSlider, mass.sliderMassGrams);
    addPointMass(pts.frontSlider, mass.sliderMassGrams);
    addPointMass(
      scaleVec3(addVec3(pts.rearSlider, pts.couplerRearPin), 0.5),
      mass.linkMassGrams
    );
    addPointMass(
      scaleVec3(addVec3(pts.frontSlider, pts.couplerFrontPin), 0.5),
      mass.linkMassGrams
    );
    addPointMass(pts.tireCenter, mass.footMassGrams);
  }

  return totalMass > 0 ? scaleVec3(weighted, 1 / totalMass) : vec3(0, 0, 0);
}

/**
 * Projects a 3D world CoM onto the ground plane `z = 0`.
 * When IMU pitch/roll is supplied, projects along the measured gravity direction.
 */
export function projectComToGround(
  comWorld: Vec3,
  imu?: { pitchDeg: number; rollDeg: number } | null
): Vec2XY {
  if (!imu) {
    return { x: comWorld.x, y: comWorld.y };
  }
  const pitchRad = degToRad(imu.pitchDeg);
  const rollRad = degToRad(imu.rollDeg);
  const height = Math.max(0, comWorld.z);
  return {
    x: comWorld.x + height * Math.tan(pitchRad),
    y: comWorld.y - height * Math.tan(rollRad),
  };
}

function cross2D(o: Vec2XY, a: Vec2XY, b: Vec2XY): number {
  return (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
}

/**
 * Computes the counter-clockwise 2D convex hull of a set of points using Andrew's
 * monotone chain algorithm.
 */
export function computeConvexHull2D(points: readonly Vec2XY[]): Vec2XY[] {
  if (points.length <= 1) return [...points];

  const sorted = [...points].sort((a, b) =>
    a.x !== b.x ? a.x - b.x : a.y - b.y
  );

  // Deduplicate near-identical points
  const unique: Vec2XY[] = [];
  for (const p of sorted) {
    const prev = unique[unique.length - 1];
    if (!prev || Math.hypot(p.x - prev.x, p.y - prev.y) > 1e-6) {
      unique.push(p);
    }
  }
  if (unique.length <= 2) return unique;

  const lower: Vec2XY[] = [];
  for (const p of unique) {
    while (
      lower.length >= 2 &&
      cross2D(lower[lower.length - 2]!, lower[lower.length - 1]!, p) <= 0
    ) {
      lower.pop();
    }
    lower.push(p);
  }

  const upper: Vec2XY[] = [];
  for (let i = unique.length - 1; i >= 0; i--) {
    const p = unique[i]!;
    while (
      upper.length >= 2 &&
      cross2D(upper[upper.length - 2]!, upper[upper.length - 1]!, p) <= 0
    ) {
      upper.pop();
    }
    upper.push(p);
  }

  lower.pop();
  upper.pop();
  return [...lower, ...upper];
}

function closestPointOnSegment(p: Vec2XY, a: Vec2XY, b: Vec2XY): Vec2XY {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1e-12) return a;
  const t = Math.max(
    0,
    Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / lenSq)
  );
  return { x: a.x + t * dx, y: a.y + t * dy };
}

/**
 * Computes the signed stability margin (studs) from `point` to a CCW convex hull:
 * - Positive when strictly inside the polygon (distance to nearest edge).
 * - Negative when outside (negative distance to nearest point on boundary).
 * - For degenerate polygons (< 3 vertices), returns negative distance to the segment/point.
 */
export function computeSupportPolygonMargin(
  point: Vec2XY,
  hull: readonly Vec2XY[]
): { margin: number; nearestPoint: Vec2XY | null } {
  if (hull.length === 0) {
    return { margin: -Infinity, nearestPoint: null };
  }
  if (hull.length === 1) {
    const p0 = hull[0]!;
    return {
      margin: -Math.hypot(point.x - p0.x, point.y - p0.y),
      nearestPoint: p0,
    };
  }
  if (hull.length === 2) {
    const nearest = closestPointOnSegment(point, hull[0]!, hull[1]!);
    return {
      margin: -Math.hypot(point.x - nearest.x, point.y - nearest.y),
      nearestPoint: nearest,
    };
  }

  let inside = true;
  let minDist = Infinity;
  let nearestPoint: Vec2XY | null = null;

  for (let i = 0; i < hull.length; i++) {
    const a = hull[i]!;
    const b = hull[(i + 1) % hull.length]!;
    const edgeCross = cross2D(a, b, point);
    if (edgeCross < -1e-9) {
      inside = false;
    }

    const candidate = closestPointOnSegment(point, a, b);
    const dist = Math.hypot(point.x - candidate.x, point.y - candidate.y);
    if (dist < minDist) {
      minDist = dist;
      nearestPoint = candidate;
    }
  }

  return {
    margin: inside ? minDist : -minDist,
    nearestPoint,
  };
}

/**
 * Computes the incenter (point maximizing distance to all three edges) and
 * inradius of a 2D triangle—ideal CoM target before lifting the 4th leg.
 */
export function computeTriangleIncenter(
  a: Vec2XY,
  b: Vec2XY,
  c: Vec2XY
): { center: Vec2XY; inradius: number } {
  const lenA = Math.hypot(b.x - c.x, b.y - c.y);
  const lenB = Math.hypot(c.x - a.x, c.y - a.y);
  const lenC = Math.hypot(a.x - b.x, a.y - b.y);
  const perimeter = lenA + lenB + lenC;
  if (perimeter < 1e-9) {
    return { center: a, inradius: 0 };
  }

  const center: Vec2XY = {
    x: (lenA * a.x + lenB * b.x + lenC * c.x) / perimeter,
    y: (lenA * a.y + lenB * b.y + lenC * c.y) / perimeter,
  };
  const doubleArea = Math.abs(cross2D(a, b, c));
  const inradius = doubleArea / perimeter;
  return { center, inradius };
}

/**
 * Evaluates the full static stability state for a solved robot pose.
 */
export function analyzeRobotStability(
  config: RobotConfig,
  solution: RobotPoseSolution,
  options: StabilityAnalysisOptions = {}
): StabilityAnalysis {
  const groundedFeet =
    options.groundedFeet ??
    detectGroundedFeet(
      solution,
      options.groundContactThresholdStuds ??
        DEFAULT_GROUND_CONTACT_THRESHOLD_STUDS
    );
  const groundedLegs = LEG_IDS.filter((id) => groundedFeet[id]);
  const groundedPoints = groundedLegs.map((id) => ({
    x: solution.legs[id].pointsWorld.contactPoint.x,
    y: solution.legs[id].pointsWorld.contactPoint.y,
  }));

  const supportPolygon = computeConvexHull2D(groundedPoints);
  const comWorld = computeRobotComWorld(config, solution, options.comTrimBody);
  const comProjection = projectComToGround(comWorld, options.imu);
  const { margin, nearestPoint } = computeSupportPolygonMargin(
    comProjection,
    supportPolygon
  );

  const marginalThreshold =
    options.marginalThresholdStuds ?? DEFAULT_MARGINAL_STABILITY_STUDS;
  let status: StabilityStatus;
  if (margin <= 0 || supportPolygon.length < 3) {
    status = "unstable";
  } else if (margin < marginalThreshold) {
    status = "marginal";
  } else {
    status = "stable";
  }

  return {
    comWorld,
    comProjection,
    groundedFeet,
    groundedLegs,
    supportPolygon,
    marginStuds: margin,
    status,
    nearestEdgePoint: nearestPoint,
  };
}
