import {
  AbsoluteFill,
  Easing,
  Sequence,
  interpolate,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { DEFAULT_ROBOT_CONFIG } from "@/assembly";
import type { HardwareHighlight } from "@/hubs";
import {
  CALIBRATION_ACTIVE_LIGHT_COLOR,
  CALIBRATION_SUCCESS_LIGHT_COLOR,
  LEG_IDS,
  MATRIX_EXPRESSIONS,
  computeNominalWorldFeet,
  createNeutralBodyPose,
  getCalibrationSoundCueTones,
  jointsToMotorAngles,
  solveRobotBodyPose,
  solveRobotFromMotorAngles,
  type LegId,
  type LegMotorAngles,
  type RobotPoseSolution,
} from "@/robot";
import { ControlLoopDiagram } from "../components/ControlLoopDiagram";
import { DigitalTwinView } from "../components/DigitalTwinView";
import { FootageSlot } from "../components/FootageSlot";
import { createHubIndicators } from "../components/HubEffectsCard";
import { HubSoundCue } from "../components/HubSoundCue";
import {
  ChapterTag,
  SplitFrame,
  StoryCaption,
} from "../components/MotionPrimitives";
import { sampleTurnInPlaceSimulation } from "../components/turnInPlaceSimulation";
import { SCENE_DURATIONS, SHOTS, seconds } from "../shots";
import { THEME } from "../theme";

const BEAT_ONE_FRAMES = seconds(8);
const BEAT_TWO_FRAMES = seconds(8);
const BEAT_THREE_FRAMES = seconds(8);
const BEAT_FOUR_FRAMES =
  SCENE_DURATIONS.architecture -
  BEAT_ONE_FRAMES -
  BEAT_TWO_FRAMES -
  BEAT_THREE_FRAMES;

const BEAT_TWO_START = BEAT_ONE_FRAMES;
const BEAT_THREE_START = BEAT_TWO_START + BEAT_TWO_FRAMES;
const BEAT_FOUR_START = BEAT_THREE_START + BEAT_THREE_FRAMES;

const PLAYFUL_HUB_INDICATORS = createHubIndicators({
  frontLight: { h: 195, s: 90, v: 100 },
  rearLight: { h: 48, s: 95, v: 100 },
  frontMatrix: MATRIX_EXPRESSIONS.playful,
  rearMatrix: MATRIX_EXPRESSIONS.happy,
});

const ACTIVE_HUB_INDICATORS = createHubIndicators({
  frontLight: CALIBRATION_ACTIVE_LIGHT_COLOR,
  rearLight: CALIBRATION_ACTIVE_LIGHT_COLOR,
  frontMatrix: MATRIX_EXPRESSIONS.neutral,
  rearMatrix: MATRIX_EXPRESSIONS.neutral,
});

const READY_HUB_INDICATORS = createHubIndicators({
  frontLight: CALIBRATION_SUCCESS_LIGHT_COLOR,
  rearLight: CALIBRATION_SUCCESS_LIGHT_COLOR,
  frontMatrix: MATRIX_EXPRESSIONS.happy,
  rearMatrix: MATRIX_EXPRESSIONS.happy,
});

const HIPS_ZERO_TONES = getCalibrationSoundCueTones("calibration-hips-zero");
const HOME_START_TONES = getCalibrationSoundCueTones("calibration-start");
const HOME_DONE_TONES = getCalibrationSoundCueTones("calibration-done");
const SETUP_CAMERA_TARGET = [0, 11, 0] as const;
const INITIAL_CAMERA_ORBIT_RAD = -Math.PI * 0.25;

// Beat 4 (240 frames = 8.0s): mirrors the app's /setup wizard on the robot's back:
// Initial pose: all leg sliders inward, all hips tilted outwards.
// 1. Zero hips from outward angles to 0°
// 2. Drive all 8 leg sliders outward at constant speed until stalled against outer stops
// 3. Reset encoders at the stops and move all 8 sliders smoothly back to neutral
const HIPS_MOVE_START = 16;
const HIPS_MOVE_END = 56;
const HOME_SLIDERS_START = 70;
const HOME_SLIDERS_STALL_END = 132;
const HOME_RETURN_START = 152;
const HOME_RETURN_END = 204;

export interface SetupCalibrationTiming {
  readonly hipsMoveStart: number;
  readonly hipsMoveEnd: number;
  readonly homeSlidersStart: number;
  readonly homeSlidersStallEnd: number;
  readonly homeReturnStart: number;
  readonly homeReturnEnd: number;
  readonly imuStart?: number;
  readonly imuZeroEnd?: number;
}

const DEFAULT_SETUP_TIMING: SetupCalibrationTiming = {
  hipsMoveStart: HIPS_MOVE_START,
  hipsMoveEnd: HIPS_MOVE_END,
  homeSlidersStart: HOME_SLIDERS_START,
  homeSlidersStallEnd: HOME_SLIDERS_STALL_END,
  homeReturnStart: HOME_RETURN_START,
  homeReturnEnd: HOME_RETURN_END,
};

export const SETUP_CALIBRATION_DURATION_FRAMES = BEAT_FOUR_FRAMES;
export const SETUP_CALIBRATION_MILESTONES = {
  hipsCentered: HIPS_MOVE_END,
  slidersStart: HOME_SLIDERS_START,
  homingComplete: HOME_RETURN_END,
} as const;

const NOMINAL_FEET = computeNominalWorldFeet(DEFAULT_ROBOT_CONFIG);
const NEUTRAL_SOLUTION = solveRobotBodyPose(
  DEFAULT_ROBOT_CONFIG,
  createNeutralBodyPose(DEFAULT_ROBOT_CONFIG),
  NOMINAL_FEET
);

const INITIAL_HIP_OUTWARD_DEG = 25;
const INITIAL_REAR_SLIDER = DEFAULT_ROBOT_CONFIG.leg.rearSliderRange[1];
const INITIAL_FRONT_SLIDER = DEFAULT_ROBOT_CONFIG.leg.frontSliderRange[0];
const COLLAPSE_REAR = DEFAULT_ROBOT_CONFIG.leg.rearSliderRange[0];
const COLLAPSE_FRONT = DEFAULT_ROBOT_CONFIG.leg.frontSliderRange[1];

const STALL_TRAVEL = Math.max(
  INITIAL_REAR_SLIDER - COLLAPSE_REAR,
  COLLAPSE_FRONT - INITIAL_FRONT_SLIDER
);

export function evaluateSetupHomingState(
  localFrame: number,
  timing: SetupCalibrationTiming = DEFAULT_SETUP_TIMING
): {
  solution: RobotPoseSolution;
  inverted: boolean;
  highlight: HardwareHighlight | null;
  hubIndicators: ReturnType<typeof createHubIndicators>;
  badge: string;
} {
  const hipProgress = interpolate(
    localFrame,
    [timing.hipsMoveStart, timing.hipsMoveEnd],
    [0, 1],
    {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.inOut(Easing.cubic),
    }
  );
  const returnProgress = interpolate(
    localFrame,
    [timing.homeReturnStart, timing.homeReturnEnd],
    [0, 1],
    {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.inOut(Easing.cubic),
    }
  );
  const stallDuration = Math.max(
    1,
    timing.homeSlidersStallEnd - timing.homeSlidersStart
  );
  const stallSpeedPerFrame = STALL_TRAVEL / stallDuration;
  const stallElapsed = Math.max(0, localFrame - timing.homeSlidersStart);

  const motorsByLeg = {} as Record<LegId, LegMotorAngles>;
  for (const id of LEG_IDS) {
    const startHip =
      DEFAULT_ROBOT_CONFIG.mounts[id].side * INITIAL_HIP_OUTWARD_DEG;
    const hipRollDeg = startHip * (1 - hipProgress);
    const neutralSliders = NEUTRAL_SOLUTION.legs[id].joints;

    let rearSlider: number;
    let frontSlider: number;
    if (localFrame < timing.homeSlidersStart) {
      rearSlider = INITIAL_REAR_SLIDER;
      frontSlider = INITIAL_FRONT_SLIDER;
    } else if (localFrame < timing.homeReturnStart) {
      rearSlider = Math.max(
        COLLAPSE_REAR,
        INITIAL_REAR_SLIDER - stallSpeedPerFrame * stallElapsed
      );
      frontSlider = Math.min(
        COLLAPSE_FRONT,
        INITIAL_FRONT_SLIDER + stallSpeedPerFrame * stallElapsed
      );
    } else {
      rearSlider =
        COLLAPSE_REAR +
        (neutralSliders.rearSlider - COLLAPSE_REAR) * returnProgress;
      frontSlider =
        COLLAPSE_FRONT +
        (neutralSliders.frontSlider - COLLAPSE_FRONT) * returnProgress;
    }

    motorsByLeg[id] = jointsToMotorAngles(
      { hipRollDeg, rearSlider, frontSlider },
      DEFAULT_ROBOT_CONFIG.drive,
      DEFAULT_ROBOT_CONFIG.mounts[id]
    );
  }

  const solution = solveRobotFromMotorAngles(
    DEFAULT_ROBOT_CONFIG,
    motorsByLeg,
    NOMINAL_FEET
  );

  if (localFrame < timing.hipsMoveEnd) {
    return {
      solution,
      inverted: true,
      highlight: { kind: "motors", group: "hips" },
      hubIndicators: ACTIVE_HUB_INDICATORS,
      badge: "Guided Setup · 1. Zero Hips",
    };
  }
  if (localFrame < timing.homeSlidersStart) {
    return {
      solution,
      inverted: true,
      highlight: { kind: "motors", group: "hips" },
      hubIndicators: READY_HUB_INDICATORS,
      badge: "Guided Setup · Hips Centered",
    };
  }
  if (localFrame < timing.homeReturnStart) {
    return {
      solution,
      inverted: true,
      highlight: { kind: "motors", group: "sliders" },
      hubIndicators: ACTIVE_HUB_INDICATORS,
      badge: "Guided Setup · 2. Stall-Home Sliders",
    };
  }
  if (localFrame < timing.homeReturnEnd) {
    return {
      solution,
      inverted: true,
      highlight: { kind: "motors", group: "sliders" },
      hubIndicators: ACTIVE_HUB_INDICATORS,
      badge: "Guided Setup · 3. Move to Neutral",
    };
  }
  if (timing.imuStart !== undefined && localFrame >= timing.imuStart) {
    if (timing.imuZeroEnd !== undefined && localFrame < timing.imuZeroEnd) {
      return {
        solution,
        inverted: false,
        highlight: { kind: "hubs" },
        hubIndicators: ACTIVE_HUB_INDICATORS,
        badge: "Guided Setup · 4. Zero IMU",
      };
    }
    return {
      solution,
      inverted: false,
      highlight: null,
      hubIndicators: READY_HUB_INDICATORS,
      badge: "Guided Setup · Ready",
    };
  }
  return {
    solution,
    inverted: true,
    highlight: null,
    hubIndicators: READY_HUB_INDICATORS,
    badge: "Guided Setup · Homed & Ready",
  };
}

function SetupCalibrationBeat() {
  const localFrame = useCurrentFrame();
  const setupState = evaluateSetupHomingState(localFrame);

  return (
    <>
      <Sequence from={HIPS_MOVE_END} durationInFrames={30}>
        <HubSoundCue tones={HIPS_ZERO_TONES} volume={0.45} />
      </Sequence>
      <Sequence from={HOME_SLIDERS_START} durationInFrames={30}>
        <HubSoundCue tones={HOME_START_TONES} volume={0.45} />
      </Sequence>
      <Sequence from={HOME_RETURN_END} durationInFrames={25}>
        <HubSoundCue tones={HOME_DONE_TONES} volume={0.45} />
      </Sequence>
      <SplitFrame
        left={
          <FootageSlot
            shot={SHOTS.setupCalibration}
            previewState={{
              solution: setupState.solution,
              inverted: true,
              hubIndicators: setupState.hubIndicators,
            }}
          />
        }
        right={
          <DigitalTwinView
            solution={setupState.solution}
            inverted
            orbitAngleRad={INITIAL_CAMERA_ORBIT_RAD}
            cameraRadius={92}
            cameraHeight={40}
            cameraTarget={SETUP_CAMERA_TARGET}
            zoom={1.15}
            hardwareHighlight={setupState.highlight}
            hubIndicators={setupState.hubIndicators}
            badge={setupState.badge}
          />
        }
        ratio={0.5}
        gap={24}
        padding={48}
        paddingBottom={148}
      />
      <StoryCaption
        text="No limit switches: guided setup zeros the hips, stall-homes all eight sliders, and calibrates the IMU."
        durationInFrames={BEAT_FOUR_FRAMES}
      />
    </>
  );
}

function getBeatOneHighlight(localFrame: number): HardwareHighlight {
  if (localFrame < BEAT_ONE_FRAMES * 0.45) {
    return { kind: "hubs" };
  }
  if (localFrame < BEAT_ONE_FRAMES * 0.72) {
    return { kind: "motors", group: "sliders" };
  }
  return { kind: "motors", group: "hips" };
}

export function ArchitectureScene() {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const turnSample =
    frame < BEAT_FOUR_START ? sampleTurnInPlaceSimulation(frame / fps) : null;

  const isBeatThree = frame >= BEAT_THREE_START && frame < BEAT_FOUR_START;

  return (
    <AbsoluteFill
      style={{
        backgroundColor: THEME.colors.background,
        fontFamily: THEME.fontFamily,
      }}
    >
      {/* Beat 1: 100% Pure LEGO, True Quadruped */}
      <Sequence from={0} durationInFrames={BEAT_ONE_FRAMES}>
        <SplitFrame
          left={
            <FootageSlot
              shot={SHOTS.hardwareOverview}
              previewState={{
                solution: turnSample?.solution,
                groundedFeet: turnSample?.groundedFeet,
              }}
            />
          }
          right={
            <DigitalTwinView
              solution={turnSample?.solution}
              groundedFeet={turnSample?.groundedFeet}
              orbitAngleRad={INITIAL_CAMERA_ORBIT_RAD}
              cameraRadius={96}
              cameraHeight={44}
              zoom={1.15}
              hardwareHighlight={getBeatOneHighlight(frame)}
              badge="100% LEGO · 2 Hubs · 12 Motors"
            />
          }
          ratio={0.5}
          gap={24}
          padding={48}
          paddingBottom={148}
        />
        <StoryCaption
          text="Zero custom parts: 2 hubs, 12 LEGO motors, and full 6-DOF inverse kinematics."
          durationInFrames={BEAT_ONE_FRAMES}
        />
      </Sequence>

      {/* Beat 2: One Brain Over Bluetooth + Live Lights, Faces & Sound */}
      <Sequence from={BEAT_TWO_START} durationInFrames={BEAT_TWO_FRAMES}>
        <SplitFrame
          left={
            <FootageSlot
              shot={SHOTS.dashboardOverview}
              previewState={{
                solution: turnSample?.solution,
                groundedFeet: turnSample?.groundedFeet,
                hubIndicators: PLAYFUL_HUB_INDICATORS,
              }}
            />
          }
          right={
            <DigitalTwinView
              solution={turnSample?.solution}
              groundedFeet={turnSample?.groundedFeet}
              orbitAngleRad={INITIAL_CAMERA_ORBIT_RAD}
              cameraRadius={96}
              cameraHeight={44}
              zoom={1.15}
              showAxes
              showStability
              hubIndicators={PLAYFUL_HUB_INDICATORS}
              badge="Pybricks · Web Bluetooth · Live Twin"
            />
          }
          ratio={0.5}
          gap={24}
          padding={48}
          paddingBottom={148}
        />
        <StoryCaption
          text="One browser dashboard drives both Pybricks hubs over Bluetooth, synced live to the 3D twin."
          durationInFrames={BEAT_TWO_FRAMES}
        />
      </Sequence>

      {/* Beat 3: Closed-Loop Control (Commands <-> Telemetry) */}
      <Sequence from={BEAT_THREE_START} durationInFrames={BEAT_THREE_FRAMES}>
        <ControlLoopDiagram
          left={
            <FootageSlot
              shot={SHOTS.dashboardOverview}
              compact
              previewState={{
                solution: turnSample?.solution,
                groundedFeet: turnSample?.groundedFeet,
                hubIndicators: PLAYFUL_HUB_INDICATORS,
              }}
            />
          }
          right={
            <DigitalTwinView
              solution={turnSample?.solution}
              groundedFeet={turnSample?.groundedFeet}
              orbitAngleRad={INITIAL_CAMERA_ORBIT_RAD}
              cameraRadius={94}
              cameraHeight={44}
              zoom={1.15}
              showAxes
              hubIndicators={PLAYFUL_HUB_INDICATORS}
              badge="2 Pybricks Hubs · 12 Motors"
            />
          }
        />
        <StoryCaption
          text="Motor targets, lights, and sounds stream out while encoders and IMU tilt stream back."
          durationInFrames={BEAT_THREE_FRAMES}
        />
      </Sequence>

      {/* Beat 4: Guided Setup & Calibration */}
      <Sequence from={BEAT_FOUR_START} durationInFrames={BEAT_FOUR_FRAMES}>
        <SetupCalibrationBeat />
      </Sequence>

      <div style={{ position: "absolute", top: 68, left: 68 }}>
        <ChapterTag
          index="01"
          label="A True LEGO Quadruped"
          detail={isBeatThree ? "Closed-Loop Control" : undefined}
        />
      </div>
    </AbsoluteFill>
  );
}
