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
    expect(within(header).queryByText("Pose feasible")).not.toBeInTheDocument();
    expect(
      within(header).queryByRole("button", { name: "Controls" })
    ).not.toBeInTheDocument();

    const drawer = screen.getByRole("complementary", { name: "Controls" });
    expect(
      await within(drawer).findByText("Pose feasible")
    ).toBeInTheDocument();
    expect(
      within(drawer).getByRole("heading", { name: "Controls" })
    ).toBeInTheDocument();
    expect(
      within(drawer).getByRole("tab", { name: "Pose" })
    ).toBeInTheDocument();
    expect(
      within(drawer).getByRole("tab", { name: "Hubs" })
    ).toBeInTheDocument();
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

    // Hubs tab displays Front and Rear hubs with leg-grouped port telemetry
    await user.click(within(drawer).getByRole("tab", { name: "Hubs" }));
    expect(
      within(drawer).getByRole("heading", { name: "Front Hub" })
    ).toBeInTheDocument();
    expect(
      within(drawer).getByRole("heading", { name: "Rear Hub" })
    ).toBeInTheDocument();
    expect(within(drawer).getByText("Front Left")).toBeInTheDocument();
    expect(within(drawer).getByText("Front Right")).toBeInTheDocument();
    expect(within(drawer).getByText("Rear Left")).toBeInTheDocument();
    expect(within(drawer).getByText("Rear Right")).toBeInTheDocument();

    const viewport = screen.getByRole("main");
    const firstPortButton = within(drawer).getAllByRole("button", {
      name: /Hip.*Medium/i,
    })[0]!;
    expect(firstPortButton).toHaveAttribute("aria-pressed", "false");

    // Hovering a motor row does not trigger a highlight
    await user.hover(firstPortButton);
    expect(
      within(viewport).queryByRole("button", { name: "Clear highlight" })
    ).not.toBeInTheDocument();

    // Clicking selects the motor and shows a dismissible pill in the viewport
    await user.click(firstPortButton);
    expect(firstPortButton).toHaveAttribute("aria-pressed", "true");
    expect(
      within(viewport).getByText("Front Hub · Front Right Hip")
    ).toBeInTheDocument();

    // Switching back to Pose keeps the highlight active until cleared
    await user.click(within(drawer).getByRole("tab", { name: "Pose" }));
    expect(
      within(viewport).getByText("Front Hub · Front Right Hip")
    ).toBeInTheDocument();

    // Clearing via the viewport pill dismisses the highlight
    await user.click(
      within(viewport).getByRole("button", { name: "Clear highlight" })
    );
    expect(
      within(viewport).queryByRole("button", { name: "Clear highlight" })
    ).not.toBeInTheDocument();

    // Selecting a hub and pressing Escape clears the highlight
    await user.click(within(drawer).getByRole("tab", { name: "Hubs" }));
    const frontHubButton = within(drawer).getByRole("button", {
      name: /Front Hub/i,
    });
    await user.click(frontHubButton);
    expect(frontHubButton).toHaveAttribute("aria-pressed", "true");
    expect(within(viewport).getByText("Front Hub")).toBeInTheDocument();

    await user.keyboard("{Escape}");
    expect(frontHubButton).toHaveAttribute("aria-pressed", "false");
    expect(
      within(viewport).queryByRole("button", { name: "Clear highlight" })
    ).not.toBeInTheDocument();

    await user.click(within(drawer).getByRole("tab", { name: "Pose" }));

    // Removed tabs, hint, and redundant simulation badge
    expect(
      screen.queryByRole("tab", { name: "Single Leg" })
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("tab", { name: "Geometry" })
    ).not.toBeInTheDocument();
    expect(screen.queryByText(/Drag to orbit/i)).not.toBeInTheDocument();

    // Camera controls matching the submodel detail viewport
    const orthoBtn = screen.getByRole("button", { name: "Ortho" });
    expect(orthoBtn).toHaveAttribute("aria-pressed", "false");
    expect(orthoBtn).toHaveAttribute("aria-keyshortcuts", "0");

    const viewMenuBtn = screen.getByRole("button", { name: "View" });
    const views = [
      ["Front", "1"],
      ["Back", "2"],
      ["Left", "3"],
      ["Right", "4"],
      ["Top", "5"],
      ["Bottom", "6"],
    ] as const;

    for (const [view, key] of views) {
      await user.click(viewMenuBtn);
      const popover = screen.getByRole("dialog");
      const btn = within(popover).getByRole("button", { name: view });
      expect(btn).toBeInTheDocument();
      expect(btn).toHaveAttribute("aria-keyshortcuts", key);
      expect(within(btn).getByText(key)).toBeInTheDocument();
      await user.click(btn);
      expect(orthoBtn).toHaveAttribute("aria-pressed", "true");
    }

    await user.click(orthoBtn);
    expect(orthoBtn).toHaveAttribute("aria-pressed", "false");

    // Pressing 0 toggles orthographic projection
    await user.keyboard("0");
    expect(orthoBtn).toHaveAttribute("aria-pressed", "true");
    await user.keyboard("0");
    expect(orthoBtn).toHaveAttribute("aria-pressed", "false");

    // Pressing 1-6 triggers the corresponding camera view
    for (const [, key] of views) {
      if (orthoBtn.getAttribute("aria-pressed") === "true") {
        await user.click(orthoBtn);
      }
      expect(orthoBtn).toHaveAttribute("aria-pressed", "false");
      await user.keyboard(key);
      expect(orthoBtn).toHaveAttribute("aria-pressed", "true");
    }

    await user.click(orthoBtn);
    expect(orthoBtn).toHaveAttribute("aria-pressed", "false");

    expect(screen.getByRole("button", { name: "Zoom in" })).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Zoom out" })
    ).toBeInTheDocument();
    const resetBtn = screen.getByRole("button", { name: "Reset camera" });
    await user.click(resetBtn);
    expect(orthoBtn).toHaveAttribute("aria-pressed", "false");

    // Axes toggle
    const axesBtn = screen.getByRole("button", { name: "Axes" });
    expect(axesBtn).toHaveAttribute("aria-pressed", "true");
    await user.click(axesBtn);
    expect(axesBtn).toHaveAttribute("aria-pressed", "false");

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
    expect(within(drawer).getByText("Pose feasible")).toBeInTheDocument();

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
    expect(within(drawer).getByText("Pose feasible")).toBeInTheDocument();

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
      within(drawer).queryByRole("tab", { name: "Pose" })
    ).not.toBeInTheDocument();
    expect(
      within(drawer).queryByRole("tab", { name: "Hubs" })
    ).not.toBeInTheDocument();
  });

  it("persists axes display toggle in URL search params and restores it on reload", async () => {
    const user = userEvent.setup();
    const { router } = renderApp("/?axes=false");

    const axesBtn = await screen.findByRole("button", { name: "Axes" });
    expect(axesBtn).toHaveAttribute("aria-pressed", "false");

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
    expect(axesBtn).toHaveAttribute("aria-pressed", "true");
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
});

