import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { renderApp } from "./render";

describe("HomePage", () => {
  it("renders the app heading", async () => {
    renderApp("/");

    expect(
      await screen.findByRole("heading", { name: "LEGO Quadruped" })
    ).toBeInTheDocument();
  });
});
