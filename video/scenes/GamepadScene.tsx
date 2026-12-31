import { AbsoluteFill, Sequence, useCurrentFrame } from "remotion";
import { DEFAULT_ROBOT_CONFIG } from "@/assembly";
import { GamepadVisualizer } from "@/components/controls/gamepad-visualizer";
import { toGamepadSnapshot } from "@/hubs";
import {
  GAMEPAD_MAPPED_INPUTS,
  evaluateGamepadPose,
  type GamepadButtonSnapshot,
  type GamepadSnapshot,
} from "@/lib/gamepad";
import { computeNominalWorldFeet } from "@/robot";
import { DigitalTwinView } from "../components/DigitalTwinView";
import { FootageSlot } from "../components/FootageSlot";
import {
  ChapterTag,
  FadeSlide,
  StoryCaption,
} from "../components/MotionPrimitives";
import { useTelemetryFrame } from "../components/useTelemetryFrame";
import { SCENE_DURATIONS, SHOTS, seconds } from "../shots";
import { THEME } from "../theme";

const BEAT_ONE_FRAMES = seconds(7);
const BEAT_TWO_FRAMES = SCENE_DURATIONS.gamepad - BEAT_ONE_FRAMES;

function createSyntheticGamepad(frame: number): GamepadSnapshot {
  const phase = (frame / SCENE_DURATIONS.gamepad) * Math.PI * 4;
  const lx = Math.sin(phase) * 0.85;
  const ly = Math.cos(phase * 0.75) * 0.75;
  const rx = Math.cos(phase * 0.9) * 0.8;
  const ry = Math.sin(phase * 1.1) * 0.65;

  const ltValue = Math.max(0, Math.sin(phase * 0.6)) * 0.7;
  const rtValue = Math.max(0, -Math.sin(phase * 0.6)) * 0.8;

  const buttons: GamepadButtonSnapshot[] = Array.from(
    { length: 17 },
    (_, i) => {
      if (i === 6) return { pressed: ltValue > 0.1, value: ltValue };
      if (i === 7) return { pressed: rtValue > 0.1, value: rtValue };
      return { pressed: false, value: 0 };
    }
  );

  return {
    index: 0,
    id: "Xbox Wireless Controller (STANDARD GAMEPAD)",
    mapping: "standard",
    axes: [lx, ly, rx, ry],
    buttons,
  };
}

const NOMINAL_FEET = computeNominalWorldFeet(DEFAULT_ROBOT_CONFIG);

export function GamepadScene() {
  const frame = useCurrentFrame();
  const telemetry = useTelemetryFrame(SHOTS.gamepadLive);
  const isWalkMode = telemetry
    ? telemetry.frame.controlMode === "gait"
    : frame >= BEAT_ONE_FRAMES;
  const gamepad =
    toGamepadSnapshot(telemetry?.frame.gamepad ?? null) ??
    createSyntheticGamepad(frame);
  const liveBodyPose = evaluateGamepadPose(
    gamepad,
    DEFAULT_ROBOT_CONFIG,
    NOMINAL_FEET
  );

  return (
    <AbsoluteFill style={{ backgroundColor: THEME.colors.background }}>
      <FootageSlot shot={SHOTS.gamepadLive} />

      <div style={{ position: "absolute", top: 68, left: 68 }}>
        <ChapterTag index="03" label="Gamepad Control" />
      </div>

      <div
        style={{
          position: "absolute",
          top: 68,
          right: 68,
          width: 440,
          height: 270,
          borderRadius: THEME.radius.lg,
          overflow: "hidden",
          border: `1px solid ${THEME.colors.borderStrong}`,
          boxShadow: "0 24px 60px rgba(0,0,0,0.6)",
        }}
      >
        <DigitalTwinView
          solution={telemetry?.solution}
          groundedFeet={telemetry?.frame.groundedFeet}
          hubIndicators={telemetry?.frame.hubs}
          bodyPose={liveBodyPose}
          orbitAngleRad={-Math.PI * 0.25}
          cameraRadius={96}
          cameraHeight={44}
          zoom={1.15}
          badge="3D Twin"
        />
      </div>

      <div style={{ position: "absolute", right: 68, bottom: 162, width: 440 }}>
        <FadeSlide delayFrames={10}>
          <div
            className="remotion-gamepad-wrap"
            style={{
              backgroundColor: THEME.colors.scrim,
              border: `1px solid ${THEME.colors.borderStrong}`,
              borderRadius: THEME.radius.lg,
              padding: "16px 20px 18px",
              fontFamily: THEME.fontFamily,
              display: "flex",
              flexDirection: "column",
              gap: 10,
              boxShadow: "0 24px 60px rgba(0,0,0,0.55)",
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
              }}
            >
              <span
                style={{
                  fontFamily: THEME.monoFamily,
                  fontSize: 13,
                  letterSpacing: "0.1em",
                  textTransform: "uppercase",
                  color: THEME.colors.mutedForeground,
                }}
              >
                Xbox Wireless Controller
              </span>
              <span
                style={{
                  fontFamily: THEME.monoFamily,
                  fontSize: 12,
                  fontWeight: 600,
                  letterSpacing: "0.1em",
                  color: THEME.colors.primary,
                  backgroundColor: THEME.colors.primarySoft,
                  border: `1px solid ${THEME.colors.primaryBorder}`,
                  padding: "4px 10px",
                  borderRadius: THEME.radius.pill,
                }}
              >
                {isWalkMode ? "MODE · WALK" : "MODE · POSE"}
              </span>
            </div>

            <GamepadVisualizer
              gamepad={gamepad}
              mappedInputs={
                isWalkMode
                  ? GAMEPAD_MAPPED_INPUTS.gait
                  : GAMEPAD_MAPPED_INPUTS.pose
              }
              active
            />
          </div>
        </FadeSlide>
      </div>

      <Sequence from={0} durationInFrames={BEAT_ONE_FRAMES}>
        <StoryCaption
          scrim
          topic="Live Teleop"
          text="Driving a 12-motor robot from on-screen sliders works for debugging, not for steering. Web Gamepad support maps both sticks straight to 6-DOF body lean or omnidirectional walking."
          durationInFrames={BEAT_ONE_FRAMES}
        />
      </Sequence>

      <Sequence from={BEAT_ONE_FRAMES} durationInFrames={BEAT_TWO_FRAMES}>
        <StoryCaption
          scrim
          topic="Modes & Failsafe"
          text="Bumpers cycle Pose, Sequence, and Gait modes, D-pad picks presets, and a built-in failsafe zeros all commands automatically if the controller disconnects."
          durationInFrames={BEAT_TWO_FRAMES}
        />
      </Sequence>
    </AbsoluteFill>
  );
}