describe("PartsPage", () => {
  it("renders the /parts catalog with all modeled parts and display toggles", async () => {
    const user = userEvent.setup();
    renderApp("/parts");

    expect(
      await screen.findByRole("heading", { name: "Parts" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Technic Gear 20 Tooth" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Technic Gear 12 Tooth" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Large Angular Motor" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Medium Angular Motor" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "SPIKE Prime Hub" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Robot Inventor Hub" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "60 Tooth Turntable Top" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "60 Tooth Turntable Base" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Worm Screw 6L" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Worm Screw 6L Slider Block" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Technic Axle 4L" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Technic Axle 3L" })
    ).toBeInTheDocument();

    const gearLink = screen.getByRole("link", { name: "#69779" });
    expect(gearLink).toHaveAttribute(
      "href",
      "https://www.bricklink.com/v2/catalog/catalogitem.page?P=69779"
    );
    expect(screen.queryByText("Gear")).not.toBeInTheDocument();

    const axesBtn = screen.getByRole("button", { name: "Axes" });
    expect(axesBtn).toHaveAttribute("aria-pressed", "true");
    await user.click(axesBtn);
    expect(axesBtn).toHaveAttribute("aria-pressed", "false");

    expect(
      screen.queryByRole("button", { name: /^Grid:/ })
    ).not.toBeInTheDocument();

    expect(
      screen.getAllByRole("button", { name: "Zoom in" }).length
    ).toBeGreaterThan(0);
    expect(
      screen.getAllByRole("button", { name: "Zoom out" }).length
    ).toBeGreaterThan(0);
    expect(
      screen.getAllByRole("button", { name: "Reset camera" }).length
    ).toBeGreaterThan(0);

    expect(
      screen.queryByRole("button", { name: "Auto-rotate" })
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "1-stud grid" })
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "View" })
    ).not.toBeInTheDocument();
  });

  it("navigates to a standalone part page with view controls and submodel usage when clicking a part", async () => {
    const user = userEvent.setup();
    renderApp("/parts");

    const gearLink = await screen.findByRole("link", {
      name: "Technic Gear 20 Tooth",
    });
    await user.click(gearLink);

    expect(
      await screen.findByRole("heading", { name: "Technic Gear 20 Tooth" })
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "All parts" })).toHaveAttribute(
      "href",
      "/parts"
    );
    expect(screen.getByRole("link", { name: "#69779" })).toHaveAttribute(
      "href",
      "https://www.bricklink.com/v2/catalog/catalogitem.page?P=69779"
    );
    expect(screen.getByText("Gear")).toBeInTheDocument();
    expect(screen.getByText("20T")).toBeInTheDocument();
    expect(screen.getByText("2.5 studs (20 mm)")).toBeInTheDocument();

    const submodelsTable = screen.getByRole("table");
    expect(
      within(submodelsTable).getByRole("columnheader", { name: "Submodel" })
    ).toBeInTheDocument();
    expect(
      within(submodelsTable).getByRole("columnheader", { name: "Used in" })
    ).toBeInTheDocument();
    expect(
      within(submodelsTable).getByRole("columnheader", { name: "Qty" })
    ).toBeInTheDocument();
    expect(
      within(submodelsTable).getByRole("link", { name: "Medium Motor" })
    ).toHaveAttribute("href", "/submodels/medium-motor");
    expect(
      within(submodelsTable).getByText("Chassis (4×)")
    ).toBeInTheDocument();
    expect(screen.getByText("1 submodel")).toBeInTheDocument();

    const orthoBtn = screen.getByRole("button", { name: "Ortho" });
    expect(orthoBtn).toHaveAttribute("aria-pressed", "false");

    const viewMenuBtn = screen.getByRole("button", { name: "View" });
    await user.click(viewMenuBtn);
    await user.click(screen.getByRole("button", { name: "Front" }));
    expect(orthoBtn).toHaveAttribute("aria-pressed", "true");

    const resetBtn = screen.getByRole("button", { name: "Reset camera" });
    await user.click(resetBtn);
    expect(orthoBtn).toHaveAttribute("aria-pressed", "false");

    const axesBtn = screen.getByRole("button", { name: "Axes" });
    expect(axesBtn).toHaveAttribute("aria-pressed", "true");
    await user.click(axesBtn);
    expect(axesBtn).toHaveAttribute("aria-pressed", "false");
  });

  it("renders a not-found state for unknown part IDs", async () => {
    renderApp("/parts/does-not-exist");

    expect(
      await screen.findByRole("heading", { name: "Part not found" })
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "All parts" })).toHaveAttribute(
      "href",
      "/parts"
    );
  });

  it("persists display toggles in URL search params on part detail pages", async () => {
    const user = userEvent.setup();
    const { router } = renderApp("/parts/69779?axes=false");

    expect(
      await screen.findByRole("heading", { name: "Technic Gear 20 Tooth" })
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Axes" })).toHaveAttribute(
      "aria-pressed",
      "false"
    );

    await user.click(screen.getByRole("button", { name: "Axes" }));

    expect(router.state.location.search).toEqual({});
  });
});

