import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { DEFAULT_ROBOT_CONFIG, getHubDisplayYawDeg } from "@/assembly";
import { DualHubController, SequenceController } from "@/hubs";
import {
  LEG_IDS,
  MATRIX_EXPRESSIONS,
  SEQUENCES,
  SOUND_CUE_SPECS,
  analyzeRobotStability,
  computeNominalWorldFeet,
  computeStandingHeightRange,
  createNeutralBodyPose,
  getGaitSoundCueTones,
  getMatrixExpressionPixels,
  getSequenceDefinition,
  getSoundCueTones,
  resolveSequenceSteps,
  solveRobotBodyPose,
  type LegId,
  type LegMotorAngles,
  type MatrixExpression,
  type SoundCue,
} from "@/robot";

import { renderApp } from "./render";

function createNeutralMotors(): Record<LegId, LegMotorAngles> {
  const nominalFeet = computeNominalWorldFeet(DEFAULT_ROBOT_CONFIG);
  const neutral = createNeutralBodyPose(DEFAULT_ROBOT_CONFIG);
  const solution = solveRobotBodyPose(
    DEFAULT_ROBOT_CONFIG,
    neutral,
    nominalFeet
  );
  const motors = {} as Record<LegId, LegMotorAngles>;
  for (const id of LEG_IDS) {
    motors[id] = solution.legs[id].motors;
  }
  return motors;
}

