import {
  AbsoluteFill,
  Easing,
  Sequence,
  interpolate,
  useCurrentFrame,
} from "remotion";
import { DEFAULT_ROBOT_CONFIG } from "@/assembly";
import type { HardwareHighlight } from "@/hubs";
import {
  CALIBRATION_ACTIVE_LIGHT_COLOR,
  CALIBRATION_SUCCESS_LIGHT_COLOR,
  LEG_IDS,
  MATRIX_EXPRESSIONS,
  clampSliders,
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
import { SCENE_DURATIONS, SHOTS, seconds } from "../shots";
import { THEME } from "../theme";

const BEAT_ONE_FRAMES = seconds(6.5);
const BEAT_TWO_FRAMES = seconds(6.5);
const BEAT_THREE_FRAMES = seconds(7);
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

// Beat 4 (180 frames = 6.0s): mirrors the app's /setup wizard on the robot's back:
// 1. Zero hips from off-center angles to 0°
// 2. Drive all 8 leg sliders outward at constant speed until stalled against outer stops
// 3. Reset encoders at the stops and move all 8 sliders smoothly back to neutral
const HIPS_MOVE_START = 10;
const HIPS_MOVE_END = 42;
const HOME_SLIDERS_START = 52;
const HOME_SLIDERS_STALL_END = 100;
const HOME_RETURN_START = 115;
const HOME_RETURN_END = 155;

const NOMINAL_FEET = computeNominalWorldFeet(DEFAULT_ROBOT_CONFIG);
const NEUTRAL_SOLUTION = solveRobotBodyPose(
  DEFAULT_ROBOT_CONFIG,
  createNeutralBodyPose(DEFAULT_ROBOT_CONFIG),
  NOMINAL_FEET
);

const INITIAL_SETUP_OFFSETS: Readonly<
  Record<
    LegId,
    { hipRollDeg: number; rearSliderOffset: number; frontSliderOffset: number }
  >
> = {
  FL: { hipRollDeg: -18, rearSliderOffset: 0.9, frontSliderOffset: -0.6 },
  FR: { hipRollDeg: 16, rearSliderOffset: -0.4, frontSliderOffset: 0.5 },
  RL: { hipRollDeg: 15, rearSliderOffset: 0.5, frontSliderOffset: -0.9 },
  RR: { hipRollDeg: -17, rearSliderOffset: 0.2, frontSliderOffset: -0.3 },
};

const INITIAL_SLIDERS: Readonly<
  Record<LegId, { rearSlider: number; frontSlider: number }>
> = (() => {
  const result = {} as Record<
    LegId,
    { rearSlider: number; frontSlider: number }
  >;
  for (const id of LEG_IDS) {
    const neutral = NEUTRAL_SOLUTION.legs[id].joints;
    const offset = INITIAL_SETUP_OFFSETS[id];
    const [rearSlider, frontSlider] = clampSliders(
      neutral.rearSlider + offset.rearSliderOffset,
      neutral.frontSlider + offset.frontSliderOffset,
      DEFAULT_ROBOT_CONFIG.leg
    );
    result[id] = { rearSlider, frontSlider };
  }
  return result;
})();

const COLLAPSE_REAR = DEFAULT_ROBOT_CONFIG.leg.rearSliderRange[0];
const COLLAPSE_FRONT = DEFAULT_ROBOT_CONFIG.leg.frontSliderRange[1];

const MAX_STALL_TRAVEL = Math.max(
  ...LEG_IDS.flatMap((id) => [
    INITIAL_SLIDERS[id].rearSlider - COLLAPSE_REAR,
    COLLAPSE_FRONT - INITIAL_SLIDERS[id].frontSlider,
  ])
);
const STALL_SPEED_PER_FRAME =
  MAX_STALL_TRAVEL / (HOME_SLIDERS_STALL_END - HOME_SLIDERS_START);

function evaluateSetupHomingState(localFrame: number): {
  solution: RobotPoseSolution;
  highlight: HardwareHighlight | null;
  hubIndicators: ReturnType<typeof createHubIndicators>;
  badge: string;
} {
  const hipProgress = interpolate(
    localFrame,
    [HIPS_MOVE_START, HIPS_MOVE_END],
    [0, 1],
    {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.inOut(Easing.cubic),
    }
  );
  const returnProgress = interpolate(
    localFrame,
    [HOME_RETURN_START, HOME_RETURN_END],
    [0, 1],
    {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.inOut(Easing.cubic),
    }
  );
  const stallElapsed = Math.max(0, localFrame - HOME_SLIDERS_START);

  const motorsByLeg = {} as Record<LegId, LegMotorAngles>;
  for (const id of LEG_IDS) {
    const startHip = INITIAL_SETUP_OFFSETS[id].hipRollDeg;
    const hipRollDeg = startHip * (1 - hipProgress);

    const startSliders = INITIAL_SLIDERS[id];
    const neutralSliders = NEUTRAL_SOLUTION.legs[id].joints;

    let rearSlider: number;
    let frontSlider: number;
    if (localFrame < HOME_SLIDERS_START) {
      rearSlider = startSliders.rearSlider;
      frontSlider = startSliders.frontSlider;
    } else if (localFrame < HOME_RETURN_START) {
      rearSlider = Math.max(
        COLLAPSE_REAR,
        startSliders.rearSlider - STALL_SPEED_PER_FRAME * stallElapsed
      );
      frontSlider = Math.min(
        COLLAPSE_FRONT,
        startSliders.frontSlider + STALL_SPEED_PER_FRAME * stallElapsed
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

  if (localFrame < HIPS_MOVE_END) {
    return {
      solution,
      highlight: { kind: "motors", group: "hips" },
      hubIndicators: ACTIVE_HUB_INDICATORS,
      badge: "Guided Setup · 1. Zero Hips",
    };
  }
  if (localFrame < HOME_SLIDERS_START) {
    return {
      solution,
      highlight: { kind: "motors", group: "hips" },
      hubIndicators: READY_HUB_INDICATORS,
      badge: "Guided Setup · Hips Centered",
    };
  }
  if (localFrame < HOME_RETURN_START) {
    return {
      solution,
      highlight: { kind: "motors", group: "sliders" },
      hubIndicators: ACTIVE_HUB_INDICATORS,
      badge: "Guided Setup · 2. Stall-Home Sliders",
    };
  }
  if (localFrame < HOME_RETURN_END) {
    return {
      solution,
      highlight: { kind: "motors", group: "sliders" },
      hubIndicators: ACTIVE_HUB_INDICATORS,
      badge: "Guided Setup · 3. Move to Neutral",
    };
  }
  return {
    solution,
    highlight: null,
    hubIndicators: READY_HUB_INDICATORS,
    badge: "Guided Setup · Homed & Ready",
  };
}

function SetupCalibrationBeat({ orbitAngleRad }: { orbitAngleRad: number }) {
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
        left={<FootageSlot shot={SHOTS.setupCalibration} />}
        right={
          <DigitalTwinView
            solution={setupState.solution}
            inverted
            orbitAngleRad={orbitAngleRad}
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
        topic="Setup & Calibration"
        text="Because LEGO has no limit switches, every session starts on its back in the dashboard's guided setup: zero the hips, stall-home all eight leg sliders against their stops, return to neutral, and zero the IMU."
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
  const orbitAngleRad = interpolate(
    frame,
    [0, SCENE_DURATIONS.architecture],
    [-Math.PI * 0.3, Math.PI * 0.5]
  );
  const breatheZ = Math.sin((frame / 30) * Math.PI * 0.6) * 0.55;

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
          left={<FootageSlot shot={SHOTS.hardwareOverview} />}
          right={
            <DigitalTwinView
              poseOffset={{ z: breatheZ }}
              orbitAngleRad={orbitAngleRad}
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
          topic="A True Quadruped"
          text="Most LEGO walkers are simple toys — this is a true quadruped, supporting the same 6-DOF poses, sequences, and omnidirectional gaits as Boston Dynamics Spot. Zero custom parts: just 2 hubs, 12 motors, and a lot of work just to lift its own weight and walk."
          durationInFrames={BEAT_ONE_FRAMES}
        />
      </Sequence>

      {/* Beat 2: One Brain Over Bluetooth + Live Lights, Faces & Sound */}
      <Sequence from={BEAT_TWO_START} durationInFrames={BEAT_TWO_FRAMES}>
        <SplitFrame
          left={<FootageSlot shot={SHOTS.dashboardOverview} />}
          right={
            <DigitalTwinView
              poseOffset={{
                z: breatheZ,
                yaw: Math.sin((frame / 30) * Math.PI * 0.5) * 4,
              }}
              orbitAngleRad={orbitAngleRad}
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
          topic="One Brain Over Bluetooth"
          text="Instead of splitting code across two hubs, one browser dashboard drives both Pybricks hubs live over Bluetooth — running real inverse kinematics and stability math while syncing every joint, hub light, 5×5 LED face, and sound cue to the 3D twin."
          durationInFrames={BEAT_TWO_FRAMES}
        />
      </Sequence>

      {/* Beat 3: Closed-Loop Control (Commands <-> Telemetry) */}
      <Sequence from={BEAT_THREE_START} durationInFrames={BEAT_THREE_FRAMES}>
        <ControlLoopDiagram
          left={<FootageSlot shot={SHOTS.dashboardOverview} />}
          right={
            <DigitalTwinView
              poseOffset={{
                z: breatheZ * 0.85,
                pitch: Math.sin((frame / 30) * Math.PI * 0.7) * 2.5,
                roll: Math.cos((frame / 30) * Math.PI * 0.55) * 2.5,
              }}
              orbitAngleRad={orbitAngleRad}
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
          topic="Closed-Loop Control"
          text="Commands stream from the dashboard to both hubs via pybricks-direct — motor targets, lights, LED matrices, and sounds — while live telemetry broadcasts angles, load, battery, and IMU tilt right back."
          durationInFrames={BEAT_THREE_FRAMES}
        />
      </Sequence>

      {/* Beat 4: Guided Setup & Calibration */}
      <Sequence from={BEAT_FOUR_START} durationInFrames={BEAT_FOUR_FRAMES}>
        <SetupCalibrationBeat orbitAngleRad={orbitAngleRad} />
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