describe("SubmodelsPage", () => {
  it("renders the /submodels page with catalog entries and display toggles", async () => {
    const user = userEvent.setup();
    renderApp("/submodels");

    expect(
      await screen.findByRole("heading", { name: "Submodels" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Front Hub" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Rear Hub" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Medium Motor" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Large Motors Middle" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Large Motors End" })
    ).toBeInTheDocument();
    expect(screen.queryByText("Robot Inventor Hub")).not.toBeInTheDocument();
    expect(screen.queryByText("SPIKE Prime Hub")).not.toBeInTheDocument();
    expect(screen.queryByText("Medium Angular Motor")).not.toBeInTheDocument();
    expect(
      screen.queryByText("4 × Large Angular Motor")
    ).not.toBeInTheDocument();
    expect(
      screen.queryByText("2 × Large Angular Motor")
    ).not.toBeInTheDocument();

    const frontHubLink = screen.getByRole("link", { name: /Front Hub/i });
    expect(within(frontHubLink).getByText("Parts")).toBeInTheDocument();
    expect(within(frontHubLink).getByText("3")).toBeInTheDocument();
    expect(within(frontHubLink).getByText("Chassis (1×)")).toBeInTheDocument();
    expect(
      within(frontHubLink).getByText("11 × 6 × 13 studs")
    ).toBeInTheDocument();

    const hipLink = screen.getByRole("link", { name: /Hip/i });
    expect(within(hipLink).getByText("4")).toBeInTheDocument();
    expect(within(hipLink).getByText("Legs (4×)")).toBeInTheDocument();

    expect(
      screen.queryByRole("button", { name: "Frame" })
    ).not.toBeInTheDocument();

    const axesBtn = screen.getByRole("button", { name: "Axes" });
    expect(axesBtn).toHaveAttribute("aria-pressed", "true");
    await user.click(axesBtn);
    expect(axesBtn).toHaveAttribute("aria-pressed", "false");

    expect(
      screen.queryByRole("button", { name: /^Grid:/ })
    ).not.toBeInTheDocument();

    expect(
      screen.getAllByRole("button", { name: "Zoom in" }).length
    ).toBeGreaterThan(0);
    expect(
      screen.getAllByRole("button", { name: "Zoom out" }).length
    ).toBeGreaterThan(0);
    expect(
      screen.getAllByRole("button", { name: "Reset camera" }).length
    ).toBeGreaterThan(0);

    expect(
      screen.queryByRole("button", { name: "Auto-rotate" })
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "1-stud grid" })
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "View" })
    ).not.toBeInTheDocument();
  });

  it("navigates to a standalone submodel page with a directional view popover menu when clicking a submodel", async () => {
    const user = userEvent.setup();
    renderApp("/submodels");

    const frontHubLink = await screen.findByRole("link", {
      name: /Front Hub/i,
    });
    await user.click(frontHubLink);

    expect(
      await screen.findByRole("heading", { name: "Front Hub" })
    ).toBeInTheDocument();
    expect(screen.getByText("Chassis (1×)")).toBeInTheDocument();
    expect(screen.getByText("11 × 6 × 13 studs")).toBeInTheDocument();

    const partsTable = screen.getByRole("table");
    expect(
      within(partsTable).getByRole("columnheader", { name: "Part" })
    ).toBeInTheDocument();
    expect(
      within(partsTable).getByRole("columnheader", { name: "Category" })
    ).toBeInTheDocument();
    expect(
      within(partsTable).getByRole("columnheader", { name: "Part #" })
    ).toBeInTheDocument();
    expect(
      within(partsTable).getByRole("columnheader", { name: "Qty" })
    ).toBeInTheDocument();
    expect(
      within(partsTable).getByRole("link", { name: "Robot Inventor Hub" })
    ).toHaveAttribute("href", "/parts/51515");
    expect(
      within(partsTable).getByRole("link", {
        name: "Technic Frame 5 × 11 Open Center",
      })
    ).toHaveAttribute("href", "/parts/64178");
    expect(
      within(partsTable).getByRole("link", { name: "#64178" })
    ).toHaveAttribute(
      "href",
      "https://www.bricklink.com/v2/catalog/catalogitem.page?P=64178&C=86#T=C&C=86"
    );
    expect(screen.getByText("3 total")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "All submodels" })).toHaveAttribute(
      "href",
      "/submodels"
    );

    const orthoBtn = screen.getByRole("button", { name: "Ortho" });
    expect(orthoBtn).toHaveAttribute("aria-pressed", "false");
    expect(orthoBtn).toHaveAttribute("aria-keyshortcuts", "0");

    const viewMenuBtn = screen.getByRole("button", { name: "View" });
    expect(
      screen.queryByRole("button", { name: "Front" })
    ).not.toBeInTheDocument();

    const submodelViews = [
      ["Front", "1"],
      ["Back", "2"],
      ["Left", "3"],
      ["Right", "4"],
      ["Top", "5"],
      ["Bottom", "6"],
    ] as const;

    for (const [view, key] of submodelViews) {
      await user.click(viewMenuBtn);
      const btn = screen.getByRole("button", { name: view });
      expect(btn).toBeInTheDocument();
      expect(btn).toHaveAttribute("aria-keyshortcuts", key);
      expect(within(btn).getByText(key)).toBeInTheDocument();
      await user.click(btn);
      expect(orthoBtn).toHaveAttribute("aria-pressed", "true");
      expect(
        screen.queryByRole("button", { name: view })
      ).not.toBeInTheDocument();
    }

    await user.click(orthoBtn);
    expect(orthoBtn).toHaveAttribute("aria-pressed", "false");
    await user.keyboard("3");
    expect(orthoBtn).toHaveAttribute("aria-pressed", "true");
    await user.keyboard("0");
    expect(orthoBtn).toHaveAttribute("aria-pressed", "false");
    await user.click(orthoBtn);
    expect(orthoBtn).toHaveAttribute("aria-pressed", "true");

    expect(screen.getByRole("button", { name: "Zoom in" })).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Zoom out" })
    ).toBeInTheDocument();
    const resetBtn = screen.getByRole("button", { name: "Reset camera" });
    expect(resetBtn).toBeInTheDocument();
    await user.click(resetBtn);
    expect(orthoBtn).toHaveAttribute("aria-pressed", "false");

    expect(
      screen.queryByRole("button", { name: "Frame" })
    ).not.toBeInTheDocument();

    const axesBtn = screen.getByRole("button", { name: "Axes" });
    expect(axesBtn).toHaveAttribute("aria-pressed", "true");
    await user.click(axesBtn);
    expect(axesBtn).toHaveAttribute("aria-pressed", "false");
  });

  it("renders a not-found state for unknown submodel IDs", async () => {
    renderApp("/submodels/does-not-exist");

    expect(
      await screen.findByRole("heading", { name: "Submodel not found" })
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "All submodels" })).toHaveAttribute(
      "href",
      "/submodels"
    );
  });

  it("persists display toggles in URL search params and restores them on reload", async () => {
    const user = userEvent.setup();
    const { router } = renderApp("/submodels/medium-motor?axes=false");

    expect(
      await screen.findByRole("heading", { name: "Medium Motor" })
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Axes" })).toHaveAttribute(
      "aria-pressed",
      "false"
    );

    await user.click(screen.getByRole("button", { name: "Axes" }));

    expect(router.state.location.search).toEqual({});
  });
});

