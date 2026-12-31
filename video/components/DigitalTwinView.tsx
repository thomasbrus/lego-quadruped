import { useEffect, useRef, type CSSProperties } from "react";
import {
  DEFAULT_ROBOT_CONFIG,
  QUADRUPED_ASSEMBLY,
  type Vec3Tuple,
} from "@/assembly";
import { RobotScene } from "@/components/viewport/robot-scene";
import type { HardwareHighlight } from "@/hubs";
import {
  computeNominalWorldFeet,
  createGroundedFeetExcept,
  createNeutralBodyPose,
  solveRobotBodyPose,
  type BodyPose,
  type LegId,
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
  readonly zoom?: number;
  readonly showAxes?: boolean;
  readonly showStability?: boolean;
  readonly hardwareHighlight?: HardwareHighlight | null;
  readonly badge?: string;
  readonly style?: CSSProperties;
}

const NOMINAL_FEET = computeNominalWorldFeet(DEFAULT_ROBOT_CONFIG);
const NEUTRAL_POSE = createNeutralBodyPose(DEFAULT_ROBOT_CONFIG);

export function DigitalTwinView({
  bodyPose,
  poseOffset,
  footLift,
  orbitAngleRad = -Math.PI * 0.25,
  cameraRadius = 92,
  cameraHeight = 42,
  cameraTarget = [0, 10, 0],
  zoom = 1.15,
  showAxes = false,
  showStability = false,
  hardwareHighlight = null,
  badge,
  style,
}: DigitalTwinViewProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<RobotScene | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const scene = new RobotScene(container, DEFAULT_ROBOT_CONFIG, {
      assembly: QUADRUPED_ASSEMBLY,
      showAxes,
      showStability,
      autoRender: false,
      pixelRatio: 1,
    });
    sceneRef.current = scene;

    return () => {
      scene.dispose();
      sceneRef.current = null;
    };
  }, []);

  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;

    scene.setAxesVisible(showAxes);
    scene.setStabilityVisible(showStability);
    scene.setHardwareHighlight(hardwareHighlight);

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
      footLift && footLift.liftZ >= 0.2
        ? createGroundedFeetExcept([footLift.legId])
        : null;

    scene.setGroundedFeet(groundedFeet);

    const solution = solveRobotBodyPose(
      DEFAULT_ROBOT_CONFIG,
      resolvedPose,
      feet
    );
    scene.update(solution);

    const camX = cameraTarget[0] + Math.cos(orbitAngleRad) * cameraRadius;
    const camZ = cameraTarget[2] + Math.sin(orbitAngleRad) * cameraRadius;
    scene.setCameraPose([camX, cameraHeight, camZ], cameraTarget, zoom);
    scene.renderNow();
  }, [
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
    zoom,
    showAxes,
    showStability,
    hardwareHighlight,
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
            top: 20,
            right: 20,
            fontFamily: THEME.monoFamily,
            fontSize: 13,
            fontWeight: 600,
            letterSpacing: "0.08em",
            textTransform: "uppercase",
            color: THEME.colors.primary,
            backgroundColor: THEME.colors.scrim,
            border: `1px solid ${THEME.colors.primaryBorder}`,
            padding: "6px 12px",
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
