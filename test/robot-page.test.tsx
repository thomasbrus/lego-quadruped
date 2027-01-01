import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { DEFAULT_ROBOT_CONFIG } from "@/assembly";
import { computeStandingHeightRange } from "@/robot";

import { renderApp } from "./render";

describe("RobotPage", () => {
  it("renders the quadruped viewport controls and body pose drawer", async () => {
    const user = userEvent.setup();
    renderApp("/");

    const header = await screen.findByRole("banner");
    expect(
      within(header).getByRole("heading", { name: "LEGO Quadruped" })
    ).toBeInTheDocument();
    expect(within(header).queryByText("Ready")).not.toBeInTheDocument();
    expect(
      within(header).queryByRole("button", { name: "Controls" })
    ).not.toBeInTheDocument();

    const drawer = screen.getByRole("complementary", { name: "Controls" });
    expect(await within(drawer).findByText("Ready")).toBeInTheDocument();
    expect(
      within(drawer).getByRole("heading", { name: "Controls" })
    ).toBeInTheDocument();

    const controlModeTabs = within(drawer).getByRole("tablist", {
      name: "Control mode",
    });
    const poseModeTab = within(controlModeTabs).getByRole("tab", {
      name: "Pose",
    });
    const gaitModeTab = within(controlModeTabs).getByRole("tab", {
      name: "Gait",
    });
    expect(poseModeTab).toHaveAttribute("aria-selected", "true");
    expect(gaitModeTab).toHaveAttribute("aria-selected", "false");

    const inputSourceGroup = within(drawer).getByRole("group", {
      name: "Input source",
    });
    const onScreenInputBtn = within(inputSourceGroup).getByRole("button", {
      name: "On-screen",
    });
    const gamepadInputBtn = within(inputSourceGroup).getByRole("button", {
      name: "Gamepad",
    });
    expect(onScreenInputBtn).toHaveAttribute("aria-pressed", "true");
    expect(gamepadInputBtn).toHaveAttribute("aria-pressed", "false");
    expect(
      within(drawer).queryByRole("tab", { name: "Hubs" })
    ).not.toBeInTheDocument();

    // On-screen mode does not render controller chrome, and shows the shared Speed slider
    expect(
      within(drawer).queryByRole("region", { name: "Controller" })
    ).not.toBeInTheDocument();
    expect(
      within(drawer).getByRole("group", { name: "Speed" })
    ).toBeInTheDocument();

    // Switching to Gamepad shows the controller preview, pose status & bindings, and hides the Speed slider
    await user.click(gamepadInputBtn);
    expect(gamepadInputBtn).toHaveAttribute("aria-pressed", "true");
    expect(onScreenInputBtn).toHaveAttribute("aria-pressed", "false");
    expect(
      within(drawer).queryByRole("group", { name: "Speed" })
    ).not.toBeInTheDocument();
    const controllerRegion = within(drawer).getByRole("region", {
      name: "Controller",
    });
    expect(
      within(controllerRegion).getByRole("img", {
        name: "Controller preview waiting for connection",
      })
    ).toBeInTheDocument();
    expect(within(drawer).getByText("Up")).toBeInTheDocument();
    expect(within(drawer).getByText("100%")).toBeInTheDocument();
    expect(within(drawer).getByText("Shift (X / Y)")).toBeInTheDocument();
    expect(within(drawer).getByText("Select preset")).toBeInTheDocument();
    expect(within(drawer).getByText("Apply preset")).toBeInTheDocument();
    expect(within(drawer).getByText("Speed (Increase)")).toBeInTheDocument();
    expect(within(drawer).getByText("Speed (Decrease)")).toBeInTheDocument();
    expect(
      within(drawer).getByRole("button", { name: "Take Control" })
    ).toBeDisabled();

    await user.click(onScreenInputBtn);
    expect(onScreenInputBtn).toHaveAttribute("aria-pressed", "true");

    expect(within(drawer).getByText("X (Forward / Back)")).toBeInTheDocument();

    const zSliderGroup = within(drawer).getByRole("group", {
      name: "Z (Height)",
    });
    const zSlider = within(zSliderGroup).getByRole("slider", { hidden: true });
    const standingHeightRange =
      computeStandingHeightRange(DEFAULT_ROBOT_CONFIG);
    expect(Number(zSlider.getAttribute("min"))).toBeCloseTo(
      standingHeightRange.min,
      5
    );
    expect(Number(zSlider.getAttribute("max"))).toBeCloseTo(
      standingHeightRange.max,
      5
    );

    // Grouped pose presets
    expect(within(drawer).getByText("Shift")).toBeInTheDocument();
    expect(within(drawer).getByText("Rotate")).toBeInTheDocument();
    expect(within(drawer).getByText("Compound")).toBeInTheDocument();

    expect(
      within(drawer).getByRole("button", { name: "Up" })
    ).toBeInTheDocument();
    expect(
      within(drawer).getByRole("button", { name: "Down" })
    ).toBeInTheDocument();
    expect(
      within(drawer).getByRole("button", { name: "Sway Left" })
    ).toBeInTheDocument();
    const lookLeftPreset = within(drawer).getByRole("button", {
      name: "Look Left",
    });
    const resetPoseButton = within(drawer).getByRole("button", {
      name: "Reset Pose",
    });
    expect(lookLeftPreset).toHaveAttribute("aria-pressed", "false");

    await waitFor(() => expect(lookLeftPreset).toBeEnabled());
    await user.click(lookLeftPreset);
    expect(lookLeftPreset).toHaveAttribute("aria-pressed", "true");

    await user.click(resetPoseButton);
    expect(lookLeftPreset).toHaveAttribute("aria-pressed", "false");

    // Switching to Gait mode shows gait controls and gait controller legend
    await user.click(gaitModeTab);
    expect(gaitModeTab).toHaveAttribute("aria-selected", "true");
    expect(poseModeTab).toHaveAttribute("aria-selected", "false");
    const gaitTypeGroup = within(drawer).getByRole("radiogroup", {
      name: "Type",
    });
    const crawlRadio = within(gaitTypeGroup).getByRole("radio", {
      name: "Crawl",
    });
    const trotRadio = within(gaitTypeGroup).getByRole("radio", {
      name: "Trot",
    });
    expect(crawlRadio).toBeChecked();
    expect(trotRadio).not.toBeChecked();

    const directionGroup = within(drawer).getByRole("radiogroup", {
      name: "Direction",
    });
    expect(within(directionGroup).getByText("Straight")).toBeInTheDocument();
    expect(within(directionGroup).getByText("Turn")).toBeInTheDocument();
    expect(within(directionGroup).getByText("Curve")).toBeInTheDocument();

    const forwardRadio = within(directionGroup).getByRole("radio", {
      name: "Forward",
    });
    const backwardRadio = within(directionGroup).getByRole("radio", {
      name: "Backward",
    });
    const turnLeftRadio = within(directionGroup).getByRole("radio", {
      name: "Turn Left",
    });
    const forwardLeftRadio = within(directionGroup).getByRole("radio", {
      name: "Forward Left",
    });
    const forwardRightRadio = within(directionGroup).getByRole("radio", {
      name: "Forward Right",
    });
    const backLeftRadio = within(directionGroup).getByRole("radio", {
      name: "Back Left",
    });
    const backRightRadio = within(directionGroup).getByRole("radio", {
      name: "Back Right",
    });
    const startBtn = within(drawer).getByRole("button", { name: "Start" });
    expect(forwardRadio).toBeChecked();
    expect(backwardRadio).not.toBeChecked();
    expect(forwardLeftRadio).not.toBeChecked();
    expect(forwardRightRadio).not.toBeChecked();
    expect(backLeftRadio).not.toBeChecked();
    expect(backRightRadio).not.toBeChecked();
    expect(startBtn).toBeEnabled();
    expect(within(drawer).getByText("Standing")).toBeInTheDocument();

    // Selecting a curved direction configures it without starting the gait
    await user.click(forwardLeftRadio);
    expect(forwardLeftRadio).toBeChecked();
    expect(forwardRadio).not.toBeChecked();
    expect(within(drawer).getByText("Standing")).toBeInTheDocument();

    // Selecting a straight direction configures it without starting the gait
    await user.click(backwardRadio);
    expect(backwardRadio).toBeChecked();
    expect(forwardLeftRadio).not.toBeChecked();
    expect(within(drawer).getByText("Standing")).toBeInTheDocument();
    expect(crawlRadio).not.toHaveAttribute("aria-disabled", "true");

    // Starting the gait begins walking and enables live direction switching
    await user.click(startBtn);
    expect(within(drawer).getByText("Walking")).toBeInTheDocument();
    expect(crawlRadio).toHaveAttribute("aria-disabled", "true");
    expect(trotRadio).toHaveAttribute("aria-disabled", "true");
    expect(within(drawer).getByRole("button", { name: "Stop" })).toBeEnabled();

    await user.click(turnLeftRadio);
    expect(turnLeftRadio).toBeChecked();
    expect(backwardRadio).not.toBeChecked();
    expect(within(drawer).getByText("Walking")).toBeInTheDocument();

    await user.click(within(drawer).getByRole("button", { name: "Stop" }));
    expect(
      within(drawer).getByRole("button", { name: "Stopping…" })
    ).toBeDisabled();

    // Emergency Stop in the header returns to idle immediately so the test can switch back to Pose
    await user.click(
      within(screen.getByRole("banner")).getByRole("button", {
        name: "Emergency Stop",
      })
    );
    expect(within(drawer).getByRole("button", { name: "Start" })).toBeEnabled();
    expect(turnLeftRadio).toBeChecked();

    // Switching to Gamepad in Gait mode shows gait status/settings, gait bindings, and Take Control footer
    await user.click(gamepadInputBtn);
    expect(within(drawer).getByText("Walk")).toBeInTheDocument();
    expect(within(drawer).getByText("Cycle gait")).toBeInTheDocument();
    expect(within(drawer).getByText("Speed (Increase)")).toBeInTheDocument();
    expect(within(drawer).getByText("Switch mode")).toBeInTheDocument();
    expect(within(drawer).getByText("Crawl")).toBeInTheDocument();
    expect(within(drawer).getByText("Speed")).toBeInTheDocument();
    expect(within(drawer).getByText("100%")).toBeInTheDocument();
    expect(
      within(drawer).getByRole("button", { name: "Take Control" })
    ).toBeDisabled();
    expect(
      within(drawer).queryByRole("button", { name: "Start" })
    ).not.toBeInTheDocument();

    // Switching to Sequence mode keeps Gamepad active and shows sequence status & Y toggle binding
    const sequenceModeTab = within(controlModeTabs).getByRole("tab", {
      name: "Sequence",
    });
    await user.click(sequenceModeTab);
    expect(within(drawer).getByText("Wave")).toBeInTheDocument();
    expect(within(drawer).getByText("100%")).toBeInTheDocument();
    expect(within(drawer).getByText("Play / Stop")).toBeInTheDocument();
    expect(within(drawer).getByText("Select sequence")).toBeInTheDocument();
    expect(
      within(drawer).getByRole("button", { name: "Take Control" })
    ).toBeDisabled();

    await user.click(onScreenInputBtn);
    await user.click(poseModeTab);
    expect(poseModeTab).toHaveAttribute("aria-selected", "true");

    const viewport = screen.getByRole("main");

    // Removed tabs, hint, and redundant simulation badge
    expect(
      screen.queryByRole("tab", { name: "Single Leg" })
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("tab", { name: "Geometry" })
    ).not.toBeInTheDocument();
    expect(screen.queryByText(/Drag to orbit/i)).not.toBeInTheDocument();

    // Camera controls matching the submodel detail viewport
    expect(
      screen.queryByRole("button", { name: "Ortho" })
    ).not.toBeInTheDocument();

    const cameraMenuBtn = screen.getByRole("button", { name: "Camera" });
    const views = [
      ["Front", "1"],
      ["Back", "2"],
      ["Left", "3"],
      ["Right", "4"],
      ["Top", "5"],
      ["Bottom", "6"],
    ] as const;

    for (const [view, key] of views) {
      await user.click(cameraMenuBtn);
      const popover = screen.getByRole("dialog");
      const btn = within(popover).getByRole("button", { name: view });
      expect(btn).toBeInTheDocument();
      expect(btn).toHaveAttribute("aria-keyshortcuts", key);
      expect(within(btn).getByText(key)).toBeInTheDocument();
      await user.click(btn);
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    }

    expect(screen.getByRole("button", { name: "Zoom in" })).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Zoom out" })
    ).toBeInTheDocument();
    const resetBtn = screen.getByRole("button", { name: "Reset camera" });
    await user.click(resetBtn);

    // Axes toggle (off by default on the robot view)
    const axesBtn = screen.getByRole("button", { name: "Axes" });
    expect(axesBtn).toHaveAttribute("aria-pressed", "false");
    await user.click(axesBtn);
    expect(axesBtn).toHaveAttribute("aria-pressed", "true");

    // Mobile drawer toggle lives on top of the viewport
    const controlsBtn = within(viewport).getByRole("button", {
      name: "Controls",
    });
    expect(controlsBtn).toHaveAttribute("aria-expanded", "false");
    await user.click(controlsBtn);
    expect(controlsBtn).toHaveAttribute("aria-expanded", "true");

    await user.click(within(drawer).getByRole("button", { name: "Close" }));
    expect(controlsBtn).toHaveAttribute("aria-expanded", "false");
  });

  it("disables Apply Pose when the staged pose is unreachable and allows cancelling", async () => {
    const user = userEvent.setup();
    renderApp("/");

    const drawer = await screen.findByRole("complementary", {
      name: "Controls",
    });

    const xSliderGroup = await within(drawer).findByRole("group", {
      name: "X (Forward / Back)",
    });
    const xSlider = within(xSliderGroup).getByRole("slider", { hidden: true });

    // Small feasible shift enables Apply Pose once simulated hubs connect
    fireEvent.change(xSlider, { target: { value: "0.5" } });
    const applyBtn = within(drawer).getByRole("button", {
      name: "Apply Pose",
    });
    expect(applyBtn).toBeEnabled();
    expect(within(drawer).getByText("Ready")).toBeInTheDocument();
    expect(within(drawer).queryByText("Limit reached")).not.toBeInTheDocument();

    // Extreme shift reaches kinematic limits and disables Apply Pose
    fireEvent.change(xSlider, { target: { value: "4" } });
    expect(within(drawer).getByText("Limit reached")).toBeInTheDocument();
    expect(applyBtn).toBeDisabled();

    // Cancel remains enabled and restores the feasible commanded pose
    const cancelBtn = within(drawer).getByRole("button", { name: "Cancel" });
    expect(cancelBtn).toBeEnabled();
    await user.click(cancelBtn);

    expect(
      within(drawer).queryByRole("button", { name: "Apply Pose" })
    ).not.toBeInTheDocument();
    expect(within(drawer).queryByText("Limit reached")).not.toBeInTheDocument();
    expect(within(drawer).getByText("Ready")).toBeInTheDocument();

    // Switching to Hardware disconnects hubs and replaces control tabs with a Go to Setup gate
    const header = screen.getByRole("banner");
    const hardwareBtn = within(header).getByRole("button", {
      name: "Hardware",
    });
    await user.click(hardwareBtn);

    expect(
      await within(drawer).findByRole("heading", {
        name: "Hubs not connected",
      })
    ).toBeInTheDocument();
    expect(
      within(drawer).getByText("Connect both hubs to control the robot.")
    ).toBeInTheDocument();
    expect(
      within(drawer).getByRole("link", { name: "Go to Setup" })
    ).toHaveAttribute("href", "/setup");
    expect(
      within(drawer).queryByRole("button", { name: "Emergency Stop" })
    ).not.toBeInTheDocument();
    expect(
      within(drawer).queryByRole("group", { name: "Control mode" })
    ).not.toBeInTheDocument();
  });

  it("persists axes display toggle in URL search params and restores it on reload", async () => {
    const user = userEvent.setup();
    const { router } = renderApp("/?axes=true");

    const axesBtn = await screen.findByRole("button", { name: "Axes" });
    expect(axesBtn).toHaveAttribute("aria-pressed", "true");

    const nav = screen.getByRole("navigation", { name: "Primary navigation" });
    const navLinks = within(nav).getAllByRole("link");
    expect(navLinks.map((link) => link.getAttribute("href"))).toEqual([
      "/",
      "/setup",
      "/submodels",
      "/parts",
    ]);
    expect(within(nav).getByRole("link", { name: "Robot" })).toHaveAttribute(
      "aria-current",
      "page"
    );

    await user.click(axesBtn);
    expect(axesBtn).toHaveAttribute("aria-pressed", "false");
    expect(router.state.location.search).toEqual({});

    const orientationGroup = screen.getByRole("group", {
      name: "Robot orientation",
    });
    const uprightBtn = within(orientationGroup).getByRole("button", {
      name: "Upright",
    });
    const invertedBtn = within(orientationGroup).getByRole("button", {
      name: "Inverted",
    });

    expect(uprightBtn).toHaveAttribute("aria-pressed", "true");
    expect(invertedBtn).toHaveAttribute("aria-pressed", "false");

    await user.click(invertedBtn);
    expect(invertedBtn).toHaveAttribute("aria-pressed", "true");
    expect(router.state.location.search).toEqual({ orientation: "inverted" });

    await user.click(uprightBtn);
    expect(uprightBtn).toHaveAttribute("aria-pressed", "true");
    expect(router.state.location.search).toEqual({});
  });

  it("navigates to the root page when clicking the header branding", async () => {
    const user = userEvent.setup();
    const { router } = renderApp("/parts");

    expect(
      await screen.findByRole("heading", { name: "Parts" })
    ).toBeInTheDocument();

    const header = screen.getByRole("banner");
    const brandLink = within(header).getByRole("link", {
      name: "LEGO Quadruped",
    });
    expect(brandLink).toHaveAttribute("href", "/");

    await user.click(brandLink);

    expect(router.state.location.pathname).toBe("/");
    expect(
      await screen.findByRole("complementary", { name: "Controls" })
    ).toBeInTheDocument();
  });

  it("toggles an active sequence off when clicking its button again", async () => {
    const user = userEvent.setup();
    renderApp("/");

    const drawer = await screen.findByRole("complementary", {
      name: "Controls",
    });
    expect(await within(drawer).findByText("Ready")).toBeInTheDocument();

    const sequenceTab = within(drawer).getByRole("tab", { name: "Sequence" });
    await user.click(sequenceTab);

    const breathingBtn = within(drawer).getByRole("button", {
      name: "Breathing",
    });
    expect(breathingBtn).toHaveAttribute("aria-pressed", "false");

    await user.click(breathingBtn);
    await waitFor(() => {
      expect(breathingBtn).toHaveAttribute("aria-pressed", "true");
    });
    expect(
      within(drawer).getByRole("button", { name: "Stop" })
    ).toBeInTheDocument();

    await user.click(breathingBtn);
    await waitFor(
      () => {
        expect(breathingBtn).toHaveAttribute("aria-pressed", "false");
        expect(
          within(drawer).getByRole("button", { name: "Reset Pose" })
        ).toBeInTheDocument();
      },
      { timeout: 5000 }
    );
  });
});

describe("page titles", () => {
  it.each([
    ["/", "LEGO Quadruped"],
    ["/setup", "Setup | LEGO Quadruped"],
    ["/submodels", "Submodels | LEGO Quadruped"],
    ["/submodels/front-hub", "Front Hub | LEGO Quadruped"],
    ["/submodels/does-not-exist", "Submodel not found | LEGO Quadruped"],
    ["/parts", "Parts | LEGO Quadruped"],
    ["/parts/69779", "Technic Gear 20 Tooth | LEGO Quadruped"],
    ["/parts/does-not-exist", "Part not found | LEGO Quadruped"],
  ])("sets document title for %s", async (path, expectedTitle) => {
    renderApp(path);

    await waitFor(() => {
      expect(document.title).toBe(expectedTitle);
    });
  });

  it("resets document title to default when navigating back to the home page", async () => {
    const user = userEvent.setup();
    renderApp("/setup");

    await waitFor(() => {
      expect(document.title).toBe("Setup | LEGO Quadruped");
    });

    const nav = screen.getByRole("navigation", { name: "Primary navigation" });
    await user.click(within(nav).getByRole("link", { name: "Robot" }));

    await waitFor(() => {
      expect(document.title).toBe("LEGO Quadruped");
    });
  });
});
