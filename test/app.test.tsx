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
