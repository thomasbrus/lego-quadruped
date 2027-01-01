import { describe, expect, it, vi } from "vitest";

import { DEFAULT_ROBOT_CONFIG, getHubDisplayYawDeg } from "@/assembly";
import { DualHubController, GaitController } from "@/hubs";
import {
  sampleGaitSimulation,
  type GaitSimulationPreset,
} from "../video/components/gaitSimulation";
import {
  CRAWL_LEG_SEQUENCE,
  DEFAULT_CRAWL_MIN_SWING_MARGIN_STUDS,
  DEFAULT_CRAWL_TARGET_MARGIN_STUDS,
  GAIT_FAULT_LIGHT_COLOR,
  GAIT_LIGHT_COLORS,
  GAIT_STOPPING_LIGHT_COLOR,
  GAIT_TYPE_MATRICES,
  LEG_IDS,
  MATRIX_EXPRESSIONS,
  TROT_DIAGONAL_PAIRS,
  analyzeRobotStability,
  analyzeStanceSquareness,
  computeImuLevelingOrientation,
  computeNextFootholdWorld,
  computeNominalWorldFeet,
  computeStandingHeightRange,
  computeTrotPairFootholds,
  computeWalkEnvelope,
  computeWeightShiftPose,
  computeWorldFeetForBodyPose,
  createGroundedFeetExcept,
  createNeutralBodyPose,
  estimateStanceCenterPose,
  getFootContactMatrix,
  getGaitDirectionMatrix,
  getGaitSoundCueTones,
  getImuLevelingMatrix,
  getOrientedMatrixPixels,
  getSpeedLevelMatrix,
  getSpeedStepTones,
  planRecoveryFootStep,
  selectCrawlLegSequence,
  selectInitialTrotPairIndex,
  selectNextRecoveryLeg,
  solveRobotBodyPose,
  solveRobotFromMotorAngles,
  type LegId,
  type LegMotorAngles,
} from "@/robot";

function createNeutralMotors(): Record<LegId, LegMotorAngles> {
  const config = DEFAULT_ROBOT_CONFIG;
  const solution = solveRobotBodyPose(
    config,
    createNeutralBodyPose(config),
    computeNominalWorldFeet(config)
  );
  const motors = {} as Record<LegId, LegMotorAngles>;
  for (const id of LEG_IDS) {
    motors[id] = solution.legs[id].motors;
  }
  return motors;
}

async function waitFor(
  predicate: () => boolean,
  timeoutMs = 8000,
  intervalMs = 20
): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (predicate()) return;
    await new Promise((resolve) => setTimeout(resolve, intervalMs));
  }
  throw new Error("Timed out waiting for condition");
}

