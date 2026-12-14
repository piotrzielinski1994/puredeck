import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createUpdateControllerForEnv } from "@/lib/updater/update-controller-for-env";
import { captureLog } from "./helpers/capture-log";

const host = vi.hoisted(() => ({ tauri: false }));
const invoke = vi.hoisted(() =>
  vi.fn(async (_command: string) => ({ version: "0.1.4" })),
);

vi.mock("@tauri-apps/api/core", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@tauri-apps/api/core")>()),
  isTauri: () => host.tauri,
  invoke,
}));

vi.mock("@tauri-apps/api/event", () => ({
  listen: vi.fn(async () => () => {}),
}));

vi.mock("@tauri-apps/plugin-process", () => ({
  relaunch: vi.fn(async () => {}),
}));

function updateCommands(): string[] {
  return invoke.mock.calls
    .map((call) => String(call[0]))
    .filter((command) => command.includes("update"));
}

describe("update controller for env (AC-012, AC-013)", () => {
  it("should use the noop controller and invoke no update command if there is no Tauri host", async () => {
    host.tauri = false;
    invoke.mockClear();
    const controller = createUpdateControllerForEnv();

    const update = await controller.check();

    expect(update).toBeNull();
    expect(updateCommands()).toEqual([]);
  });

  it.each(["android", "ios"])(
    "should use the noop controller and invoke no update command if the Tauri host is %s",
    async (platform) => {
      host.tauri = true;
      invoke.mockClear();
      const controller = createUpdateControllerForEnv(platform);

      const update = await controller.check();

      expect(update).toBeNull();
      expect(updateCommands()).toEqual([]);
    },
  );

  it("should offer the update the backend reports if the Tauri host is windows", async () => {
    host.tauri = true;
    invoke.mockClear();
    const controller = createUpdateControllerForEnv("windows");

    const update = await controller.check();

    expect(update?.version).toBe("0.1.4");
  });
});

describe("update controller for env logging", () => {
  let capture: ReturnType<typeof captureLog>;

  beforeEach(() => {
    capture = captureLog();
    host.tauri = true;
    invoke.mockClear();
  });

  afterEach(() => {
    capture.restore();
  });

  it("should write update: check, install start and install done lines if the update installs", async () => {
    const controller = createUpdateControllerForEnv("windows");

    const update = await controller.check();
    await update?.downloadAndInstall(() => {});

    expect(capture.withPrefix("update: ").map((line) => line.message)).toEqual([
      "update: check available=true version=0.1.4",
      "update: install start version=0.1.4",
      "update: install done version=0.1.4",
    ]);
  });

  it("should write one update: install failed error line if the install rejects", async () => {
    invoke.mockImplementation(async (command: string) => {
      if (command === "update_install") {
        throw new Error("disk full");
      }
      return { version: "0.1.4" };
    });
    const controller = createUpdateControllerForEnv("windows");

    const update = await controller.check();
    await expect(update?.downloadAndInstall(() => {})).rejects.toThrow(
      "disk full",
    );

    const failed = capture.withPrefix("update: install failed");
    expect(failed).toEqual([
      {
        level: "error",
        message: 'update: install failed version=0.1.4 error="disk full"',
      },
    ]);
  });
});
