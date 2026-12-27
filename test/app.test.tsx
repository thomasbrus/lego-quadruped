import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { renderApp } from "./render";

describe("HomePage", () => {
  it("renders the cockpit header and switches between control tabs", async () => {
    const user = userEvent.setup();
    renderApp("/");

    expect(
      await screen.findByRole("heading", { name: "LEGO Quadruped" })
    ).toBeInTheDocument();
    expect(screen.getByText("All legs reachable")).toBeInTheDocument();

    await user.click(screen.getByRole("tab", { name: "Single Leg" }));
    expect(screen.getByText("Foot World Target")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Joint Jog (FK)" }));
    expect(screen.getByText("Direct Joint Control")).toBeInTheDocument();

    await user.click(screen.getByRole("tab", { name: "Geometry" }));
    expect(screen.getByText("Leg Mechanism")).toBeInTheDocument();
    expect(screen.getByText("Drive Ratios")).toBeInTheDocument();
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
    expect(screen.getAllByText("13 × 11 × 6 studs")).toHaveLength(2);
    expect(screen.getByText("13 × 7 × 5 studs")).toBeInTheDocument();
    expect(screen.getByText("Robot Inventor Hub")).toBeInTheDocument();
    expect(screen.getByText("SPIKE Prime Hub")).toBeInTheDocument();
    expect(screen.getByText("Medium Angular Motor")).toBeInTheDocument();

    const frameBtn = screen.getByRole("button", { name: "Frame" });
    expect(frameBtn).toHaveAttribute("aria-pressed", "true");
    await user.click(frameBtn);
    expect(frameBtn).toHaveAttribute("aria-pressed", "false");

    const axesBtn = screen.getByRole("button", { name: "Axes" });
    expect(axesBtn).toHaveAttribute("aria-pressed", "true");
    await user.click(axesBtn);
    expect(axesBtn).toHaveAttribute("aria-pressed", "false");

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
  });
});
