import { describe, expect, it } from "vitest";

import { DEFAULT_ROBOT_CONFIG } from "@/assembly";
import {
  CONTROL_MODES,
  GAMEPAD_BUTTON,
  GAMEPAD_MAPPED_INPUTS,
  applyDeadzoneAndCurve,
  detectGamepadLayout,
  evaluateGamepadGait,
  evaluateGamepadPose,
  formatGamepadName,
  type GamepadSnapshot,
} from "@/lib/gamepad";
import {
  BODY_POSE_PRESETS,
  computeNominalWorldFeet,
  createNeutralBodyPose,
  resolveBodyPosePreset,
  solveRobotBodyPose,
} from "@/robot";

function makeGamepad(
  overrides: {
    axes?: number[];
    buttons?: Partial<Record<number, { pressed?: boolean; value?: number }>>;
    id?: string;
  } = {}
): GamepadSnapshot {
  const buttons = Array.from({ length: 17 }, (_, i) => {
    const spec = overrides.buttons?.[i];
    return {
      pressed: spec?.pressed ?? false,
      value: spec?.value ?? (spec?.pressed ? 1 : 0),
    };
  });
  return {
    index: 0,
    id:
      overrides.id ??
      "Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e)",
    mapping: "standard",
    axes: overrides.axes ?? [0, 0, 0, 0],
    buttons,
  };
}

describe("gamepad labels", () => {
  it("detects Xbox, PlayStation, and Nintendo controller layouts", () => {
    expect(detectGamepadLayout("Xbox Wireless Controller (Vendor: 045e)")).toBe(
      "xbox"
    );
    expect(
      detectGamepadLayout("DualSense Wireless Controller (Vendor: 054c)")
    ).toBe("playstation");
    expect(detectGamepadLayout("Nintendo Switch Pro Controller")).toBe(
      "nintendo"
    );
    expect(detectGamepadLayout("Generic USB Gamepad")).toBe("xbox");
  });

  it("cleans vendor and standard mapping suffixes from controller names", () => {
    expect(
      formatGamepadName(
        "DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)"
      )
    ).toBe("DualSense Wireless Controller");
  });
});

describe("applyDeadzoneAndCurve", () => {
  it("zeros values inside the deadzone and shapes values outside it", () => {
    expect(applyDeadzoneAndCurve(0.1, 0.15, 2)).toBe(0);
    expect(applyDeadzoneAndCurve(-0.14, 0.15, 2)).toBe(0);
    expect(applyDeadzoneAndCurve(1, 0.15, 2)).toBeCloseTo(1, 5);
    expect(applyDeadzoneAndCurve(-1, 0.15, 2)).toBeCloseTo(-1, 5);

    const halfDeflection = applyDeadzoneAndCurve(0.575, 0.15, 2);
    expect(halfDeflection).toBeCloseTo(0.25, 3);
  });
});

describe("evaluateGamepadGait", () => {
  it("returns inactive when sticks are centered inside the deadzone", () => {
    const result = evaluateGamepadGait(
      makeGamepad({ axes: [0.05, -0.05, 0.08, 0] })
    );
    expect(result.active).toBe(false);
    expect(result.magnitude).toBe(0);
    expect(result.command).toEqual({ vx: 0, vy: 0, yawRate: 0 });
  });

  it("maps left stick to omnidirectional walk and right stick X to yaw turn", () => {
    const forward = evaluateGamepadGait(makeGamepad({ axes: [0, -1, 0, 0] }));
    expect(forward.active).toBe(true);
    expect(forward.command.vx).toBeCloseTo(1, 5);
    expect(forward.command.vy).toBeCloseTo(0, 5);
    expect(forward.command.yawRate).toBe(0);

    const strafeLeft = evaluateGamepadGait(
      makeGamepad({ axes: [-1, 0, 0, 0] })
    );
    expect(strafeLeft.command.vy).toBeCloseTo(1, 5);

    const turnRight = evaluateGamepadGait(makeGamepad({ axes: [0, 0, 1, 0] }));
    expect(turnRight.command.yawRate).toBeCloseTo(-1, 5);
    expect(turnRight.magnitude).toBeCloseTo(1, 5);
  });
});