describe("crawl gait math and workspace", () => {
  const config = DEFAULT_ROBOT_CONFIG;
  const nominalFeet = computeNominalWorldFeet(config);

  it("derives an optimal walking envelope within the robot standing range", () => {
    const range = computeStandingHeightRange(config);
    const crawlEnvelope = computeWalkEnvelope(config, "crawl");
    expect(crawlEnvelope.walkHeight).toBeGreaterThan(range.min + 0.5);
    expect(crawlEnvelope.walkHeight).toBeLessThan(range.max - 0.35);
    expect(crawlEnvelope.stepHeight).toBeGreaterThanOrEqual(1.3);
    expect(crawlEnvelope.stepLengthX).toBeGreaterThanOrEqual(1.4);

    const trotEnvelope = computeWalkEnvelope(config, "trot");
    expect(trotEnvelope.walkHeight).toBeGreaterThan(range.min + 0.5);
    expect(trotEnvelope.walkHeight).toBeLessThan(range.max - 0.3);
    expect(trotEnvelope.stepHeight).toBeGreaterThanOrEqual(0.8);
    expect(trotEnvelope.stepLengthX).toBeGreaterThanOrEqual(1.8);
  });

  it("finds a feasible weight-shift pose with a wide CoM stability margin for every leg", () => {
    const envelope = computeWalkEnvelope(config);
    const neutral = estimateStanceCenterPose(nominalFeet, envelope.walkHeight);

    for (const legId of CRAWL_LEG_SEQUENCE) {
      const shift = computeWeightShiftPose(
        config,
        neutral,
        nominalFeet,
        legId,
        envelope.walkHeight,
        envelope.stepHeight
      );
      expect(shift).not.toBeNull();
      expect(shift!.solution.feasible).toBe(true);
      expect(shift!.marginStuds).toBeGreaterThanOrEqual(
        DEFAULT_CRAWL_TARGET_MARGIN_STUDS
      );
    }
  });

  it("maintains a wide 3-foot stability margin across multi-step crawl cycles", () => {
    const envelope = computeWalkEnvelope(config, "crawl");
    const commands = [
      { vx: 1, vy: 0, yawRate: 0 },
      { vx: -1, vy: 0, yawRate: 0 },
      { vx: 0, vy: 1, yawRate: 0 },
      { vx: 0.7, vy: 0.7, yawRate: 0 },
      { vx: 0, vy: 0, yawRate: 1 },
      { vx: 0.5, vy: 0, yawRate: 0.5 },
      { vx: 0.5, vy: 0, yawRate: -0.5 },
      { vx: -0.5, vy: 0, yawRate: 0.5 },
      { vx: -0.5, vy: 0, yawRate: -0.5 },
    ];

    for (const cmd of commands) {
      let feet = computeNominalWorldFeet(config);
      let body = estimateStanceCenterPose(feet, envelope.walkHeight);
      const seq = selectCrawlLegSequence(cmd);

      for (let step = 0; step < 12; step++) {
        const leg = seq[step % seq.length]!;
        const nextLeg = seq[(step + 1) % seq.length]!;
        const shift = computeWeightShiftPose(
          config,
          body,
          feet,
          leg,
          envelope.walkHeight,
          envelope.stepHeight
        );
        expect(shift).not.toBeNull();

        const foothold = computeNextFootholdWorld(
          config,
          shift!.bodyPose,
          feet,
          leg,
          cmd,
          envelope,
          DEFAULT_CRAWL_MIN_SWING_MARGIN_STUDS,
          { nextLegId: nextLeg }
        );
        expect(foothold).not.toBeNull();

        const mask = createGroundedFeetExcept([leg]);
        const liftSol = solveRobotBodyPose(config, shift!.bodyPose, {
          ...feet,
          [leg]: foothold!.liftedStartFoot,
        });
        const swingSol = solveRobotBodyPose(config, foothold!.swingBodyPose, {
          ...feet,
          [leg]: foothold!.liftedTargetFoot,
        });
        const minExpected = Math.abs(cmd.vx) >= 0.7 ? 0.95 : 0.8;
        expect(
          analyzeRobotStability(config, liftSol, { groundedFeet: mask })
            .marginStuds
        ).toBeGreaterThanOrEqual(minExpected);
        expect(
          analyzeRobotStability(config, swingSol, { groundedFeet: mask })
            .marginStuds
        ).toBeGreaterThanOrEqual(minExpected);

        feet = { ...feet, [leg]: foothold!.landingFoot };
        body = foothold!.swingBodyPose;
      }
    }
  });

  it("plans feasible footholds for forward, backward, strafe, diagonal, and turning commands", () => {
    const envelope = computeWalkEnvelope(config);
    const neutral = estimateStanceCenterPose(nominalFeet, envelope.walkHeight);
    const shift = computeWeightShiftPose(
      config,
      neutral,
      nominalFeet,
      "RL",
      envelope.walkHeight,
      envelope.stepHeight
    )!;

    const commands = [
      { vx: 1, vy: 0, yawRate: 0 },
      { vx: -1, vy: 0, yawRate: 0 },
      { vx: 0, vy: 1, yawRate: 0 },
      { vx: 0.7, vy: 0.7, yawRate: 0 },
      { vx: 0, vy: 0, yawRate: 1 },
      { vx: 0.5, vy: 0, yawRate: 0.5 },
      { vx: 0.5, vy: 0, yawRate: -0.5 },
      { vx: -0.5, vy: 0, yawRate: 0.5 },
      { vx: -0.5, vy: 0, yawRate: -0.5 },
    ];

    for (const cmd of commands) {
      const foothold = computeNextFootholdWorld(
        config,
        shift.bodyPose,
        nominalFeet,
        "RL",
        cmd,
        envelope
      );
      expect(foothold).not.toBeNull();
      expect(foothold!.liftedStartFoot.z).toBeGreaterThanOrEqual(
        config.leg.tireRadius + 1.2
      );
    }
  });

  it("plans feasible symmetric diagonal pair footholds for trot gait and computes bounded IMU leveling trim", () => {
    const envelope = computeWalkEnvelope(config, "trot");
    const neutral = estimateStanceCenterPose(nominalFeet, envelope.walkHeight);

    for (const pair of TROT_DIAGONAL_PAIRS) {
      const plan = computeTrotPairFootholds(
        config,
        neutral,
        nominalFeet,
        pair,
        { vx: 1, vy: 0, yawRate: 0 },
        envelope
      );
      expect(plan).not.toBeNull();
      // Body advances forward past the stance midpoint, and swing feet land ahead of the advanced body
      expect(plan!.swingBodyPose.position.x).toBeGreaterThan(
        neutral.position.x
      );
      expect(plan!.landingFeet[pair[0]].x).toBeGreaterThan(
        nominalFeet[pair[0]].x + 1.0
      );
      expect(plan!.landingFeet[pair[1]].x).toBeGreaterThan(
        nominalFeet[pair[1]].x + 1.0
      );
    }

    // Inside deadband -> zero correction
    expect(
      computeImuLevelingOrientation({ pitchDeg: 1.0, rollDeg: -1.2 })
    ).toEqual({
      pitch: 0,
      roll: 0,
    });
    // Outside deadband -> counter-tilt clamped to maxCorrectionDeg
    const trim = computeImuLevelingOrientation({ pitchDeg: 15, rollDeg: -15 });
    expect(trim.pitch).toBe(-6);
    expect(trim.roll).toBe(6);
  });

  it("pre-shifts crawl body laterally toward the next leg's support triangle during swing", () => {
    const envelope = computeWalkEnvelope(config);
    const neutral = estimateStanceCenterPose(nominalFeet, envelope.walkHeight);
    const shift = computeWeightShiftPose(
      config,
      neutral,
      nominalFeet,
      "RL",
      envelope.walkHeight,
      envelope.stepHeight
    )!;

    const withoutPreShift = computeNextFootholdWorld(
      config,
      shift.bodyPose,
      nominalFeet,
      "RL",
      { vx: 1, vy: 0, yawRate: 0 },
      envelope
    )!;
    const withPreShift = computeNextFootholdWorld(
      config,
      shift.bodyPose,
      nominalFeet,
      "RL",
      { vx: 1, vy: 0, yawRate: 0 },
      envelope,
      DEFAULT_CRAWL_MIN_SWING_MARGIN_STUDS,
      { nextLegId: "FL" }
    )!;

    // Pre-shifting toward FL's support triangle (right side, -Y) moves body further toward -Y
    expect(withPreShift.swingBodyPose.position.y).toBeLessThan(
      withoutPreShift.swingBodyPose.position.y
    );
  });

  it("detects out-of-square stances and plans statically stable single-leg recovery steps", () => {
    const envelope = computeWalkEnvelope(config);

    // Nominal feet at origin and at an arbitrary translated/rotated pose are both square
    expect(analyzeStanceSquareness(config, nominalFeet).isSquare).toBe(true);
    const shiftedNominal = computeWorldFeetForBodyPose(config, {
      position: { x: 12, y: -4, z: config.body.nominalHeight },
      orientation: { roll: 0, pitch: 0, yaw: 35 },
    });
    expect(analyzeStanceSquareness(config, shiftedNominal).isSquare).toBe(true);

    // Staggering one leg breaks squareness and selects that leg for recovery
    const staggered = {
      ...nominalFeet,
      FL: { ...nominalFeet.FL, x: nominalFeet.FL.x + 1.4 },
    };
    const analysis = analyzeStanceSquareness(config, staggered);
    expect(analysis.isSquare).toBe(false);
    expect(analysis.maxErrorStuds).toBeGreaterThan(0.5);

    const nextLeg = selectNextRecoveryLeg(staggered, analysis.nominalFeet);
    expect(nextLeg).toBe("FL");

    const shift = computeWeightShiftPose(
      config,
      analysis.centerPose,
      staggered,
      nextLeg!,
      envelope.walkHeight,
      envelope.stepHeight
    );
    expect(shift).not.toBeNull();

    const step = planRecoveryFootStep(
      config,
      shift!.bodyPose,
      staggered,
      nextLeg!,
      analysis.nominalFeet[nextLeg!],
      envelope
    );
    expect(step).not.toBeNull();
    expect(step!.liftedStartFoot.z).toBeGreaterThanOrEqual(
      config.leg.tireRadius + 1.2
    );
    expect(step!.landingFoot.z).toBeCloseTo(config.leg.tireRadius, 5);
  });

  it("transitions cleanly from any staggered crawl phase into continuous trot without looping or stalling", () => {
    const envelope = computeWalkEnvelope(config);
    const commands = [
      { vx: 1, vy: 0, yawRate: 0 },
      { vx: -1, vy: 0, yawRate: 0 },
      { vx: 0, vy: 1, yawRate: 0 },
      { vx: 0, vy: 0, yawRate: 1 },
      { vx: 0.7, vy: 0.7, yawRate: 0 },
    ];

    for (const crawlCmd of commands) {
      let feet = computeNominalWorldFeet(config);
      let body = estimateStanceCenterPose(feet, envelope.walkHeight);
      const seq = selectCrawlLegSequence(crawlCmd);

      for (let step = 1; step <= 6; step++) {
        const leg = seq[(step - 1) % seq.length]!;
        const shift = computeWeightShiftPose(
          config,
          body,
          feet,
          leg,
          envelope.walkHeight,
          envelope.stepHeight
        );
        expect(shift).not.toBeNull();
        const foothold = computeNextFootholdWorld(
          config,
          shift!.bodyPose,
          feet,
          leg,
          crawlCmd,
          envelope
        );
        expect(foothold).not.toBeNull();
        feet = { ...feet, [leg]: foothold!.landingFoot };
        body = foothold!.swingBodyPose;

        const centered = estimateStanceCenterPose(feet, envelope.walkHeight);
        const startBody = solveRobotBodyPose(config, centered, feet).feasible
          ? centered
          : body;

        for (const trotCmd of commands) {
          let tFeet = { ...feet };
          let tBody = startBody;
          let pairIdx = selectInitialTrotPairIndex(config, tFeet, tBody);
          const visited = new Set<string>();

          for (let tStep = 0; tStep < 6; tStep++) {
            const altIdx = (pairIdx + 1) % TROT_DIAGONAL_PAIRS.length;
            const pairCandidates = [
              { pair: TROT_DIAGONAL_PAIRS[pairIdx]!, idx: pairIdx },
              { pair: TROT_DIAGONAL_PAIRS[altIdx]!, idx: altIdx },
            ];
            const sc = estimateStanceCenterPose(tFeet, envelope.walkHeight);
            const bodyCandidates = [
              {
                position: {
                  x: tBody.position.x,
                  y: tBody.position.y,
                  z: envelope.walkHeight,
                },
                orientation: { roll: 0, pitch: 0, yaw: tBody.orientation.yaw },
              },
              {
                position: sc.position,
                orientation: { roll: 0, pitch: 0, yaw: sc.orientation.yaw },
              },
            ];

            let chosen: {
              idx: number;
              plan: NonNullable<ReturnType<typeof computeTrotPairFootholds>>;
            } | null = null;
            for (const cp of pairCandidates) {
              for (const cb of bodyCandidates) {
                const plan = computeTrotPairFootholds(
                  config,
                  cb,
                  tFeet,
                  cp.pair,
                  trotCmd,
                  envelope
                );
                if (!plan) continue;
                if (
                  !solveRobotBodyPose(config, cb, plan.liftedStartFeet).feasible
                ) {
                  continue;
                }
                chosen = { idx: cp.idx, plan };
                break;
              }
              if (chosen) break;
            }

            expect(chosen).not.toBeNull();
            const stateKey =
              chosen!.idx +
              ":" +
              LEG_IDS.map(
                (id) => `${tFeet[id].x.toFixed(2)},${tFeet[id].y.toFixed(2)}`
              ).join("|");
            expect(visited.has(stateKey)).toBe(false);
            visited.add(stateKey);

            tFeet = chosen!.plan.landingFeet;
            tBody = chosen!.plan.swingBodyPose;
            pairIdx = (chosen!.idx + 1) % TROT_DIAGONAL_PAIRS.length;
          }
        }
      }
    }
  });
});