describe("SetupPage", () => {
  it("renders the /setup Calibration stepper and Hub cards and switches between Simulated and Hardware mode", async () => {
    const user = userEvent.setup();
    renderApp("/setup");

    expect(
      await screen.findByRole("heading", { name: "Setup" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Calibration" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Front Hub" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Rear Hub" })
    ).toBeInTheDocument();

    const header = screen.getByRole("banner");
    const modeGroup = within(header).getByRole("group", { name: "Hub mode" });
    const simulatedBtn = within(modeGroup).getByRole("button", {
      name: "Simulated",
    });
    const hardwareBtn = within(modeGroup).getByRole("button", {
      name: "Hardware",
    });

    expect(simulatedBtn).toHaveAttribute("aria-pressed", "true");
    expect(hardwareBtn).toHaveAttribute("aria-pressed", "false");

    // Stepper is always visible with Connect, Align Hips, and Home Legs
    const stepper = screen.getByRole("navigation", { name: "Calibration" });
    expect(
      within(stepper).getByRole("button", { name: /Connect/ })
    ).toBeInTheDocument();
    expect(
      within(stepper).getByRole("button", { name: /Align Hips/ })
    ).toBeInTheDocument();
    expect(
      within(stepper).getByRole("button", { name: /Home Legs/ })
    ).toBeInTheDocument();

    await waitFor(() => {
      expect(within(header).getByText("2/2")).toBeInTheDocument();
    });

    expect(screen.getAllByRole("button", { name: "Inward" })[0]).toBeEnabled();
    expect(screen.getAllByRole("button", { name: "Outward" })[0]).toBeEnabled();
    expect(screen.getAllByRole("button", { name: "Tilt in" })[0]).toBeEnabled();
    expect(
      screen.getAllByRole("button", { name: "Tilt out" })[0]
    ).toBeEnabled();

    // Disconnecting one hub updates header count to 1/2
    await user.click(screen.getAllByRole("button", { name: "Disconnect" })[0]!);
    await waitFor(() => {
      expect(within(header).getByText("1/2")).toBeInTheDocument();
    });
    expect(
      screen.getByRole("button", { name: "Emergency Stop" })
    ).toBeEnabled();

    // Switching to Hardware disconnects simulated hubs
    await user.click(hardwareBtn);
    expect(hardwareBtn).toHaveAttribute("aria-pressed", "true");
    expect(simulatedBtn).toHaveAttribute("aria-pressed", "false");

    await waitFor(() => {
      expect(within(header).getByText("0/2")).toBeInTheDocument();
    });
    expect(
      screen.getByRole("button", { name: "Emergency Stop" })
    ).toBeDisabled();
    expect(
      screen.getAllByRole("button", { name: "Outward" })[0]
    ).toBeDisabled();
    expect(
      screen.getAllByRole("button", { name: "Tilt out" })[0]
    ).toBeDisabled();
  });

  it("supports upside-down calibration steps on /setup and links back from the / unhomed gate", async () => {
    const user = userEvent.setup();
    renderApp("/setup");

    const stepper = await screen.findByRole("navigation", {
      name: "Calibration",
    });

    // Align Hips shows Hip Assembly controls without a redundant upside-down badge
    await user.click(
      within(stepper).getByRole("button", { name: /Align Hips/ })
    );
    expect(
      screen.getByRole("heading", { name: "Hip Assembly" })
    ).toBeInTheDocument();
    expect(screen.queryByText("Upside down")).not.toBeInTheDocument();

    // Home Legs shows Leg Homing controls and allows resetting homing
    await user.click(
      within(stepper).getByRole("button", { name: /Home Legs/ })
    );
    expect(
      screen.getByRole("heading", { name: "Leg Homing" })
    ).toBeInTheDocument();
    expect(screen.queryByText("Upside down")).not.toBeInTheDocument();

    const resetHomingBtn = screen.getByRole("button", {
      name: "Reset",
    });
    await waitFor(() => {
      expect(resetHomingBtn).toBeEnabled();
    });

    await user.click(resetHomingBtn);
    await waitFor(() => {
      expect(resetHomingBtn).toBeDisabled();
    });

    // Navigating to / shows the simple unhomed gate linking back to /setup (no inline Home Legs button)
    const nav = screen.getByRole("navigation", { name: "Primary navigation" });
    await user.click(within(nav).getByRole("link", { name: "Robot" }));

    const drawer = await screen.findByRole("complementary", {
      name: "Controls",
    });
    expect(
      within(drawer).getByRole("heading", { name: "Legs not homed" })
    ).toBeInTheDocument();
    expect(
      within(drawer).queryByRole("button", { name: "Home Legs" })
    ).not.toBeInTheDocument();

    const goToSetupLink = within(drawer).getByRole("link", {
      name: "Go to Setup",
    });
    expect(goToSetupLink).toHaveAttribute("href", "/setup");

    // Following Go to Setup returns to /setup where homing completes cleanly
    await user.click(goToSetupLink);
    expect(
      await screen.findByRole("heading", { name: "Leg Homing" })
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Home Legs" }));
    await waitFor(
      () => {
        expect(
          screen.getByRole("link", { name: "Control Robot" })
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
