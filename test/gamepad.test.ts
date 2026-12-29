import { describe, expect, it } from "vitest";

import { DEFAULT_ROBOT_CONFIG } from "@/assembly";
import {
  GAMEPAD_BUTTON,
  applyDeadzoneAndCurve,
  detectGamepadLayout,
  evaluateGamepadGait,
  evaluateGamepadPose,
  formatGamepadName,
  type GamepadSnapshot,
} from "@/lib/gamepad";
import {
  computeNominalWorldFeet,
  computeStandingHeightRange,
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
  const heightRange = computeStandingHeightRange(config);

  it("keeps standing height sticky via D-Pad Up/Down while sticks spring back to neutral", () => {
    const startZ = config.body.nominalHeight;
    const raised = evaluateGamepadPose(
      makeGamepad({ buttons: { [GAMEPAD_BUTTON.DPAD_UP]: { pressed: true } } }),
      config,
      nominalFeet,
      startZ,
      0.5
    );
    expect(raised.nextStickyZ).toBeGreaterThan(startZ);
    expect(raised.pose.position.z).toBeCloseTo(raised.nextStickyZ, 5);
    expect(raised.pose.position.x).toBe(0);
    expect(raised.pose.position.y).toBe(0);

    // Releasing D-Pad holds the new standing height
    const held = evaluateGamepadPose(
      makeGamepad(),
      config,
      nominalFeet,
      raised.nextStickyZ,
      0.5
    );
    expect(held.nextStickyZ).toBeCloseTo(raised.nextStickyZ, 5);
    expect(held.pose.position.z).toBeCloseTo(raised.nextStickyZ, 5);

    // Clamps to standing height bounds
    const clampedHigh = evaluateGamepadPose(
      makeGamepad({ buttons: { [GAMEPAD_BUTTON.DPAD_UP]: { pressed: true } } }),
      config,
      nominalFeet,
      heightRange.max,
      1
    );
    expect(clampedHigh.nextStickyZ).toBeCloseTo(heightRange.max, 5);
  });

  it("keeps lateral shift sticky via D-Pad Left/Right and clamps to IK-feasible bounds", () => {
    const startZ = config.body.nominalHeight;
    const shiftedLeft = evaluateGamepadPose(
      makeGamepad({
        buttons: { [GAMEPAD_BUTTON.DPAD_LEFT]: { pressed: true } },
      }),
      config,
      nominalFeet,
      startZ,
      0.5,
      0
    );
    expect(shiftedLeft.nextStickyY).toBeGreaterThan(0);
    expect(shiftedLeft.pose.position.y).toBeCloseTo(shiftedLeft.nextStickyY, 5);

    const held = evaluateGamepadPose(
      makeGamepad(),
      config,
      nominalFeet,
      startZ,
      0.5,
      shiftedLeft.nextStickyY
    );
    expect(held.nextStickyY).toBeCloseTo(shiftedLeft.nextStickyY, 5);
    expect(held.pose.position.y).toBeCloseTo(shiftedLeft.nextStickyY, 5);

    const shiftedRight = evaluateGamepadPose(
      makeGamepad({
        buttons: { [GAMEPAD_BUTTON.DPAD_RIGHT]: { pressed: true } },
      }),
      config,
      nominalFeet,
      startZ,
      1,
      0
    );
    expect(shiftedRight.nextStickyY).toBeLessThan(0);
    expect(
      solveRobotBodyPose(config, shiftedRight.pose, nominalFeet).feasible
    ).toBe(true);
  });

  it("holds min/max reachable height with LB/RB and springs back on release", () => {
    const startZ = config.body.nominalHeight;

    const lowered = evaluateGamepadPose(
      makeGamepad({
        buttons: { [GAMEPAD_BUTTON.POSE_DOWN]: { pressed: true } },
      }),
      config,
      nominalFeet,
      startZ,
      0.016
    );
    expect(lowered.pose.position.z).toBeCloseTo(heightRange.min, 5);
    expect(lowered.nextStickyZ).toBeCloseTo(startZ, 5);
    expect(solveRobotBodyPose(config, lowered.pose, nominalFeet).feasible).toBe(
      true
    );

    const raised = evaluateGamepadPose(
      makeGamepad({
        buttons: { [GAMEPAD_BUTTON.POSE_UP]: { pressed: true } },
      }),
      config,
      nominalFeet,
      startZ,
      0.016
    );
    expect(raised.pose.position.z).toBeCloseTo(heightRange.max, 5);
    expect(raised.nextStickyZ).toBeCloseTo(startZ, 5);
    expect(solveRobotBodyPose(config, raised.pose, nominalFeet).feasible).toBe(
      true
    );

    // Releasing LB/RB springs back to sticky baseline height
    const released = evaluateGamepadPose(
      makeGamepad(),
      config,
      nominalFeet,
      raised.nextStickyZ,
      0.016
    );
    expect(released.pose.position.z).toBeCloseTo(startZ, 5);
  });

  it("maps sticks and triggers to 6-DOF pose and clamps extreme combinations to IK-feasible poses", () => {
    const extreme = evaluateGamepadPose(
      makeGamepad({
        axes: [1, -1, 1, 1],
        buttons: { [GAMEPAD_BUTTON.ROLL_RIGHT]: { pressed: true, value: 1 } },
      }),
      config,
      nominalFeet,
      config.body.nominalHeight,
      0.016
    );
    const solution = solveRobotBodyPose(config, extreme.pose, nominalFeet);
    expect(solution.feasible).toBe(true);
    expect(extreme.pose.position.x).toBeGreaterThan(0);
    expect(extreme.pose.orientation.roll).toBeGreaterThan(0);
  });
});
