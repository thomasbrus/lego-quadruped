import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { renderApp } from "./render";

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

    expect(
      screen.queryByRole("button", { name: "Ortho" })
    ).not.toBeInTheDocument();

    const cameraMenuBtn = screen.getByRole("button", { name: "Camera" });
    await user.click(cameraMenuBtn);
    await user.click(screen.getByRole("button", { name: "Front" }));
    expect(
      screen.queryByRole("button", { name: "Front" })
    ).not.toBeInTheDocument();

    const resetBtn = screen.getByRole("button", { name: "Reset camera" });
    await user.click(resetBtn);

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