describe("GaitController with simulated hubs", () => {
  it("walks multiple continuous crawl steps forward without hitting unreachable faults", async () => {
    const hubController = new DualHubController(createNeutralMotors());
    const gaitController = new GaitController(hubController);

    try {
      await hubController.connectSimulation(createNeutralMotors());
      gaitController.setSpeedScale(1);

      const initialFlX = gaitController.getSnapshot().worldFootAnchors.FL.x;
      gaitController.start({ vx: 1, vy: 0, yawRate: 0 });
      await waitFor(
        () =>
          gaitController.getSnapshot().stepCount >= 6 ||
          !gaitController.getSnapshot().active,
        12000
      );

      const snap = gaitController.getSnapshot();
      expect(snap.fault).toBeNull();
      expect(snap.stepCount).toBeGreaterThanOrEqual(6);
      expect(snap.worldFootAnchors.FL.x).toBeGreaterThan(initialFlX + 1.5);

      gaitController.requestStop();
      await waitFor(() => !gaitController.getSnapshot().active, 12000);
      const settledSnap = gaitController.getSnapshot();
      expect(settledSnap.phase).toBe("idle");
      expect(settledSnap.stanceSquare).toBe(true);
      expect(
        analyzeStanceSquareness(
          DEFAULT_ROBOT_CONFIG,
          settledSnap.worldFootAnchors
        ).isSquare
      ).toBe(true);
      expect(settledSnap.groundedFeet).toEqual({
        FL: true,
        FR: true,
        RL: true,
        RR: true,
      });
    } finally {
      gaitController.dispose();
      await hubController.disconnectAll();
    }
  }, 20000);

  it("trots continuously across multiple diagonal pairs with full symmetric stride", async () => {
    const hubController = new DualHubController(createNeutralMotors());
    const gaitController = new GaitController(hubController);

    try {
      await hubController.connectSimulation(createNeutralMotors());
      gaitController.setGaitType("trot");
      gaitController.setSpeedScale(1);

      const initialFlX = gaitController.getSnapshot().worldFootAnchors.FL.x;
      const initialFrX = gaitController.getSnapshot().worldFootAnchors.FR.x;
      const config = DEFAULT_ROBOT_CONFIG;
      let prevSnap = gaitController.getSnapshot();
      let maxAnchorTransitionJump = 0;

      const unsubscribe = gaitController.subscribe(() => {
        const snap = gaitController.getSnapshot();
        if (prevSnap.phase === "place" && snap.stepCount > prevSnap.stepCount) {
          const motors = hubController.getSnapshot().motorsByLeg;
          const beforeSettle = solveRobotFromMotorAngles(
            config,
            motors,
            prevSnap.worldFootAnchors,
            { groundedFeet: prevSnap.groundedFeet }
          );
          const afterSettle = solveRobotFromMotorAngles(
            config,
            motors,
            snap.worldFootAnchors,
            { groundedFeet: snap.groundedFeet }
          );
          const jump = Math.hypot(
            afterSettle.bodyPose.position.x - beforeSettle.bodyPose.position.x,
            afterSettle.bodyPose.position.y - beforeSettle.bodyPose.position.y,
            afterSettle.bodyPose.position.z - beforeSettle.bodyPose.position.z
          );
          if (jump > maxAnchorTransitionJump) maxAnchorTransitionJump = jump;
        }
        prevSnap = snap;
      });

      gaitController.start({ vx: 1, vy: 0, yawRate: 0 });
      await waitFor(
        () =>
          gaitController.getSnapshot().stepCount >= 6 ||
          !gaitController.getSnapshot().active,
        10000
      );
      unsubscribe();

      const snap = gaitController.getSnapshot();
      expect(snap.fault).toBeNull();
      expect(snap.stepCount).toBeGreaterThanOrEqual(6);
      expect(snap.worldFootAnchors.FL.x).toBeGreaterThan(initialFlX + 3.0);
      expect(snap.worldFootAnchors.FR.x).toBeGreaterThan(initialFrX + 2.0);
      expect(maxAnchorTransitionJump).toBeLessThan(0.05);

      gaitController.requestStop();
      await waitFor(() => !gaitController.getSnapshot().active, 12000);
      const settledSnap = gaitController.getSnapshot();
      expect(settledSnap.phase).toBe("idle");
      expect(settledSnap.stanceSquare).toBe(true);
    } finally {
      gaitController.dispose();
      await hubController.disconnectAll();
    }
  }, 20000);

  it("recovers an aborted mid-gait stance back to a neutral nominal rectangle", async () => {
    const hubController = new DualHubController(createNeutralMotors());
    const gaitController = new GaitController(hubController);

    try {
      await hubController.connectSimulation(createNeutralMotors());
      gaitController.setSpeedScale(1);

      // Walk 2 steps then abort mid-cycle (simulating E-Stop with staggered/lifted feet)
      gaitController.start({ vx: 1, vy: 0, yawRate: 0 });
      await waitFor(
        () =>
          gaitController.getSnapshot().stepCount >= 2 &&
          !gaitController.getSnapshot().stanceSquare,
        10000
      );

      gaitController.abort();
      hubController.emergencyStop();
      expect(gaitController.getSnapshot().active).toBe(false);
      expect(gaitController.getSnapshot().stanceSquare).toBe(false);

      let completed = false;
      const started = gaitController.recoverStance({
        resetOriginOnComplete: true,
        onComplete: () => {
          completed = true;
        },
      });
      expect(started).toBe(true);
      expect(gaitController.getSnapshot().recovering).toBe(true);

      await waitFor(() => !gaitController.getSnapshot().active, 12000);

      const finalSnap = gaitController.getSnapshot();
      expect(completed).toBe(true);
      expect(finalSnap.fault).toBeNull();
      expect(finalSnap.recovering).toBe(false);
      expect(finalSnap.stanceSquare).toBe(true);
      expect(finalSnap.groundedFeet).toEqual({
        FL: true,
        FR: true,
        RL: true,
        RR: true,
      });

      const nominal = computeNominalWorldFeet(DEFAULT_ROBOT_CONFIG);
      for (const id of LEG_IDS) {
        expect(finalSnap.worldFootAnchors[id].x).toBeCloseTo(nominal[id].x, 4);
        expect(finalSnap.worldFootAnchors[id].y).toBeCloseTo(nominal[id].y, 4);
      }
    } finally {
      gaitController.dispose();
      await hubController.disconnectAll();
    }
  }, 20000);

  it("switches from crawl mid-cycle to trot and advances forward without getting stuck", async () => {
    const hubController = new DualHubController(createNeutralMotors());
    const gaitController = new GaitController(hubController);

    try {
      await hubController.connectSimulation(createNeutralMotors());
      gaitController.setSpeedScale(1);

      // Crawl forward 4 steps to leave feet in a staggered non-trot phase
      gaitController.start({ vx: 1, vy: 0, yawRate: 0 });
      await waitFor(
        () =>
          gaitController.getSnapshot().stepCount >= 4 ||
          !gaitController.getSnapshot().active,
        10000
      );
      gaitController.requestStop();
      await waitFor(() => !gaitController.getSnapshot().active);

      const postCrawlSnap = gaitController.getSnapshot();
      expect(postCrawlSnap.fault).toBeNull();
      const postCrawlFlX = postCrawlSnap.worldFootAnchors.FL.x;
      const postCrawlStepCount = postCrawlSnap.stepCount;

      // Immediately switch to trot and continue forward
      gaitController.setGaitType("trot");
      gaitController.start({ vx: 1, vy: 0, yawRate: 0 });
      await waitFor(
        () =>
          gaitController.getSnapshot().stepCount >= postCrawlStepCount + 6 ||
          !gaitController.getSnapshot().active,
        10000
      );

      const postTrotSnap = gaitController.getSnapshot();
      expect(postTrotSnap.fault).toBeNull();
      expect(postTrotSnap.stepCount).toBeGreaterThanOrEqual(
        postCrawlStepCount + 6
      );
      expect(postTrotSnap.worldFootAnchors.FL.x).toBeGreaterThan(
        postCrawlFlX + 2.0
      );

      gaitController.requestStop();
      await waitFor(() => !gaitController.getSnapshot().active, 12000);
    } finally {
      gaitController.dispose();
      await hubController.disconnectAll();
    }
  }, 30000);

  it("drives hub lights, 5x5 matrices, and sound cues for gait feedback and control transitions", async () => {
    const hubController = new DualHubController(createNeutralMotors());
    const gaitController = new GaitController(hubController);

    try {
      await hubController.connectSimulation(createNeutralMotors());

      const lightsSpy = vi.spyOn(hubController, "setHubLights");
      const displaysSpy = vi.spyOn(hubController, "setHubDisplays");
      const soundSpy = vi.spyOn(hubController, "playHubSound");
      const clearLightsSpy = vi.spyOn(hubController, "clearHubLights");
      const clearDisplaysSpy = vi.spyOn(hubController, "clearHubDisplays");

      // Activating gait feedback shows current crawl color and C glyph on both hubs
      gaitController.setFeedbackActive(true);
      expect(lightsSpy).toHaveBeenLastCalledWith(
        GAIT_LIGHT_COLORS.crawl,
        GAIT_LIGHT_COLORS.crawl
      );
      expect(displaysSpy).toHaveBeenLastCalledWith(
        getOrientedMatrixPixels(
          GAIT_TYPE_MATRICES.crawl,
          getHubDisplayYawDeg("front")
        ),
        getOrientedMatrixPixels(
          GAIT_TYPE_MATRICES.crawl,
          getHubDisplayYawDeg("rear")
        )
      );

      // Switching gait updates light color, glyph, and plays signature sound
      gaitController.setGaitType("trot");
      expect(lightsSpy).toHaveBeenLastCalledWith(
        GAIT_LIGHT_COLORS.trot,
        GAIT_LIGHT_COLORS.trot
      );
      expect(displaysSpy).toHaveBeenLastCalledWith(
        getOrientedMatrixPixels(
          GAIT_TYPE_MATRICES.trot,
          getHubDisplayYawDeg("front")
        ),
        getOrientedMatrixPixels(
          GAIT_TYPE_MATRICES.trot,
          getHubDisplayYawDeg("rear")
        )
      );
      expect(soundSpy).toHaveBeenLastCalledWith(
        "front",
        getGaitSoundCueTones("gait-trot")
      );

      // On-screen gait switches can suppress audio feedback while still updating visuals
      soundSpy.mockClear();
      gaitController.setGaitType("crawl", { playSound: false });
      expect(lightsSpy).toHaveBeenLastCalledWith(
        GAIT_LIGHT_COLORS.crawl,
        GAIT_LIGHT_COLORS.crawl
      );
      expect(soundSpy).not.toHaveBeenCalled();
      gaitController.setGaitType("trot", { playSound: false });
      expect(soundSpy).not.toHaveBeenCalled();

      // Adjusting speed shows transient speed bar on front matrix and plays pitch-scaled tick
      gaitController.setSpeedScale(0.6);
      expect(displaysSpy).toHaveBeenLastCalledWith(
        getOrientedMatrixPixels(
          getSpeedLevelMatrix(0.6),
          getHubDisplayYawDeg("front")
        ),
        getOrientedMatrixPixels(
          GAIT_TYPE_MATRICES.trot,
          getHubDisplayYawDeg("rear")
        )
      );
      expect(soundSpy).toHaveBeenLastCalledWith(
        "front",
        getSpeedStepTones(0.6)
      );

      // On-screen speed adjustments can suppress audio feedback
      soundSpy.mockClear();
      gaitController.setSpeedScale(0.8, { playSound: false });
      expect(soundSpy).not.toHaveBeenCalled();

      // Applying a pose plays the pose-apply confirmation cue
      gaitController.notifyPoseApplied();
      expect(soundSpy).toHaveBeenLastCalledWith(
        "front",
        getGaitSoundCueTones("pose-apply")
      );

      // Toggling IMU leveling shows IMU overlay and plays on/off chime
      gaitController.setImuLeveling(true);
      expect(displaysSpy).toHaveBeenLastCalledWith(
        getOrientedMatrixPixels(
          getImuLevelingMatrix(true),
          getHubDisplayYawDeg("front")
        ),
        getOrientedMatrixPixels(
          GAIT_TYPE_MATRICES.trot,
          getHubDisplayYawDeg("rear")
        )
      );
      expect(soundSpy).toHaveBeenLastCalledWith(
        "front",
        getGaitSoundCueTones("gait-imu-on")
      );

      // On-screen IMU toggles can suppress audio feedback
      soundSpy.mockClear();
      gaitController.setImuLeveling(false, { playSound: false });
      expect(soundSpy).not.toHaveBeenCalled();

      // Take/release control and speed limit play their dedicated cues
      gaitController.notifyControlTaken();
      expect(soundSpy).toHaveBeenLastCalledWith(
        "front",
        getGaitSoundCueTones("control-take")
      );
      gaitController.notifySpeedLimit();
      expect(soundSpy).toHaveBeenLastCalledWith(
        "front",
        getGaitSoundCueTones("gait-speed-limit")
      );

      // Starting with playStartSound plays start cue; without it (gamepad stick) stays silent
      const soundCountBeforeSilentStart = soundSpy.mock.calls.length;
      gaitController.start({ vx: 1, vy: 0, yawRate: 0 });
      expect(soundSpy.mock.calls.length).toBe(soundCountBeforeSilentStart);

      // Blocked gait switch while active plays denied cue
      gaitController.setGaitType("crawl");
      expect(gaitController.getSnapshot().gaitType).toBe("trot");
      expect(soundSpy).toHaveBeenLastCalledWith(
        "front",
        getGaitSoundCueTones("gait-blocked")
      );

      // Requesting stop turns lights amber, and finishing the graceful stop plays settled tick
      gaitController.requestStop();
      expect(lightsSpy).toHaveBeenLastCalledWith(
        GAIT_STOPPING_LIGHT_COLOR,
        GAIT_STOPPING_LIGHT_COLOR
      );
      await waitFor(() => !gaitController.getSnapshot().active);
      expect(soundSpy).toHaveBeenLastCalledWith(
        "front",
        getGaitSoundCueTones("gait-settled")
      );

      // Explicit on-screen start plays the start cue
      gaitController.start(
        { vx: 1, vy: 0, yawRate: 0 },
        { playStartSound: true }
      );
      expect(soundSpy).toHaveBeenLastCalledWith(
        "front",
        getGaitSoundCueTones("gait-start")
      );

      // Fault sets red lights, alert matrix, and fault sound
      gaitController.abort("stall");
      expect(lightsSpy).toHaveBeenLastCalledWith(
        GAIT_FAULT_LIGHT_COLOR,
        GAIT_FAULT_LIGHT_COLOR
      );
      expect(displaysSpy).toHaveBeenLastCalledWith(
        getOrientedMatrixPixels(
          MATRIX_EXPRESSIONS.alert,
          getHubDisplayYawDeg("front")
        ),
        getOrientedMatrixPixels(
          MATRIX_EXPRESSIONS.alert,
          getHubDisplayYawDeg("rear")
        )
      );
      expect(soundSpy).toHaveBeenLastCalledWith(
        "front",
        getGaitSoundCueTones("gait-fault")
      );

      // Disabling effects clears lights/displays, plays effects-off, and mutes subsequent cues
      gaitController.setEffectsEnabled(false);
      expect(clearLightsSpy).toHaveBeenCalled();
      expect(clearDisplaysSpy).toHaveBeenCalled();
      expect(soundSpy).toHaveBeenLastCalledWith(
        "front",
        getGaitSoundCueTones("effects-off")
      );
      const soundCallsBeforeMuted = soundSpy.mock.calls.length;
      gaitController.notifyControlReleased();
      expect(soundSpy.mock.calls.length).toBe(soundCallsBeforeMuted);

      // Re-enabling effects plays effects-on and releasing control clears visuals without errors
      gaitController.setEffectsEnabled(true);
      expect(soundSpy).toHaveBeenLastCalledWith(
        "front",
        getGaitSoundCueTones("effects-on")
      );
      gaitController.resetWorldOrigin();
      gaitController.notifyControlReleased();
      expect(soundSpy).toHaveBeenLastCalledWith(
        "front",
        getGaitSoundCueTones("control-release")
      );
      gaitController.setFeedbackActive(false);
      expect(clearLightsSpy).toHaveBeenCalledTimes(2);
      expect(clearDisplaysSpy).toHaveBeenCalledTimes(2);
    } finally {
      gaitController.dispose();
      await hubController.disconnectAll();
    }
  });

  it("maps gait directions and foot contacts to 5x5 LED matrices", () => {
    const forward = getGaitDirectionMatrix(
      { vx: 1, vy: 0, yawRate: 0 },
      "crawl"
    );
    const backward = getGaitDirectionMatrix(
      { vx: -1, vy: 0, yawRate: 0 },
      "crawl"
    );
    const turnLeft = getGaitDirectionMatrix(
      { vx: 0, vy: 0, yawRate: 1 },
      "trot"
    );
    const turnRight = getGaitDirectionMatrix(
      { vx: 0, vy: 0, yawRate: -1 },
      "trot"
    );
    expect(forward).not.toEqual(backward);
    expect(turnLeft).not.toEqual(turnRight);

    const flLifted = getFootContactMatrix({
      FL: false,
      FR: true,
      RL: true,
      RR: true,
    });
    expect(flLifted[0][0]).toBe(0);
    expect(flLifted[0][4]).toBe(100);
    expect(flLifted[4][0]).toBe(100);
    expect(flLifted[4][4]).toBe(100);
  });

  it("advances gait phases when hardware motors settle within Pybricks target tolerance (> 3° off target)", async () => {
    const hubController = new DualHubController(createNeutralMotors());
    const gaitController = new GaitController(hubController);

    try {
      await hubController.connectSimulation(createNeutralMotors());
      gaitController.setSpeedScale(1);

      // Simulate real-hardware motor steady-state offset (5° short of target on FL hip)
      // after runTarget finishes with STATUS_DONE and busy=false.
      const originalMoveToTargets =
        hubController.moveToTargets.bind(hubController);
      vi.spyOn(hubController, "moveToTargets").mockImplementation(
        (targets, options) => {
          const offsetTargets: Record<LegId, LegMotorAngles> = {
            ...targets,
            FL: {
              ...targets.FL,
              hipDeg: targets.FL.hipDeg - 5,
            },
          };
          return originalMoveToTargets(offsetTargets, options);
        }
      );

      gaitController.start({ vx: 1, vy: 0, yawRate: 0 });
      await waitFor(
        () =>
          gaitController.getSnapshot().stepCount >= 5 ||
          !gaitController.getSnapshot().active,
        12000
      );

      const snap = gaitController.getSnapshot();
      expect(snap.fault).toBeNull();
      expect(snap.stepCount).toBeGreaterThanOrEqual(5);
    } finally {
      gaitController.dispose();
      await hubController.disconnectAll();
    }
  }, 20000);
});

