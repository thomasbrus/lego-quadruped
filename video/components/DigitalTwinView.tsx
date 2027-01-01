import { useEffect, useRef, type CSSProperties } from "react";
import { continueRender, delayRender } from "remotion";
import {
  DEFAULT_ROBOT_CONFIG,
  QUADRUPED_ASSEMBLY,
  type Vec3Tuple,
} from "@/assembly";
import type { HubIndicatorsById } from "@/components/viewport/hub-visuals";
import { RobotScene } from "@/components/viewport/robot-scene";
import type { HardwareHighlight } from "@/hubs";
import {
  computeNominalWorldFeet,
  createGroundedFeetExcept,
  createNeutralBodyPose,
  solveRobotBodyPose,
  type BodyPose,
  type LegId,
  type RobotPoseSolution,
} from "@/robot";
import { THEME } from "../theme";

export interface DigitalTwinPoseOffset {
  readonly x?: number;
  readonly y?: number;
  readonly z?: number;
  readonly roll?: number;
  readonly pitch?: number;
  readonly yaw?: number;
}

export interface DigitalTwinFootLift {
  readonly legId: LegId;
  readonly liftZ: number;
  readonly offsetX?: number;
  readonly offsetY?: number;
}

export interface DigitalTwinViewProps {
  /** Direct pre-solved RobotPoseSolution (e.g. from recorded hardware telemetry). */
  readonly solution?: RobotPoseSolution;
  /** Explicit grounded feet override (used with `solution` for stability polygon). */
  readonly groundedFeet?: Record<LegId, boolean> | null;
  /** Direct BodyPose override (e.g. from evaluateGamepadPose). */
  readonly bodyPose?: BodyPose;
  /** Offset relative to neutral standing pose. Ignored when bodyPose is provided. */
  readonly poseOffset?: DigitalTwinPoseOffset;
  /** Optional single-leg lift (for crawl/wave demos). */
  readonly footLift?: DigitalTwinFootLift;
  /** Camera orbit angle in radians around the Y axis. */
  readonly orbitAngleRad?: number;
  readonly cameraRadius?: number;
  readonly cameraHeight?: number;
  readonly cameraTarget?: Vec3Tuple;
  readonly cameraMinAspect?: number;
  readonly zoom?: number;
  readonly showAxes?: boolean;
  readonly showStability?: boolean;
  readonly inverted?: boolean;
  readonly followRobot?: boolean;
  readonly hardwareHighlight?: HardwareHighlight | null;
  readonly hubIndicators?: HubIndicatorsById | null;
  readonly badge?: string;
  readonly style?: CSSProperties;
}

const NOMINAL_FEET = computeNominalWorldFeet(DEFAULT_ROBOT_CONFIG);
const NEUTRAL_POSE = createNeutralBodyPose(DEFAULT_ROBOT_CONFIG);