describe("sequences kinematics", () => {
  it("resolves every built-in sequence to feasible IK steps", () => {
    for (const sequence of SEQUENCES) {
      const steps = resolveSequenceSteps(DEFAULT_ROBOT_CONFIG, sequence);
      expect(steps, `sequence ${sequence.id} should resolve`).not.toBeNull();
      expect(steps!.length).toBeGreaterThan(0);

      for (const step of steps!) {
        expect(step.solution.feasible).toBe(true);
      }

      if (!sequence.loop) {
        const lastStep = steps![steps!.length - 1]!;
        expect(
          LEG_IDS.every((id) => lastStep.groundedFeet[id]),
          `non-looping sequence ${sequence.id} must end with all feet grounded`
        ).toBe(true);
      }
    }
  });

  it("shifts weight stably before lifting a paw and swings FL hip widely in wave", () => {
    const def = getSequenceDefinition("wave")!;
    const steps = resolveSequenceSteps(DEFAULT_ROBOT_CONFIG, def)!;
    expect(steps).not.toBeNull();

    let firstLiftedIndex = -1;
    let lastLiftedIndex = -1;
    let minHipRollDeg = Infinity;
    let maxHipRollDeg = -Infinity;
    let maxClearanceZ = 0;
    for (let i = 0; i < steps.length; i++) {
      const step = steps[i]!;
      const liftedLegs = LEG_IDS.filter((leg) => !step.groundedFeet[leg]);
      if (liftedLegs.length > 0) {
        if (firstLiftedIndex === -1) firstLiftedIndex = i;
        lastLiftedIndex = i;
        expect(liftedLegs).toEqual(["FL"]);
        expect(i).toBeGreaterThan(0);

        const hipRollDeg = step.solution.legs.FL.joints.hipRollDeg;
        minHipRollDeg = Math.min(minHipRollDeg, hipRollDeg);
        maxHipRollDeg = Math.max(maxHipRollDeg, hipRollDeg);
        maxClearanceZ = Math.max(
          maxClearanceZ,
          step.worldFeet.FL.z - DEFAULT_ROBOT_CONFIG.leg.tireRadius
        );

        const stability = analyzeRobotStability(
          DEFAULT_ROBOT_CONFIG,
          step.solution,
          { groundedFeet: step.groundedFeet }
        );
        expect(stability.marginStuds).toBeGreaterThan(2.0);
      }
    }
    expect(firstLiftedIndex).toBeGreaterThan(0);

    // Pre-lift grounded step and post-wave place-down step both hold a solid
    // 3-foot stability margin and keep the body stationary while FL is lifted.
    const preLiftStep = steps[firstLiftedIndex - 1]!;
    expect(LEG_IDS.every((id) => preLiftStep.groundedFeet[id])).toBe(true);
    expect(
      analyzeRobotStability(DEFAULT_ROBOT_CONFIG, preLiftStep.solution, {
        groundedFeet: { FL: false, FR: true, RL: true, RR: true },
      }).marginStuds
    ).toBeGreaterThan(2.0);

    const placeDownStep = steps[lastLiftedIndex + 1]!;
    expect(LEG_IDS.every((id) => placeDownStep.groundedFeet[id])).toBe(true);
    expect(
      analyzeRobotStability(DEFAULT_ROBOT_CONFIG, placeDownStep.solution, {
        groundedFeet: { FL: false, FR: true, RL: true, RR: true },
      }).marginStuds
    ).toBeGreaterThan(2.0);

    expect(minHipRollDeg).toBeLessThan(-20);
    expect(maxHipRollDeg).toBeGreaterThan(20);
    expect(maxHipRollDeg - minHipRollDeg).toBeGreaterThan(50);
    expect(maxClearanceZ).toBeGreaterThan(2.5);
  });

  it("shifts back to lift FL, shifts forward while pulling FL back, then reaches forward and waves in handshake", () => {
    const def = getSequenceDefinition("handshake")!;
    const steps = resolveSequenceSteps(DEFAULT_ROBOT_CONFIG, def)!;
    expect(steps).not.toBeNull();

    const liftedSteps = steps.filter((step) => !step.groundedFeet.FL);
    for (const step of liftedSteps) {
      expect(LEG_IDS.filter((leg) => !step.groundedFeet[leg])).toEqual(["FL"]);
      const stability = analyzeRobotStability(
        DEFAULT_ROBOT_CONFIG,
        step.solution,
        { groundedFeet: step.groundedFeet }
      );
      expect(stability.marginStuds).toBeGreaterThan(1.2);
    }

    const flRelativeX = (step: (typeof steps)[number]) =>
      step.worldFeet.FL.x - step.bodyPose.position.x;
    const [lift, shiftForward, reachUp, ...waveSteps] = liftedSteps;

    expect(steps[0]!.bodyPose.position.x).toBeLessThan(0);
    expect(lift!.bodyPose.position.x).toBeLessThan(0);

    expect(shiftForward!.bodyPose.position.x).toBeGreaterThanOrEqual(0);
    expect(
      shiftForward!.bodyPose.position.x - lift!.bodyPose.position.x
    ).toBeGreaterThan(2.0);
    expect(shiftForward!.worldFeet.FL.x).toBeLessThan(lift!.worldFeet.FL.x);
    expect(flRelativeX(shiftForward!)).toBeLessThan(flRelativeX(lift!) - 1.0);

    expect(reachUp!.worldFeet.FL.x).toBeGreaterThan(
      shiftForward!.worldFeet.FL.x + 2.0
    );
    expect(reachUp!.worldFeet.FL.z).toBeGreaterThan(
      shiftForward!.worldFeet.FL.z
    );

    const hipRolls = waveSteps.map(
      (step) => step.solution.legs.FL.joints.hipRollDeg
    );
    expect(Math.max(...hipRolls)).toBeGreaterThan(15);
    expect(Math.min(...hipRolls)).toBeLessThan(-15);
  });

  it("keeps the rear down while tilting the front up during push-ups", () => {
    const def = getSequenceDefinition("push-ups")!;
    const steps = resolveSequenceSteps(DEFAULT_ROBOT_CONFIG, def)!;
    const heightRange = computeStandingHeightRange(DEFAULT_ROBOT_CONFIG);

    const liftSteps = steps.filter((step) => step.effects?.sound === "lift");
    expect(liftSteps.length).toBeGreaterThan(0);

    for (const step of liftSteps) {
      expect(step.bodyPose.orientation.pitch).toBeLessThan(-4);
      const frontHipZ = step.solution.legs.FL.pointsWorld.hipOrigin.z;
      const rearHipZ = step.solution.legs.RL.pointsWorld.hipOrigin.z;
      expect(rearHipZ).toBeLessThanOrEqual(heightRange.min + 0.1);
      expect(frontHipZ - rearHipZ).toBeGreaterThan(2.0);
    }
  });

  it("uses 2 left-to-right steps for look-around", () => {
    const def = getSequenceDefinition("look-around")!;
    const steps = resolveSequenceSteps(DEFAULT_ROBOT_CONFIG, def)!;
    expect(steps).toHaveLength(2);
    expect(steps[0]!.bodyPose.orientation.yaw).toBeGreaterThan(0);
    expect(steps[1]!.bodyPose.orientation.yaw).toBeLessThan(0);
  });

  it("exercises all six body-pose axes in orbit and finishes at neutral", () => {
    const def = getSequenceDefinition("orbit")!;
    const steps = resolveSequenceSteps(DEFAULT_ROBOT_CONFIG, def)!;
    const neutral = createNeutralBodyPose(DEFAULT_ROBOT_CONFIG);

    expect(steps.length).toBeGreaterThan(8);
    expect(
      steps.every((step) => LEG_IDS.every((id) => step.groundedFeet[id]))
    ).toBe(true);

    const xs = steps.map((step) => step.bodyPose.position.x);
    const ys = steps.map((step) => step.bodyPose.position.y);
    const zs = steps.map((step) => step.bodyPose.position.z);
    const rolls = steps.map((step) => step.bodyPose.orientation.roll);
    const pitches = steps.map((step) => step.bodyPose.orientation.pitch);
    const yaws = steps.map((step) => step.bodyPose.orientation.yaw);

    expect(Math.max(...xs) - Math.min(...xs)).toBeGreaterThan(0.9);
    expect(Math.max(...ys) - Math.min(...ys)).toBeGreaterThan(1.5);
    expect(Math.max(...zs) - Math.min(...zs)).toBeGreaterThan(0.4);
    expect(Math.max(...rolls) - Math.min(...rolls)).toBeGreaterThan(3.5);
    expect(Math.max(...pitches) - Math.min(...pitches)).toBeGreaterThan(2.0);
    expect(Math.max(...yaws) - Math.min(...yaws)).toBeGreaterThan(5.0);

    const last = steps[steps.length - 1]!;
    expect(last.bodyPose).toEqual(neutral);
  });
});

