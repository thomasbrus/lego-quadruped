import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { renderApp } from "./render";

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

    expect(
      screen.queryByRole("button", { name: "Ortho" })
    ).not.toBeInTheDocument();

    const cameraMenuBtn = screen.getByRole("button", { name: "Camera" });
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
      await user.click(cameraMenuBtn);
      const btn = screen.getByRole("button", { name: view });
      expect(btn).toBeInTheDocument();
      expect(btn).toHaveAttribute("aria-keyshortcuts", key);
      expect(within(btn).getByText(key)).toBeInTheDocument();
      await user.click(btn);
      expect(
        screen.queryByRole("button", { name: view })
      ).not.toBeInTheDocument();
    }

    expect(screen.getByRole("button", { name: "Zoom in" })).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Zoom out" })
    ).toBeInTheDocument();
    const resetBtn = screen.getByRole("button", { name: "Reset camera" });
    expect(resetBtn).toBeInTheDocument();
    await user.click(resetBtn);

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
