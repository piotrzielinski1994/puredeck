import { readFileSync } from "node:fs";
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
  // TC-011, AC-011, AC-012 - behavior + side-effect-contract: no host -> noop controller, no update command, one noop pick line.
  it("should use the noop controller, invoke no update command and write the no_tauri_host pick line if there is no Tauri host", async () => {
    host.tauri = false;
    invoke.mockClear();
    const capture = captureLog();
    try {
      const controller = createUpdateControllerForEnv();

      const update = await controller.check();

      expect(update).toBeNull();
      expect(updateCommands()).toEqual([]);
      expect(capture.withPrefix("update: ")).toEqual([
        {
          level: "info",
          message: "update: controller=noop reason=no_tauri_host",
        },
      ]);
    } finally {
      capture.restore();
    }
  });

  // TC-012, AC-011, AC-012 - behavior + side-effect-contract: mobile host -> noop controller, no update command, one mobile pick line.
  it.each(["android", "ios"])(
    "should use the noop controller, invoke no update command and write the mobile pick line if the Tauri host is %s",
    async (platform) => {
      host.tauri = true;
      invoke.mockClear();
      const capture = captureLog();
      try {
        const controller = createUpdateControllerForEnv(platform);

        const update = await controller.check();

        expect(update).toBeNull();
        expect(updateCommands()).toEqual([]);
        expect(capture.withPrefix("update: ")).toEqual([
          {
            level: "info",
            message: `update: controller=noop reason=mobile platform=${platform}`,
          },
        ]);
      } finally {
        capture.restore();
      }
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

  // TC-013, AC-011, AC-012 - side-effect-contract: the delta pick line, then the unchanged update: lines.
  it("should write the update: delta pick line, then check, install start and install done lines if the update installs", async () => {
    const controller = createUpdateControllerForEnv("windows");

    const update = await controller.check();
    await update?.downloadAndInstall(() => {});

    expect(capture.withPrefix("update: ").map((line) => line.message)).toEqual([
      "update: controller=delta",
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

describe("update controller for env source (R13 AC-010)", () => {
  // TC-010, AC-010 - structure: the app module is one createTauriUpdateController call, none of the old glue.
  it("should hold one createTauriUpdateController call and none of the old update glue if pureui owns the controller", () => {
    const source = readFileSync(
      "src/lib/updater/update-controller-for-env.ts",
      "utf8",
    );

    expect(source.match(/createTauriUpdateController\(/g) ?? []).toHaveLength(
      1,
    );
    expect(source).not.toMatch(
      /createDeltaUpdateController|createNoopUpdateController|update_check|update_install|update-progress|logUpdate|MOBILE_PLATFORM|isTauri\(\)/,
    );
  });
});
