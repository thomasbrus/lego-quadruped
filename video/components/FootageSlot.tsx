import type { CSSProperties } from "react";
import {
  OffthreadVideo,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { DEFAULT_ROBOT_CONFIG, type Vec3Tuple } from "@/assembly";
import type { HubIndicatorsById } from "@/components/viewport/hub-visuals";
import type { HardwareHighlight } from "@/hubs";
import {
  MATRIX_EXPRESSIONS,
  computeNominalWorldFeet,
  createGroundedFeetExcept,
  createNeutralBodyPose,
  solveRobotBodyPose,
  type BodyPose,
  type LegId,
  type RobotPoseSolution,
} from "@/robot";
import {
  POSE_AXIS_PERIOD_SECONDS,
  VIDEO_CONFIG,
  type CameraAngle,
  type CameraMove,
  type PreviewMotion,
  type ShotSpec,
  type VisualWorld,
} from "../shots";
import { THEME } from "../theme";
import {
  DigitalTwinView,
  type DigitalTwinFootLift,
  type DigitalTwinPoseOffset,
} from "./DigitalTwinView";
import { sampleGaitSimulation } from "./gaitSimulation";
import { createHubIndicators } from "./HubEffectsCard";

const NOMINAL_FEET = computeNominalWorldFeet(DEFAULT_ROBOT_CONFIG);
const NEUTRAL_POSE = createNeutralBodyPose(DEFAULT_ROBOT_CONFIG);

interface CameraPreset {
  readonly orbitAngleRad: number;
  readonly radius: number;
  readonly height: number;
  readonly target: Vec3Tuple;
  readonly zoom: number;
}

const CAMERA_PRESETS: Readonly<Record<CameraAngle, CameraPreset>> = {
  "front-3/4": {
    orbitAngleRad: -Math.PI * 0.25,
    radius: 86,
    height: 36,
    target: [0, 10, 0],
    zoom: 1.15,
  },
  side: {
    orbitAngleRad: Math.PI * 0.5,
    radius: 86,
    height: 15,
    target: [0, 10, 0],
    zoom: 1.18,
  },
  overhead: {
    orbitAngleRad: Math.PI * 0.5,
    radius: 10,
    height: 104,
    target: [0, 8, 0],
    zoom: 1.1,
  },
  "straight-front": {
    orbitAngleRad: 0,
    radius: 80,
    height: 15,
    target: [0, 10, 0],
    zoom: 1.22,
  },
  dashboard: {
    orbitAngleRad: -Math.PI * 0.28,
    radius: 92,
    height: 44,
    target: [0, 10, 0],
    zoom: 1.1,
  },
  "low-hero": {
    orbitAngleRad: -Math.PI * 0.16,
    radius: 64,
    height: 12,
    target: [0, 11, 0],
    zoom: 1.24,
  },
  "macro-leg": {
    orbitAngleRad: -Math.PI * 0.22,
    radius: 38,
    height: 11,
    target: [8.5, 8.5, -6.5],
    zoom: 1.65,
  },
  "macro-hub": {
    orbitAngleRad: -Math.PI * 0.14,
    radius: 40,
    height: 23,
    target: [4, 15, 0],
    zoom: 1.6,
  },
};

const WORLD_FILTERS: Readonly<Record<VisualWorld, string>> = {
  studio: "none",
  "dark-rim": "contrast(1.38) brightness(0.76) saturate(1.3)",
  "mono-high-contrast": "grayscale(1) contrast(1.48) brightness(1.06)",
};

const FOLLOW_ROBOT_MOTIONS: ReadonlySet<PreviewMotion> = new Set([
  "crawl",
  "trot",
  "strafe",
  "curve",
]);

const PREVIEW_HUB_STUDIO = createHubIndicators({
  frontLight: { h: 48, s: 95, v: 100 },
  rearLight: { h: 195, s: 90, v: 100 },
  frontMatrix: MATRIX_EXPRESSIONS.alert,
  rearMatrix: MATRIX_EXPRESSIONS.happy,
});

const PREVIEW_HUB_DARK = createHubIndicators({
  frontLight: { h: 45, s: 100, v: 100 },
  rearLight: { h: 195, s: 100, v: 100 },
  frontMatrix: MATRIX_EXPRESSIONS.playful,
  rearMatrix: MATRIX_EXPRESSIONS.alert,
});

function samplePreviewRobotState(
  motion: PreviewMotion,
  timeSec: number
): {
  readonly solution: RobotPoseSolution;
  readonly groundedFeet: Record<LegId, boolean> | null;
  readonly inverted: boolean;
} {
  const pose: BodyPose = {
    position: { ...NEUTRAL_POSE.position },
    orientation: { ...NEUTRAL_POSE.orientation },
  };
  const feet = {
    FL: { ...NOMINAL_FEET.FL },
    FR: { ...NOMINAL_FEET.FR },
    RL: { ...NOMINAL_FEET.RL },
    RR: { ...NOMINAL_FEET.RR },
  };
  let groundedFeet: Record<LegId, boolean> | null = null;
  let inverted = false;

  switch (motion) {
    case "wakeup": {
      // Crisp robotic power-on: crouched poised stance -> smooth hydraulic rise -> locked hero posture
      const rise = Math.min(1, timeSec / 1.15);
      const eased = 1 - Math.pow(1 - rise, 3);
      const settle = Math.min(1, Math.max(0, (timeSec - 1.0) / 0.8));
      const settleEased = 1 - Math.pow(1 - settle, 2);
      pose.position.z = NEUTRAL_POSE.position.z - 2.4 * (1 - eased);
      pose.position.x = NEUTRAL_POSE.position.x - 0.6 * (1 - eased);
      pose.orientation.pitch = -3.0 * (1 - eased) + 1.8 * settleEased;
      break;
    }
    case "translate": {
      const slot = Math.floor((timeSec % 9) / 3);
      const local = ((timeSec % 3) / 3) * Math.PI * 2;
      if (slot === 0) pose.position.x += Math.sin(local) * 1.6;
      if (slot === 1) pose.position.y += Math.sin(local) * 2.3;
      if (slot === 2) pose.position.z += Math.sin(local) * 1.3;
      break;
    }
    case "translate-x":
      pose.position.x +=
        Math.sin((timeSec / POSE_AXIS_PERIOD_SECONDS) * Math.PI * 2) * 1.6;
      break;
    case "translate-y":
      pose.position.y +=
        Math.sin((timeSec / POSE_AXIS_PERIOD_SECONDS) * Math.PI * 2) * 2.3;
      break;
    case "translate-z":
      pose.position.z +=
        Math.sin((timeSec / POSE_AXIS_PERIOD_SECONDS) * Math.PI * 2) * 1.3;
      break;
    case "rotate": {
      const slot = Math.floor((timeSec % 9) / 3);
      const local = ((timeSec % 3) / 3) * Math.PI * 2;
      if (slot === 0) pose.orientation.roll = Math.sin(local) * 5.5;
      if (slot === 1) pose.orientation.pitch = Math.sin(local) * 3.0;
      if (slot === 2) pose.orientation.yaw = Math.sin(local) * 9.0;
      break;
    }
    case "rotate-roll":
      pose.orientation.roll =
        Math.sin((timeSec / POSE_AXIS_PERIOD_SECONDS) * Math.PI * 2) * 5.5;
      break;
    case "rotate-pitch":
      pose.orientation.pitch =
        Math.sin((timeSec / POSE_AXIS_PERIOD_SECONDS) * Math.PI * 2) * 3.0;
      break;
    case "rotate-yaw":
      pose.orientation.yaw =
        Math.sin((timeSec / POSE_AXIS_PERIOD_SECONDS) * Math.PI * 2) * 9.0;
      break;
    case "compound": {
      const p = timeSec * 2.6;
      pose.position.x += Math.sin(p) * 0.8;
      pose.position.y += Math.cos(p) * 1.3;
      pose.position.z += Math.sin(p * 2) * 0.45;
      pose.orientation.roll = Math.cos(p) * 3.2;
      pose.orientation.pitch = Math.sin(p) * 1.8;
      pose.orientation.yaw = Math.sin(p * 1.4) * 5.2;
      break;
    }
    case "pushups": {
      const p = (Math.sin(timeSec * 3.0 - Math.PI / 2) + 1) * 0.5;
      pose.position.z += -2.0 + p * 2.8;
      pose.orientation.pitch = 2.0 - p * 6.5;
      break;
    }
    case "wave": {
      pose.position.y -= 1.8;
      pose.orientation.roll = -3.2;
      pose.orientation.pitch = -3.0;
      feet.FL.z += 3.2;
      feet.FL.x += 1.6;
      feet.FL.y += Math.sin(timeSec * 7.5) * 2.2;
      groundedFeet = createGroundedFeetExcept(["FL"]);
      break;
    }
    case "sway": {
      const p = timeSec * 2.4;
      pose.position.x += Math.sin(p) * 1.1;
      pose.position.y += Math.cos(p) * 1.6;
      pose.orientation.roll = Math.cos(p) * 3.5;
      pose.orientation.pitch = Math.sin(p) * 2.0;
      break;
    }
    case "stretch": {
      const p = Math.sin(timeSec * 1.6);
      pose.position.x += p * 1.5;
      pose.orientation.pitch = p * 4.8;
      pose.position.z -= Math.abs(p) * 0.7;
      break;
    }
    case "crawl": {
      const sample = sampleGaitSimulation("crawl", timeSec);
      return {
        solution: sample.solution,
        groundedFeet: sample.groundedFeet,
        inverted: false,
      };
    }
    case "square-up": {
      const cycle = timeSec * 2.0;
      const lift = Math.max(0, Math.sin(cycle));
      feet.FL.x += (1 - lift) * 1.5;
      feet.FL.z += lift * 2.0;
      feet.RR.x -= 1.2;
      if (lift > 0.15) {
        groundedFeet = createGroundedFeetExcept(["FL"]);
      }
      break;
    }
    case "trot":
    case "strafe":
    case "turn-in-place":
    case "curve":
    case "curve-walk-off":
    case "walk-off": {
      const sample = sampleGaitSimulation(motion, timeSec);
      return {
        solution: sample.solution,
        groundedFeet: sample.groundedFeet,
        inverted: false,
      };
    }
    case "inverted-setup": {
      inverted = true;
      pose.orientation.roll = Math.sin(timeSec * 2.0) * 4.0;
      pose.position.z += Math.sin(timeSec * 2.8) * 1.4;
      break;
    }
    case "idle":
    default: {
      pose.position.z += Math.sin(timeSec * 1.8) * 0.35;
      pose.orientation.yaw = Math.sin(timeSec * 0.9) * 3.0;
      break;
    }
  }

  return {
    solution: solveRobotBodyPose(DEFAULT_ROBOT_CONFIG, pose, feet),
    groundedFeet,
    inverted,
  };
}

function computeCameraForFrame(
  preset: CameraPreset,
  move: CameraMove,
  timeSec: number
): {
  readonly orbitAngleRad: number;
  readonly radius: number;
  readonly height: number;
  readonly zoom: number;
} {
  switch (move) {
    case "push-in": {
      const progress = Math.min(1, timeSec / 4.0);
      return {
        orbitAngleRad: preset.orbitAngleRad + progress * 0.08,
        radius: preset.radius * (1 - progress * 0.14),
        height: preset.height,
        zoom: preset.zoom * (1 + progress * 0.08),
      };
    }
    case "orbit": {
      return {
        orbitAngleRad: preset.orbitAngleRad + timeSec * 0.14,
        radius: preset.radius,
        height: preset.height,
        zoom: preset.zoom,
      };
    }
    case "low-sweep": {
      return {
        orbitAngleRad: preset.orbitAngleRad + Math.sin(timeSec * 1.1) * 0.18,
        radius: preset.radius * (0.98 - Math.min(0.1, timeSec * 0.04)),
        height: Math.max(6, preset.height - Math.min(1.5, timeSec * 0.4)),
        zoom: preset.zoom,
      };
    }
    case "static":
    default:
      return {
        orbitAngleRad: preset.orbitAngleRad,
        radius: preset.radius,
        height: preset.height,
        zoom: preset.zoom,
      };
  }
}

function ViewfinderBrackets({
  compact,
  flashCut,
}: {
  readonly compact: boolean;
  readonly flashCut: boolean;
}) {
  const insetX = compact ? 10 : 18;
  const insetY = flashCut ? 100 : compact ? 10 : 18;
  const size = compact ? 14 : 24;
  const solidBorder = `2.5px solid rgba(234, 179, 8, 0.9)`;

  return (
    <div
      style={{
        position: "absolute",
        top: insetY,
        bottom: insetY,
        left: insetX,
        right: insetX,
        border: "1.5px dashed rgba(234, 179, 8, 0.42)",
        borderRadius: compact ? 6 : 10,
        pointerEvents: "none",
      }}
    >
      <div
        style={{
          position: "absolute",
          top: -1,
          left: -1,
          width: size,
          height: size,
          borderTop: solidBorder,
          borderLeft: solidBorder,
        }}
      />
      <div
        style={{
          position: "absolute",
          top: -1,
          right: -1,
          width: size,
          height: size,
          borderTop: solidBorder,
          borderRight: solidBorder,
        }}
      />
      <div
        style={{
          position: "absolute",
          bottom: -1,
          left: -1,
          width: size,
          height: size,
          borderBottom: solidBorder,
          borderLeft: solidBorder,
        }}
      />
      <div
        style={{
          position: "absolute",
          bottom: -1,
          right: -1,
          width: size,
          height: size,
          borderBottom: solidBorder,
          borderRight: solidBorder,
        }}
      />
    </div>
  );
}

export interface FootagePreviewState {
  readonly solution?: RobotPoseSolution;
  readonly bodyPose?: BodyPose;
  readonly poseOffset?: DigitalTwinPoseOffset;
  readonly footLift?: DigitalTwinFootLift;
  readonly groundedFeet?: Record<LegId, boolean> | null;
  readonly inverted?: boolean;
  readonly hubIndicators?: HubIndicatorsById | null;
  readonly hardwareHighlight?: HardwareHighlight | null;
}

export interface FootageSlotProps {
  readonly shot: ShotSpec;
  readonly style?: CSSProperties;
  readonly compact?: boolean;
  readonly videoFit?: "cover" | "contain";
  readonly previewMinAspect?: number;
  /** Compact single-line slate for ultra-fast montage cuts with letterbox bars. */
  readonly flashCut?: boolean;
  /**
   * Optional live robot state shared with a paired DigitalTwinView so the
   * footage placeholder and 3D simulator move in exact frame-locked synchrony.
   */
  readonly previewState?: FootagePreviewState;
}

export function FootageSlot({
  shot,
  style,
  compact = false,
  videoFit = "cover",
  previewMinAspect,
  flashCut = false,
  previewState,
}: FootageSlotProps) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  if (shot.file) {
    const startFrom = Math.round(
      (shot.startFromSeconds ?? 0) * VIDEO_CONFIG.fps
    );
    return (
      <div
        style={{
          position: "relative",
          width: "100%",
          height: "100%",
          overflow: "hidden",
          backgroundColor: THEME.colors.surface,
          ...style,
        }}
      >
        <OffthreadVideo
          src={staticFile(shot.file)}
          startFrom={startFrom}
          volume={shot.volume ?? 0.35}
          style={{
            width: "100%",
            height: "100%",
            objectFit: videoFit,
          }}
        />
      </div>
    );
  }

  const timeSec = frame / fps;
  const world: VisualWorld = shot.visualWorld ?? "studio";
  const motion: PreviewMotion = shot.previewMotion ?? "idle";
  const cameraMove: CameraMove = shot.cameraMove ?? "static";
  const preset = CAMERA_PRESETS[shot.cameraAngle];
  const camera = computeCameraForFrame(preset, cameraMove, timeSec);
  const fallbackState = previewState
    ? null
    : samplePreviewRobotState(motion, timeSec);
  const defaultHubIndicators =
    world === "dark-rim" ? PREVIEW_HUB_DARK : PREVIEW_HUB_STUDIO;

  return (
    <div
      style={{
        position: "relative",
        width: "100%",
        height: "100%",
        overflow: "hidden",
        backgroundColor: "#0a0a0a",
        fontFamily: THEME.fontFamily,
        color: THEME.colors.foreground,
        ...style,
      }}
    >
      {/* Live 3D robot pre-vis positioned at the shot's exact camera angle & look */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          filter: WORLD_FILTERS[world],
        }}
      >
        <DigitalTwinView
          solution={
            previewState ? previewState.solution : fallbackState?.solution
          }
          bodyPose={previewState?.bodyPose}
          poseOffset={previewState?.poseOffset}
          footLift={previewState?.footLift}
          groundedFeet={
            previewState
              ? previewState.groundedFeet
              : fallbackState?.groundedFeet
          }
          inverted={
            previewState ? previewState.inverted : fallbackState?.inverted
          }
          followRobot={!previewState && FOLLOW_ROBOT_MOTIONS.has(motion)}
          hubIndicators={previewState?.hubIndicators ?? defaultHubIndicators}
          orbitAngleRad={camera.orbitAngleRad}
          cameraRadius={camera.radius}
          cameraHeight={camera.height}
          cameraTarget={preset.target}
          cameraMinAspect={previewMinAspect}
          zoom={camera.zoom}
          hardwareHighlight={previewState?.hardwareHighlight}
        />
      </div>

      {/* Subtle warm pre-vis tint + diagonal film-placeholder hatch so it reads differently from the 3D sim */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          backgroundImage:
            "repeating-linear-gradient(-45deg, rgba(234, 179, 8, 0.03) 0px, rgba(234, 179, 8, 0.03) 2px, transparent 2px, transparent 18px)",
          pointerEvents: "none",
        }}
      />

      {/* World-specific lighting vignette */}
      {world === "dark-rim" ? (
        <div
          style={{
            position: "absolute",
            inset: 0,
            background:
              "radial-gradient(ellipse at 50% 45%, rgba(234,179,8,0.06) 0%, rgba(0,0,0,0.52) 55%, rgba(0,0,0,0.92) 100%)",
            pointerEvents: "none",
          }}
        />
      ) : world === "mono-high-contrast" ? (
        <div
          style={{
            position: "absolute",
            inset: 0,
            background:
              "radial-gradient(ellipse at 50% 50%, rgba(0,0,0,0) 40%, rgba(0,0,0,0.58) 100%)",
            pointerEvents: "none",
          }}
        />
      ) : null}

      {/* Unmistakable dashed amber placeholder frame + viewfinder brackets */}
      <ViewfinderBrackets compact={compact} flashCut={flashCut} />
    </div>
  );
}
