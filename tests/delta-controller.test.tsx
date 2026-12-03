import { UpdateChecker } from "@pziel/pureui";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ToastProvider, useToast } from "@/components/ui/toast";
import {
  createDeltaUpdateController,
  type DeltaUpdateDeps,
  type UpdateProgress,
} from "@/lib/updater/delta-controller";
import { createPuredeckUpdateToastSink } from "@/lib/updater/update-toast-sink";
import { captureLog } from "./helpers/capture-log";

function progressBus() {
  const listeners = new Set<(p: UpdateProgress) => void>();
  return {
    listen: (onProgress: (p: UpdateProgress) => void) => {
      listeners.add(onProgress);
      return Promise.resolve(() => {
        listeners.delete(onProgress);
      });
    },
    emit: (p: UpdateProgress) => {
      for (const listener of listeners) {
        listener(p);
      }
    },
    size: () => listeners.size,
  };
}

function deps(overrides: Partial<DeltaUpdateDeps>): DeltaUpdateDeps {
  return {
    check: () => Promise.resolve({ version: "0.1.4" }),
    install: () => Promise.resolve(),
    relaunch: () => Promise.resolve(),
    listenProgress: progressBus().listen,
    ...overrides,
  };
}

function CheckerHarness({
  controller,
}: {
  controller: ReturnType<typeof createDeltaUpdateController>;
}) {
  const { show } = useToast();
  const sink = createPuredeckUpdateToastSink(show);
  return <UpdateChecker controller={controller} sink={sink} />;
}

function renderChecker(
  controller: ReturnType<typeof createDeltaUpdateController>,
) {
  return render(
    <ToastProvider>
      <CheckerHarness controller={controller} />
    </ToastProvider>,
  );
}

let capture: ReturnType<typeof captureLog>;

beforeEach(() => {
  capture = captureLog();
});

afterEach(() => {
  capture.restore();
});

function countLines(message: string): number {
  return capture.areaLines().filter((line) => line.message === message).length;
}

describe("delta update controller progress (AC-010)", () => {
  it("should report 25, 100 and 0 percent if progress is 50 of 200, 250 of 200 and 10 of unknown", async () => {
    const bus = progressBus();
    const controller = createDeltaUpdateController(
      deps({
        listenProgress: bus.listen,
        install: async () => {
          bus.emit({ downloaded: 50, total: 200 });
          bus.emit({ downloaded: 250, total: 200 });
          bus.emit({ downloaded: 10, total: null });
        },
      }),
    );

    const update = await controller.check();
    const seen: number[] = [];
    await update?.downloadAndInstall((pct) => seen.push(pct));

    expect(update?.version).toBe("0.1.4");
    expect(seen).toEqual([25, 100, 0]);
  });

  it("should leave no progress listener if install resolves or rejects", async () => {
    const bus = progressBus();
    let fail = false;
    const controller = createDeltaUpdateController(
      deps({
        listenProgress: bus.listen,
        install: async () => {
          bus.emit({ downloaded: 1, total: 2 });
          if (fail) {
            throw new Error("installer failed");
          }
        },
      }),
    );
    const seen: number[] = [];

    const update = await controller.check();
    await update?.downloadAndInstall((pct) => seen.push(pct));
    const afterResolve = bus.size();
    fail = true;
    await expect(
      update?.downloadAndInstall((pct) => seen.push(pct)),
    ).rejects.toThrow("installer failed");
    const afterReject = bus.size();

    expect(seen).toEqual([50, 50]);
    expect(afterResolve).toBe(0);
    expect(afterReject).toBe(0);
  });

  it("should show the download percent of a delta install in the update toast and hide Update now if the install reports progress", async () => {
    const bus = progressBus();
    const controller = createDeltaUpdateController(
      deps({
        listenProgress: bus.listen,
        install: () => {
          bus.emit({ downloaded: 30, total: 120 });
          return new Promise<void>(() => {});
        },
      }),
    );
    const user = userEvent.setup();
    renderChecker(controller);

    await user.click(
      await screen.findByRole("button", { name: /update now/i }),
    );

    expect(await screen.findByText(/25%/)).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /update now/i }),
    ).not.toBeInTheDocument();
  });
});

describe("delta update controller concurrency (AC-011)", () => {
  it("should reject the second install with update already in progress if one is still running", async () => {
    let release: () => void = () => {};
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const install = vi.fn(() => gate);
    const controller = createDeltaUpdateController(deps({ install }));
    const fromToast = await controller.check();
    const fromSettings = await controller.check();

    const first = fromToast?.downloadAndInstall(() => {});
    const second = fromSettings?.downloadAndInstall(() => {});

    await expect(second).rejects.toThrow("update already in progress");
    release();
    await first;
    expect(install).toHaveBeenCalledTimes(1);
    expect(
      capture.withPrefix("update: ").filter((line) => line.level === "warn"),
    ).toHaveLength(1);
  });
});

describe("delta update controller logging (AC-014)", () => {
  it("should write the check, update now and installing lines once each if an update is found and installed from the toast", async () => {
    const controller = createDeltaUpdateController(deps({}));
    const user = userEvent.setup();
    renderChecker(controller);

    await user.click(
      await screen.findByRole("button", { name: /update now/i }),
    );

    await waitFor(() => {
      expect(countLines("update: installing")).toBe(1);
    });
    expect(countLines("update: check available=true version=0.1.4")).toBe(1);
    expect(countLines("update: update now")).toBe(1);
    expect(countLines("update: failed")).toBe(0);
  });

  it("should write the failed line once and no installing line if the install from the toast rejects", async () => {
    const controller = createDeltaUpdateController(
      deps({
        install: () => Promise.reject(new Error("full download failed")),
      }),
    );
    const user = userEvent.setup();
    renderChecker(controller);

    await user.click(
      await screen.findByRole("button", { name: /update now/i }),
    );

    await waitFor(() => {
      expect(countLines("update: failed")).toBe(1);
    });
    expect(countLines("update: installing")).toBe(0);
  });

  it("should write check available=false once if no update is offered", async () => {
    const controller = createDeltaUpdateController(
      deps({ check: () => Promise.resolve(null) }),
    );

    const update = await controller.check();

    expect(update).toBeNull();
    expect(countLines("update: check available=false")).toBe(1);
  });

  it("should write one check failed error line and reject if the check fails", async () => {
    const controller = createDeltaUpdateController(
      deps({ check: () => Promise.reject(new Error("offline")) }),
    );

    await expect(controller.check()).rejects.toThrow("offline");

    const failed = capture.withPrefix("update: check failed");
    expect(failed).toHaveLength(1);
    expect(failed[0].level).toBe("error");
  });
});