describe("evaluateGamepadPose", () => {
  const config = DEFAULT_ROBOT_CONFIG;
  const nominalFeet = computeNominalWorldFeet(config);

  it("holds the baseline pose when sticks and triggers are centered, ignoring D-Pad buttons", () => {
    const neutral = createNeutralBodyPose(config);
    const withDpad = evaluateGamepadPose(
      makeGamepad({
        buttons: {
          [GAMEPAD_BUTTON.DPAD_UP]: { pressed: true },
          [GAMEPAD_BUTTON.DPAD_LEFT]: { pressed: true },
        },
      }),
      config,
      nominalFeet,
      neutral
    );
    expect(withDpad).toEqual(neutral);
  });

  it("applies stick and trigger offsets around a preset baseline pose", () => {
    const forwardPreset = BODY_POSE_PRESETS.find((p) => p.id === "forward")!;
    const presetBase = resolveBodyPosePreset(config, forwardPreset);
    const centered = evaluateGamepadPose(
      makeGamepad(),
      config,
      nominalFeet,
      presetBase
    );
    expect(centered).toEqual(presetBase);

    const pitched = evaluateGamepadPose(
      makeGamepad({ axes: [0, 0, 0, 0.5] }),
      config,
      nominalFeet,
      presetBase
    );
    expect(pitched.position.x).toBeCloseTo(presetBase.position.x, 5);
    expect(pitched.orientation.pitch).toBeGreaterThan(
      presetBase.orientation.pitch
    );
    expect(solveRobotBodyPose(config, pitched, nominalFeet).feasible).toBe(
      true
    );
  });

  it("maps mode switching to LB/RB across all modes and Y/Triangle to sequence toggle and pose apply", () => {
    for (const mode of CONTROL_MODES) {
      const inputs = GAMEPAD_MAPPED_INPUTS[mode];
      expect(inputs).toContainEqual({
        kind: "button",
        index: GAMEPAD_BUTTON.MODE_PREV,
      });
      expect(inputs).toContainEqual({
        kind: "button",
        index: GAMEPAD_BUTTON.MODE_NEXT,
      });
    }

    expect(GAMEPAD_MAPPED_INPUTS.sequence).toContainEqual({
      kind: "button",
      index: GAMEPAD_BUTTON.SEQUENCE_TOGGLE,
    });
    expect(GAMEPAD_MAPPED_INPUTS.sequence).not.toContainEqual({
      kind: "button",
      index: GAMEPAD_BUTTON.ROLL_LEFT,
    });
    expect(GAMEPAD_MAPPED_INPUTS.sequence).not.toContainEqual({
      kind: "button",
      index: GAMEPAD_BUTTON.ROLL_RIGHT,
    });
    expect(GAMEPAD_MAPPED_INPUTS.pose).toContainEqual({
      kind: "button",
      index: GAMEPAD_BUTTON.POSE_APPLY,
    });
    expect(GAMEPAD_MAPPED_INPUTS.gait).not.toContainEqual({
      kind: "button",
      index: GAMEPAD_BUTTON.POSE_APPLY,
    });

    // LB/RB do not alter pose output
    const neutral = createNeutralBodyPose(config);
    const withBumpers = evaluateGamepadPose(
      makeGamepad({
        buttons: {
          [GAMEPAD_BUTTON.MODE_PREV]: { pressed: true },
          [GAMEPAD_BUTTON.MODE_NEXT]: { pressed: true },
        },
      }),
      config,
      nominalFeet,
      neutral
    );
    expect(withBumpers).toEqual(neutral);
  });

  it("maps sticks and triggers to 6-DOF pose and clamps extreme combinations to IK-feasible poses", () => {
    const extreme = evaluateGamepadPose(
      makeGamepad({
        axes: [1, -1, 1, 1],
        buttons: { [GAMEPAD_BUTTON.ROLL_RIGHT]: { pressed: true, value: 1 } },
      }),
      config,
      nominalFeet
    );
    const solution = solveRobotBodyPose(config, extreme, nominalFeet);
    expect(solution.feasible).toBe(true);
    expect(extreme.position.x).toBeGreaterThan(0);
    expect(extreme.orientation.roll).toBeGreaterThan(0);
  });
});
