import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { HubConnectionProgress } from "@/components/hubs/hub-telemetry";

import { renderApp } from "./render";

describe("SetupPage", () => {
  it("renders the /setup Calibration stepper and Hub cards and switches between Simulation and Hardware mode", async () => {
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
    const simulationBtn = within(modeGroup).getByRole("button", {
      name: "Simulation",
    });
    const hardwareBtn = within(modeGroup).getByRole("button", {
      name: "Hardware",
    });

    expect(simulationBtn).toHaveAttribute("aria-pressed", "true");
    expect(hardwareBtn).toHaveAttribute("aria-pressed", "false");

    // Stepper is always visible with Connect, Align Hips, Home Legs, and Zero IMU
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
    expect(
      within(stepper).getByRole("button", { name: /Zero IMU/ })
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
      within(header).getByRole("button", { name: "Emergency Stop" })
    ).toBeEnabled();
    expect(
      screen.getAllByRole("button", { name: "Emergency Stop" })
    ).toHaveLength(1);

    // Shutting down the remaining hub from the header drops count to 0/2
    await user.click(within(header).getByRole("button", { name: "Shut down" }));
    await waitFor(() => {
      expect(within(header).getByText("0/2")).toBeInTheDocument();
    });
    expect(
      within(header).queryByRole("button", { name: "Emergency Stop" })
    ).not.toBeInTheDocument();
    expect(
      within(header).queryByRole("button", { name: "Shut down" })
    ).not.toBeInTheDocument();

    // Switching to Hardware keeps hubs disconnected and jog controls disabled
    await user.click(hardwareBtn);
    expect(hardwareBtn).toHaveAttribute("aria-pressed", "true");
    expect(simulationBtn).toHaveAttribute("aria-pressed", "false");

    await waitFor(() => {
      expect(within(header).getByText("0/2")).toBeInTheDocument();
    });
    expect(
      screen.queryByRole("button", { name: "Emergency Stop" })
    ).not.toBeInTheDocument();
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

    // Home Legs shows Leg Homing controls and allows forgetting homing
    await user.click(
      within(stepper).getByRole("button", { name: /Home Legs/ })
    );
    expect(
      screen.getByRole("heading", { name: "Leg Homing" })
    ).toBeInTheDocument();
    expect(screen.queryByText("Upside down")).not.toBeInTheDocument();

    const forgetHomingBtn = screen.getByRole("button", {
      name: "Forget",
    });
    await waitFor(() => {
      expect(forgetHomingBtn).toBeEnabled();
    });

    await user.click(forgetHomingBtn);
    await waitFor(() => {
      expect(forgetHomingBtn).toBeDisabled();
    });

    // Navigating to / shows the simple unhomed gate linking back to /setup (no inline Home Legs button)
    const nav = screen.getByRole("navigation", { name: "Primary navigation" });
    await user.click(within(nav).getByRole("link", { name: "Robot" }));

    const drawer = await screen.findByRole("complementary", {
      name: "Controls",
    });
    expect(
      within(drawer).queryByRole("button", { name: "Emergency Stop" })
    ).not.toBeInTheDocument();
    expect(
      screen.getAllByRole("button", { name: "Emergency Stop" })
    ).toHaveLength(1);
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
        expect(screen.getByText("Ready")).toBeInTheDocument();
      },
      { timeout: 5000 }
    );

    // Next advances from Step 3 to optional Step 4 (Zero IMU)
    await user.click(screen.getByRole("button", { name: "Next" }));
    expect(
      screen.getByRole("heading", { name: "IMU Level" })
    ).toBeInTheDocument();
    expect(screen.getByText("Optional")).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Skip & Control Robot" })
    ).toHaveAttribute("href", "/");
    expect(
      screen.queryByRole("button", { name: "Reset" })
    ).not.toBeInTheDocument();

    const zeroImuBtn = screen.getByRole("button", { name: "Zero IMU" });
    await waitFor(() => {
      expect(zeroImuBtn).toBeEnabled();
    });
    await user.click(zeroImuBtn);

    await waitFor(
      () => {
        expect(screen.getByText("Zeroed")).toBeInTheDocument();
      },
      { timeout: 3000 }
    );
    expect(screen.getByRole("link", { name: "Control Robot" })).toHaveAttribute(
      "href",
      "/"
    );

    const resetImuBtn = screen.getByRole("button", { name: "Reset" });
    expect(resetImuBtn).toBeEnabled();

    await user.click(resetImuBtn);
    expect(screen.getByText("Optional")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Reset" })
    ).not.toBeInTheDocument();
  });

  it("shows per-hub ports with motor match checks on the Connect step and renders connection progress", async () => {
    const user = userEvent.setup();
    renderApp("/setup");

    const stepper = await screen.findByRole("navigation", {
      name: "Calibration",
    });

    await waitFor(() => {
      expect(
        within(screen.getByRole("banner")).getByText("2/2")
      ).toBeInTheDocument();
    });

    await user.click(within(stepper).getByRole("button", { name: /Connect/ }));

    const calibrationSection = screen.getByRole("region", {
      name: "Calibration",
    });
    // Both hubs are connected in simulation mode with 6 matching motors each (12 total)
    expect(
      within(calibrationSection).getAllByRole("img", {
        name: /Motor/i,
      })
    ).toHaveLength(12);
    expect(within(calibrationSection).getAllByText("Medium")).toHaveLength(4);
    expect(within(calibrationSection).getAllByText("Large")).toHaveLength(8);

    // Per-hub split button allows shutting down a single hub
    const morePowerButtons = within(calibrationSection).getAllByRole("button", {
      name: "More power options",
    });
    expect(morePowerButtons).toHaveLength(2);
    await user.click(morePowerButtons[0]!);
    await user.click(
      await screen.findByRole("menuitem", { name: "Shut down" })
    );
    await waitFor(() => {
      expect(
        within(screen.getByRole("banner")).getByText("1/2")
      ).toBeInTheDocument();
    });

    // HubConnectionProgress renders an accessible progressbar and percentage across phases
    const { rerender } = render(<HubConnectionProgress flashProgress={null} />);
    expect(
      screen.getByRole("progressbar", { name: "Connecting…" })
    ).toHaveAttribute("aria-valuenow", "15");
    expect(screen.getByText("15%")).toBeInTheDocument();

    rerender(
      <HubConnectionProgress
        flashProgress={{
          phase: "uploading",
          bytesSent: 500,
          totalBytes: 1000,
          percent: 50,
        }}
      />
    );
    expect(
      screen.getByRole("progressbar", { name: "Uploading runtime…" })
    ).toHaveAttribute("aria-valuenow", "68");
    expect(screen.getByText("68%")).toBeInTheDocument();
  });

  it("advances to Align Hips after connecting when hips are not centered and stays there after aligning", async () => {
    const user = userEvent.setup();
    renderApp("/setup");

    const header = await screen.findByRole("banner");
    await waitFor(() => {
      expect(within(header).getByText("2/2")).toBeInTheDocument();
    });
    expect(
      await screen.findByRole("heading", { name: "Leg Homing" })
    ).toBeInTheDocument();

    // Jog one hip away from neutral so Align Hips is incomplete
    const tiltOutBtn = screen.getAllByRole("button", { name: "Tilt out" })[0]!;
    await user.click(tiltOutBtn);
    expect(
      await screen.findByRole("heading", { name: "Hip Assembly" })
    ).toBeInTheDocument();

    // Disconnect both hubs so the wizard returns to Connect
    await user.click(within(header).getByRole("button", { name: "Shut down" }));
    await waitFor(() => {
      expect(within(header).getByText("0/2")).toBeInTheDocument();
    });
    expect(
      screen.getByRole("heading", { name: "Connect" })
    ).toBeInTheDocument();

    // Reconnect both hubs from the Connect step
    const calibrationSection = screen.getByRole("region", {
      name: "Calibration",
    });
    const connectButtons = within(calibrationSection).getAllByRole("button", {
      name: "Connect",
    });
    await user.click(connectButtons[0]!);
    await user.click(connectButtons[1]!);

    await waitFor(() => {
      expect(within(header).getByText("2/2")).toBeInTheDocument();
    });

    // Because a hip is off neutral, the wizard should land on Align Hips, not Home Legs
    const hipsHeading = await screen.findByRole("heading", {
      name: "Hip Assembly",
    });
    const hipsHeader = hipsHeading.parentElement?.parentElement;
    expect(hipsHeader).not.toBeNull();
    expect(within(hipsHeader!).queryByText("Ready")).not.toBeInTheDocument();

    // Aligning the hips should keep the user on Align Hips until they click Next
    await user.click(screen.getByRole("button", { name: "Align & Lock" }));
    await waitFor(() => {
      expect(within(hipsHeader!).getByText("Ready")).toBeInTheDocument();
    });
    expect(
      screen.getByRole("heading", { name: "Hip Assembly" })
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Next" }));
    expect(
      screen.getByRole("heading", { name: "Leg Homing" })
    ).toBeInTheDocument();
  });

  it("keeps hardware highlighted while holding calibration buttons or while Connect / IMU calibration is active", async () => {
    const user = userEvent.setup();
    renderApp("/setup");

    const stepper = await screen.findByRole("navigation", {
      name: "Calibration",
    });
    const calibrationSection = screen.getByRole("region", {
      name: "Calibration",
    });
    const header = screen.getByRole("banner");
    await waitFor(() => {
      expect(within(header).getByText("2/2")).toBeInTheDocument();
    });

    // Align Hips: holding down Release keeps Hip motors highlighted even after pointer leaves
    await user.click(
      within(stepper).getByRole("button", { name: /Align Hips/ })
    );
    const releaseBtn = within(calibrationSection).getByRole("button", {
      name: "Release",
    });
    fireEvent.mouseEnter(releaseBtn);
    expect(
      within(calibrationSection).getByText("Hip motors")
    ).toBeInTheDocument();
    fireEvent.pointerDown(releaseBtn);
    fireEvent.mouseLeave(releaseBtn);
    expect(
      within(calibrationSection).getByText("Hip motors")
    ).toBeInTheDocument();
    fireEvent.pointerUp(window);
    expect(
      within(calibrationSection).queryByText("Hip motors")
    ).not.toBeInTheDocument();

    // Zero IMU: hovering or running Zero IMU highlights both Hubs even after pointer leaves
    await user.click(within(stepper).getByRole("button", { name: /Zero IMU/ }));
    const zeroImuBtn = within(calibrationSection).getByRole("button", {
      name: "Zero IMU",
    });
    fireEvent.mouseEnter(zeroImuBtn);
    expect(within(calibrationSection).getByText("Hubs")).toBeInTheDocument();
    fireEvent.mouseLeave(zeroImuBtn);
    expect(
      within(calibrationSection).queryByText("Hubs")
    ).not.toBeInTheDocument();

    fireEvent.click(zeroImuBtn);
    expect(
      await within(calibrationSection).findByText("Hubs")
    ).toBeInTheDocument();
    await waitFor(
      () => {
        expect(screen.getByText("Zeroed")).toBeInTheDocument();
      },
      { timeout: 3000 }
    );
    expect(
      within(calibrationSection).queryByText("Hubs")
    ).not.toBeInTheDocument();

    // Hardware Connect: while the Web Bluetooth picker is open, the target hub stays highlighted
    let rejectPicker!: (reason?: unknown) => void;
    const requestDevice = vi.fn(
      () =>
        new Promise<never>((_resolve, reject) => {
          rejectPicker = reject;
        })
    );
    const originalBluetooth = Object.getOwnPropertyDescriptor(
      navigator,
      "bluetooth"
    );
    Object.defineProperty(navigator, "bluetooth", {
      configurable: true,
      value: { requestDevice },
    });

    try {
      const modeGroup = within(header).getByRole("group", { name: "Hub mode" });
      await user.click(
        within(modeGroup).getByRole("button", { name: "Hardware" })
      );
      await waitFor(() => {
        expect(within(header).getByText("0/2")).toBeInTheDocument();
      });

      const connectButtons = within(calibrationSection).getAllByRole("button", {
        name: "Connect",
      });
      const frontConnectBtn = connectButtons[0]!;
      fireEvent.click(frontConnectBtn);

      await waitFor(() => {
        expect(requestDevice).toHaveBeenCalledTimes(1);
      });
      // Pointer leaves the button when the native Bluetooth picker opens
      fireEvent.mouseLeave(frontConnectBtn);
      expect(
        within(calibrationSection).getByRole("button", {
          name: "Clear highlight",
        })
      ).toBeInTheDocument();
      expect(
        within(calibrationSection).getAllByText("Front Hub").length
      ).toBeGreaterThanOrEqual(2);

      // Cancelling the Bluetooth picker clears the active connecting highlight
      rejectPicker(new DOMException("User cancelled", "NotFoundError"));
      await waitFor(() => {
        expect(
          within(calibrationSection).queryByRole("button", {
            name: "Clear highlight",
          })
        ).not.toBeInTheDocument();
      });
    } finally {
      if (originalBluetooth) {
        Object.defineProperty(navigator, "bluetooth", originalBluetooth);
      } else {
        Reflect.deleteProperty(navigator, "bluetooth");
      }
    }
  });
});