describe("sampleGaitSimulation", () => {
  const presets: readonly GaitSimulationPreset[] = [
    "crawl",
    "trot",
    "strafe",
    "curve",
  ];

  it("produces feasible poses across the full clip window for every gait preset", () => {
    for (const preset of presets) {
      for (let t = 0; t <= 8; t += 0.25) {
        const sample = sampleGaitSimulation(preset, t);
        expect(
          sample.solution.feasible,
          `${preset} at t=${t}s should be feasible`
        ).toBe(true);
      }
    }
  });

  it("translates and turns the robot in world space for crawl, trot, strafe, and curve", () => {
    const crawlStart = sampleGaitSimulation("crawl", 0).solution.bodyPose;
    const crawlEnd = sampleGaitSimulation("crawl", 7.5).solution.bodyPose;
    expect(crawlEnd.position.x - crawlStart.position.x).toBeGreaterThan(5);

    const trotStart = sampleGaitSimulation("trot", 0).solution.bodyPose;
    const trotEnd = sampleGaitSimulation("trot", 7.5).solution.bodyPose;
    expect(trotEnd.position.x - trotStart.position.x).toBeGreaterThan(
      crawlEnd.position.x - crawlStart.position.x
    );

    const strafeStart = sampleGaitSimulation("strafe", 0).solution.bodyPose;
    const strafeEnd = sampleGaitSimulation("strafe", 8).solution.bodyPose;
    expect(strafeEnd.position.y - strafeStart.position.y).toBeLessThan(-5);
    expect(
      Math.abs(strafeEnd.position.x - strafeStart.position.x)
    ).toBeLessThan(0.5);
    expect(
      Math.abs(strafeEnd.orientation.yaw - strafeStart.orientation.yaw)
    ).toBeLessThan(1);

    const curveStart = sampleGaitSimulation("curve", 0).solution.bodyPose;
    const curveEnd = sampleGaitSimulation("curve", 7).solution.bodyPose;
    const curveTravel = Math.hypot(
      curveEnd.position.x - curveStart.position.x,
      curveEnd.position.y - curveStart.position.y
    );
    expect(curveTravel).toBeGreaterThan(5);
    expect(
      Math.abs(curveEnd.orientation.yaw - curveStart.orientation.yaw)
    ).toBeGreaterThan(15);
  });
});