describe("SequenceController", () => {
  it("starts, runs, and aborts a sequence on simulated hubs", async () => {
    const motors = createNeutralMotors();
    const hubController = new DualHubController(motors);
    const sequenceController = new SequenceController(hubController);
    sequenceController.attach();

    await hubController.connectSimulation(motors);

    expect(sequenceController.start("nod-yes")).toBe(true);
    expect(sequenceController.getSnapshot().active).toBe(true);
    expect(sequenceController.getSnapshot().sequenceId).toBe("nod-yes");

    sequenceController.setSpeedScale(0.5);
    expect(sequenceController.getSnapshot().speedScale).toBe(0.5);

    sequenceController.setEffectsEnabled(false);
    expect(sequenceController.getSnapshot().effectsEnabled).toBe(false);

    sequenceController.abort();
    expect(sequenceController.getSnapshot().active).toBe(false);
    expect(sequenceController.getSnapshot().sequenceId).toBeNull();

    sequenceController.detach();
    await hubController.disconnectAll();
  });
});

describe("Sequence tab UI", () => {
  it("orders control mode tabs Pose -> Balance -> Sequence -> Gait and runs a sequence", async () => {
    const user = userEvent.setup();
    renderApp("/");

    const drawer = await screen.findByRole("complementary", {
      name: "Controls",
    });
    expect(await within(drawer).findByText("Ready")).toBeInTheDocument();

    const controlModeTabs = within(drawer).getByRole("tablist", {
      name: "Control mode",
    });
    const tabs = within(controlModeTabs).getAllByRole("tab");
    expect(tabs.map((tab) => tab.textContent)).toEqual([
      "Pose",
      "Balance",
      "Sequence",
      "Gait",
    ]);

    await user.click(tabs[2]!);
    expect(tabs[2]).toHaveAttribute("aria-selected", "true");

    // Input source switcher remains available on Sequence mode
    expect(
      within(drawer).getByRole("group", { name: "Input source" })
    ).toBeInTheDocument();

    // Sequence groups and actions are shown
    expect(within(drawer).getByText("Greetings")).toBeInTheDocument();
    expect(within(drawer).getByText("Moves")).toBeInTheDocument();
    expect(within(drawer).getByText("Idle")).toBeInTheDocument();

    const waveBtn = within(drawer).getByRole("button", { name: "Wave" });
    await user.click(waveBtn);

    await waitFor(() => {
      expect(within(drawer).getByText("Running")).toBeInTheDocument();
    });

    const stopBtn = within(drawer).getByRole("button", { name: "Stop" });
    await user.click(stopBtn);
  });
});

