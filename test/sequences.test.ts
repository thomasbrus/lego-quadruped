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

  it("shifts weight stably before lifting a paw and swings FR hip widely in wave", () => {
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
        expect(liftedLegs).toHaveLength(1);
        expect(i).toBeGreaterThan(0);

        const hipRollDeg = step.solution.legs.FR.joints.hipRollDeg;
        minHipRollDeg = Math.min(minHipRollDeg, hipRollDeg);
        maxHipRollDeg = Math.max(maxHipRollDeg, hipRollDeg);
        maxClearanceZ = Math.max(
          maxClearanceZ,
          step.worldFeet.FR.z - DEFAULT_ROBOT_CONFIG.leg.tireRadius
        );

        const stability = analyzeRobotStability(
          DEFAULT_ROBOT_CONFIG,
          step.solution,
          { groundedFeet: step.groundedFeet }
        );
        expect(stability.marginStuds).toBeGreaterThan(2.5);
      }
    }
    expect(firstLiftedIndex).toBeGreaterThan(0);

    // Pre-lift grounded step and post-wave place-down step both hold a deep
    // 3-foot stability margin so the robot never tips during lift or touchdown.
    const preLiftStep = steps[firstLiftedIndex - 1]!;
    expect(LEG_IDS.every((id) => preLiftStep.groundedFeet[id])).toBe(true);
    expect(
      analyzeRobotStability(DEFAULT_ROBOT_CONFIG, preLiftStep.solution, {
        groundedFeet: { FL: true, FR: false, RL: true, RR: true },
      }).marginStuds
    ).toBeGreaterThan(2.5);

    const placeDownStep = steps[lastLiftedIndex + 1]!;
    expect(LEG_IDS.every((id) => placeDownStep.groundedFeet[id])).toBe(true);
    expect(
      analyzeRobotStability(DEFAULT_ROBOT_CONFIG, placeDownStep.solution, {
        groundedFeet: { FL: true, FR: false, RL: true, RR: true },
      }).marginStuds
    ).toBeGreaterThan(2.5);

    expect(minHipRollDeg).toBeLessThan(-20);
    expect(maxHipRollDeg).toBeGreaterThan(20);
    expect(maxHipRollDeg - minHipRollDeg).toBeGreaterThan(50);
    expect(maxClearanceZ).toBeGreaterThan(5.0);
  });

  it("extends FR forward and shakes vertically in handshake with stable weight shift", () => {
    const def = getSequenceDefinition("handshake")!;
    const steps = resolveSequenceSteps(DEFAULT_ROBOT_CONFIG, def)!;
    expect(steps).not.toBeNull();

    const nominalFR = computeNominalWorldFeet(DEFAULT_ROBOT_CONFIG).FR;
    const liftedSteps = steps.filter((step) => !step.groundedFeet.FR);
    expect(liftedSteps.length).toBeGreaterThanOrEqual(5);

    let maxForwardReach = 0;
    let minLiftZ = Infinity;
    let maxLiftZ = -Infinity;
    for (const step of liftedSteps) {
      const stability = analyzeRobotStability(
        DEFAULT_ROBOT_CONFIG,
        step.solution,
        { groundedFeet: step.groundedFeet }
      );
      expect(stability.marginStuds).toBeGreaterThan(2.5);

      const forwardReach = step.worldFeet.FR.x - nominalFR.x;
      if (forwardReach > 1) {
        maxForwardReach = Math.max(maxForwardReach, forwardReach);
        const clearanceZ =
          step.worldFeet.FR.z - DEFAULT_ROBOT_CONFIG.leg.tireRadius;
        minLiftZ = Math.min(minLiftZ, clearanceZ);
        maxLiftZ = Math.max(maxLiftZ, clearanceZ);
      }
    }

    expect(maxForwardReach).toBeGreaterThanOrEqual(1.5);
    expect(maxLiftZ - minLiftZ).toBeGreaterThanOrEqual(1.2);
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
  it("orders control mode tabs Pose -> Sequence -> Gait and runs a sequence", async () => {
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
      "Sequence",
      "Gait",
    ]);

    await user.click(tabs[1]!);
    expect(tabs[1]).toHaveAttribute("aria-selected", "true");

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
