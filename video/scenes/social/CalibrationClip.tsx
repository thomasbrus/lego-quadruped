import {
  AbsoluteFill,
  Sequence,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { getCalibrationSoundCueTones } from "@/robot";
import { FootageSlot } from "../../components/FootageSlot";
import { HubSoundCue } from "../../components/HubSoundCue";
import {
  evaluateSetupHomingState,
  type SetupCalibrationTiming,
} from "../ArchitectureScene";
import { SHOTS, seconds } from "../../shots";
import { THEME } from "../../theme";
import {
  SOCIAL_DUAL_WINDOW_LAYOUT,
  SocialAngleLabel,
  SocialCaptionTerm,
  SocialClipCaption,
  SocialClipScrims,
  SocialClipSoundtrack,
  SocialClipTitle,
  SocialClipWindow,
} from "./SocialClipPrimitives";

export const CALIBRATION_CLIP_DURATION = seconds(14);

const CALIBRATION_CLIP_TIMING = {
  hipsMoveStart: seconds(0.5),
  hipsMoveEnd: seconds(2.0),
  homeSlidersStart: seconds(2.8),
  homeSlidersStallEnd: seconds(5.2),
  homeReturnStart: seconds(6.0),
  homeReturnEnd: seconds(8.0),
  imuStart: seconds(9.0),
  imuZeroEnd: seconds(11.2),
} as const satisfies SetupCalibrationTiming;

const DUAL_WINDOW_SEAM_Y =
  (SOCIAL_DUAL_WINDOW_LAYOUT.topY +
    SOCIAL_DUAL_WINDOW_LAYOUT.height +
    SOCIAL_DUAL_WINDOW_LAYOUT.bottomY) /
  2;

const HIPS_ZERO_TONES = getCalibrationSoundCueTones("calibration-hips-zero");
const HOME_START_TONES = getCalibrationSoundCueTones("calibration-start");
const HOME_DONE_TONES = getCalibrationSoundCueTones("calibration-done");

function CalibrationReadyOverlay() {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const enter = spring({
    frame,
    fps,
    config: { damping: 18, stiffness: 180 },
  });
  const opacity = interpolate(enter, [0, 1], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const scale = interpolate(enter, [0, 1], [0.92, 1]);
  const translateY = interpolate(enter, [0, 1], [14, 0]);

  return (
    <div
      style={{
        position: "absolute",
        top: DUAL_WINDOW_SEAM_Y,
        left: 0,
        right: 0,
        zIndex: 4,
        display: "flex",
        justifyContent: "center",
        pointerEvents: "none",
        transform: `translateY(calc(-50% + ${translateY}px)) scale(${scale})`,
        opacity,
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 24,
          padding: "24px 36px",
          borderRadius: THEME.radius.lg,
          backgroundColor: "rgba(10, 10, 10, 0.92)",
          border: "1px solid rgba(52, 211, 153, 0.55)",
          boxShadow:
            "0 18px 48px rgba(0, 0, 0, 0.65), 0 0 32px rgba(52, 211, 153, 0.16)",
        }}
      >
        <div
          style={{
            width: 60,
            height: 60,
            borderRadius: THEME.radius.pill,
            backgroundColor: "rgba(52, 211, 153, 0.16)",
            border: `2px solid ${THEME.colors.success}`,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            flexShrink: 0,
          }}
        >
          <svg
            width="30"
            height="30"
            viewBox="0 0 24 24"
            fill="none"
            stroke={THEME.colors.success}
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <polyline points="20 6 9 17 4 12" />
          </svg>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
          <div
            style={{
              fontFamily: THEME.monoFamily,
              fontSize: 20,
              fontWeight: 700,
              letterSpacing: "0.14em",
              textTransform: "uppercase",
              color: THEME.colors.success,
              lineHeight: 1.1,
            }}
          >
            Calibration complete
          </div>
          <div
            style={{
              fontFamily: THEME.fontFamily,
              fontSize: 48,
              fontWeight: 800,
              letterSpacing: "-0.035em",
              lineHeight: 1.05,
              color: THEME.colors.foreground,
            }}
          >
            Ready to go
          </div>
          <div
            style={{
              fontFamily: THEME.monoFamily,
              fontSize: 21,
              fontWeight: 600,
              letterSpacing: "0.04em",
              color: THEME.colors.mutedForeground,
              marginTop: 2,
            }}
          >
            Hips · Sliders · IMU
          </div>
        </div>
      </div>
    </div>
  );
}

export function CalibrationClip() {
  const frame = useCurrentFrame();
  const setupState = evaluateSetupHomingState(frame, CALIBRATION_CLIP_TIMING);

  return (
    <AbsoluteFill style={{ backgroundColor: THEME.colors.background }}>
      <SocialClipSoundtrack track="volt-vision-dangerous-instrumental" />

      <Sequence
        from={CALIBRATION_CLIP_TIMING.hipsMoveEnd}
        durationInFrames={30}
      >
        <HubSoundCue tones={HIPS_ZERO_TONES} volume={0.45} />
      </Sequence>
      <Sequence
        from={CALIBRATION_CLIP_TIMING.homeSlidersStart}
        durationInFrames={30}
      >
        <HubSoundCue tones={HOME_START_TONES} volume={0.45} />
      </Sequence>
      <Sequence
        from={CALIBRATION_CLIP_TIMING.homeReturnEnd}
        durationInFrames={25}
      >
        <HubSoundCue tones={HOME_DONE_TONES} volume={0.45} />
      </Sequence>
      <Sequence from={CALIBRATION_CLIP_TIMING.imuZeroEnd} durationInFrames={25}>
        <HubSoundCue tones={HOME_DONE_TONES} volume={0.45} />
      </Sequence>

      <SocialClipWindow
        style={{
          top: SOCIAL_DUAL_WINDOW_LAYOUT.topY,
          height: SOCIAL_DUAL_WINDOW_LAYOUT.height,
        }}
      >
        <FootageSlot
          shot={SHOTS.setupCalibrationApp}
          compact
          videoFit="contain"
          previewMinAspect={16 / 9}
          previewState={{
            solution: setupState.solution,
            inverted: setupState.inverted,
            hubIndicators: setupState.hubIndicators,
            hardwareHighlight: setupState.highlight,
          }}
        />
        <SocialAngleLabel>WEB APP</SocialAngleLabel>
      </SocialClipWindow>

      <SocialClipWindow
        style={{
          top: SOCIAL_DUAL_WINDOW_LAYOUT.bottomY,
          height: SOCIAL_DUAL_WINDOW_LAYOUT.height,
        }}
      >
        <FootageSlot
          shot={SHOTS.setupCalibration}
          compact
          videoFit="contain"
          previewMinAspect={16 / 9}
          previewState={{
            solution: setupState.solution,
            inverted: setupState.inverted,
            hubIndicators: setupState.hubIndicators,
          }}
        />
        <SocialAngleLabel>PHYSICAL ROBOT</SocialAngleLabel>
      </SocialClipWindow>

      <SocialClipScrims />
      <SocialClipTitle
        title="Guided Calibration"
        hook={"FROM UNKNOWN\nTO READY."}
        hookVisibleFrames={seconds(2.5)}
      />

      <Sequence from={0} durationInFrames={seconds(2.8)}>
        <SocialClipCaption durationInFrames={seconds(2.8)}>
          Aligning all four hips
        </SocialClipCaption>
      </Sequence>
      <Sequence from={seconds(2.8)} durationInFrames={seconds(3.2)}>
        <SocialClipCaption durationInFrames={seconds(3.2)}>
          Finding each leg&apos;s end stop
          <SocialCaptionTerm>homing</SocialCaptionTerm>
        </SocialClipCaption>
      </Sequence>
      <Sequence from={seconds(6.0)} durationInFrames={seconds(3.0)}>
        <SocialClipCaption durationInFrames={seconds(3.0)}>
          Moving to neutral stance
        </SocialClipCaption>
      </Sequence>
      <Sequence from={seconds(9.0)} durationInFrames={seconds(2.2)}>
        <SocialClipCaption durationInFrames={seconds(2.2)}>
          Zeroing the tilt sensor<SocialCaptionTerm>IMU</SocialCaptionTerm>
        </SocialClipCaption>
      </Sequence>

      <Sequence
        from={CALIBRATION_CLIP_TIMING.imuZeroEnd}
        durationInFrames={
          CALIBRATION_CLIP_DURATION - CALIBRATION_CLIP_TIMING.imuZeroEnd
        }
      >
        <CalibrationReadyOverlay />
      </Sequence>
    </AbsoluteFill>
  );
}