describe("hub effects (matrix expressions & sound cues)", () => {
  it("provides valid 25-pixel 5x5 matrices and playable tones for every expression and sound cue", () => {
    for (const expression of Object.keys(
      MATRIX_EXPRESSIONS
    ) as MatrixExpression[]) {
      const pixels = getMatrixExpressionPixels(expression);
      expect(pixels).toHaveLength(25);
      for (const value of pixels) {
        expect(value).toBeGreaterThanOrEqual(0);
        expect(value).toBeLessThanOrEqual(100);
      }
      expect(pixels.some((v) => v > 0)).toBe(true);
    }

    for (const cue of Object.keys(SOUND_CUE_SPECS) as SoundCue[]) {
      const tones = getSoundCueTones(cue);
      expect(tones.length).toBeGreaterThan(0);
      expect(tones.some((t) => t.frequency > 0 && t.durationMs > 0)).toBe(true);
    }
  });

  it("forwards lights, 5x5 display matrix, and sound to DualHubController and clears them on abort", async () => {
    const initialMotors = createNeutralMotors();
    const controller = new DualHubController(initialMotors);
    await controller.connectSimulation(initialMotors);
    const seq = new SequenceController(controller);
    seq.attach();

    try {
      const playSpy = vi.spyOn(controller, "playHubSound");
      const started = seq.start("wiggle");
      expect(started).toBe(true);

      // Wiggle step 0 has light: LIGHT_MAGENTA, matrix: "playful", sound: "wiggle-left"
      const snap = controller.getSnapshot();
      expect(snap.hubs.front.light.on).toBe(true);
      expect(snap.hubs.rear.light.on).toBe(true);
      expect(snap.hubs.front.display.pixels).toEqual(
        getMatrixExpressionPixels("playful", getHubDisplayYawDeg("front"))
      );
      expect(snap.hubs.rear.display.pixels).toEqual(
        getMatrixExpressionPixels("playful", getHubDisplayYawDeg("rear"))
      );
      expect(playSpy).toHaveBeenCalledWith(
        "front",
        getSoundCueTones("wiggle-left")
      );

      seq.abort();
      const afterAbort = controller.getSnapshot();
      expect(afterAbort.hubs.front.light.on).toBe(false);
      expect(afterAbort.hubs.rear.light.on).toBe(false);
      expect(afterAbort.hubs.front.display.pixels.every((p) => p === 0)).toBe(
        true
      );
      expect(afterAbort.hubs.rear.display.pixels.every((p) => p === 0)).toBe(
        true
      );

      seq.setEffectsEnabled(false);
      expect(playSpy).toHaveBeenLastCalledWith(
        "front",
        getGaitSoundCueTones("effects-off")
      );

      seq.setEffectsEnabled(true);
      expect(playSpy).toHaveBeenLastCalledWith(
        "front",
        getGaitSoundCueTones("effects-on")
      );
    } finally {
      seq.detach();
      controller.dispose();
    }
  });
});