export function DigitalTwinView({
  solution: externalSolution,
  groundedFeet: externalGroundedFeet,
  bodyPose,
  poseOffset,
  footLift,
  orbitAngleRad = -Math.PI * 0.25,
  cameraRadius = 92,
  cameraHeight = 42,
  cameraTarget = [0, 10, 0],
  cameraMinAspect,
  zoom = 1.15,
  showAxes = false,
  showStability = false,
  inverted = false,
  followRobot = false,
  hardwareHighlight = null,
  hubIndicators = null,
  badge,
  style,
}: DigitalTwinViewProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<RobotScene | null>(null);
  const renderHandleRef = useRef<number | null>(null);

  useEffect(() => {
    const handle = delayRender("Rendering digital twin");
    renderHandleRef.current = handle;
    const container = containerRef.current;
    if (!container) {
      continueRender(handle);
      renderHandleRef.current = null;
      return;
    }

    const scene = new RobotScene(container, DEFAULT_ROBOT_CONFIG, {
      assembly: QUADRUPED_ASSEMBLY,
      showAxes,
      showStability,
      inverted,
      minAspect: cameraMinAspect,
      autoRender: false,
      pixelRatio: 1,
    });
    sceneRef.current = scene;

    return () => {
      scene.dispose();
      sceneRef.current = null;
      if (renderHandleRef.current !== null) {
        continueRender(renderHandleRef.current);
        renderHandleRef.current = null;
      }
    };
  }, [cameraMinAspect]);

  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;

    scene.setAxesVisible(showAxes);
    scene.setStabilityVisible(showStability);
    scene.setInverted(inverted);
    scene.setHardwareHighlight(hardwareHighlight);
    scene.setHubIndicators(hubIndicators);

    const resolvedPose: BodyPose = bodyPose ?? {
      position: {
        x: NEUTRAL_POSE.position.x + (poseOffset?.x ?? 0),
        y: NEUTRAL_POSE.position.y + (poseOffset?.y ?? 0),
        z: NEUTRAL_POSE.position.z + (poseOffset?.z ?? 0),
      },
      orientation: {
        roll: poseOffset?.roll ?? 0,
        pitch: poseOffset?.pitch ?? 0,
        yaw: poseOffset?.yaw ?? 0,
      },
    };

    const feet = footLift
      ? {
          ...NOMINAL_FEET,
          [footLift.legId]: {
            x: NOMINAL_FEET[footLift.legId].x + (footLift.offsetX ?? 0),
            y: NOMINAL_FEET[footLift.legId].y + (footLift.offsetY ?? 0),
            z: NOMINAL_FEET[footLift.legId].z + footLift.liftZ,
          },
        }
      : NOMINAL_FEET;

    const groundedFeet =
      externalGroundedFeet !== undefined
        ? externalGroundedFeet
        : footLift && footLift.liftZ >= 0.2
          ? createGroundedFeetExcept([footLift.legId])
          : null;

    scene.setGroundedFeet(groundedFeet);

    const solution =
      externalSolution ??
      solveRobotBodyPose(DEFAULT_ROBOT_CONFIG, resolvedPose, feet);
    scene.update(solution);

    const effectiveTarget: Vec3Tuple =
      followRobot && !inverted
        ? [
            cameraTarget[0] + solution.bodyPose.position.x,
            cameraTarget[1],
            cameraTarget[2] - solution.bodyPose.position.y,
          ]
        : cameraTarget;

    const camX = effectiveTarget[0] + Math.cos(orbitAngleRad) * cameraRadius;
    const camZ = effectiveTarget[2] + Math.sin(orbitAngleRad) * cameraRadius;
    scene.setCameraPose([camX, cameraHeight, camZ], effectiveTarget, zoom);
    scene.renderNow();
    if (renderHandleRef.current !== null) {
      continueRender(renderHandleRef.current);
      renderHandleRef.current = null;
    }
  }, [
    externalSolution,
    externalGroundedFeet,
    bodyPose,
    poseOffset?.x,
    poseOffset?.y,
    poseOffset?.z,
    poseOffset?.roll,
    poseOffset?.pitch,
    poseOffset?.yaw,
    footLift?.legId,
    footLift?.liftZ,
    footLift?.offsetX,
    footLift?.offsetY,
    orbitAngleRad,
    cameraRadius,
    cameraHeight,
    cameraTarget[0],
    cameraTarget[1],
    cameraTarget[2],
    cameraMinAspect,
    zoom,
    showAxes,
    showStability,
    inverted,
    followRobot,
    hardwareHighlight,
    hubIndicators,
  ]);

  return (
    <div
      style={{
        position: "relative",
        width: "100%",
        height: "100%",
        overflow: "hidden",
        backgroundColor: "#141518",
        ...style,
      }}
    >
      <div
        ref={containerRef}
        style={{
          width: "100%",
          height: "100%",
        }}
      />

      {badge ? (
        <div
          style={{
            position: "absolute",
            top: 18,
            right: 18,
            fontFamily: THEME.monoFamily,
            fontSize: 12,
            fontWeight: 500,
            letterSpacing: "0.06em",
            color: THEME.colors.mutedForeground,
            backgroundColor: "rgba(10, 10, 10, 0.72)",
            border: `1px solid ${THEME.colors.border}`,
            padding: "5px 11px",
            borderRadius: THEME.radius.pill,
            pointerEvents: "none",
          }}
        >
          {badge}
        </div>
      ) : null}
    </div>
  );
}
