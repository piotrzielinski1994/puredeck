import {
  createSonnerUpdateToastSink,
  Toaster,
  UpdateChecker,
  type UpdateController,
  type UpdateInfo,
} from "@pziel/pureui";
import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toast } from "sonner";
import { afterEach, describe, expect, it, vi } from "vitest";

type UpdateInfoOverrides = Partial<UpdateInfo>;

function fakeUpdateInfo(overrides: UpdateInfoOverrides = {}): UpdateInfo {
  return {
    version: "v0.2.0",
    downloadAndInstall: () => Promise.resolve(),
    relaunch: () => Promise.resolve(),
    ...overrides,
  };
}

function controllerWith(info: UpdateInfo | null): UpdateController {
  return { check: () => Promise.resolve(info) };
}

function renderChecker(controller: UpdateController) {
  return render(
    <>
      <UpdateChecker
        controller={controller}
        sink={createSonnerUpdateToastSink(toast)}
      />
      <Toaster />
    </>,
  );
}

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("puredeck update toast sink parity", () => {
  it("should show an update toast with the version and an Update now button if an update is available", async () => {
    renderChecker(controllerWith(fakeUpdateInfo({ version: "v0.2.0" })));

    expect(await screen.findByText(/v0\.2\.0/)).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /update now/i }),
    ).toBeInTheDocument();
  });

  it("should download+install then relaunch if Update now is clicked", async () => {
    const relaunch = vi.fn(() => Promise.resolve());
    const downloadAndInstall = vi.fn((onProgress: (pct: number) => void) => {
      onProgress(50);
      return Promise.resolve();
    });
    const controller = controllerWith(
      fakeUpdateInfo({ downloadAndInstall, relaunch }),
    );

    const user = userEvent.setup();
    renderChecker(controller);

    const button = await screen.findByRole("button", { name: /update now/i });
    await user.click(button);

    await waitFor(() => {
      expect(downloadAndInstall).toHaveBeenCalledTimes(1);
    });
    await waitFor(() => {
      expect(relaunch).toHaveBeenCalledTimes(1);
    });
  });

  it("should replace the Update now button with progress if download starts", async () => {
    const downloadAndInstall = vi.fn((onProgress: (pct: number) => void) => {
      onProgress(50);
      return new Promise<void>(() => {});
    });
    const controller = controllerWith(fakeUpdateInfo({ downloadAndInstall }));

    const user = userEvent.setup();
    renderChecker(controller);

    await user.click(
      await screen.findByRole("button", { name: /update now/i }),
    );

    expect(await screen.findByText(/50%/)).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /update now/i }),
    ).not.toBeInTheDocument();
  });

  it("should keep the update toast past the 4000ms auto-dismiss if an update is available", async () => {
    vi.useFakeTimers();
    renderChecker(controllerWith(fakeUpdateInfo({ version: "v0.2.0" })));

    await act(async () => {
      await vi.advanceTimersByTimeAsync(10);
    });
    expect(screen.getByText(/v0\.2\.0/)).toBeInTheDocument();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(10000);
    });

    expect(screen.getByText(/v0\.2\.0/)).toBeInTheDocument();
  });
});
