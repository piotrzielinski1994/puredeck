import { describe, expect, it, vi } from "vitest";
import { createUpdateControllerForEnv } from "@/lib/updater/update-controller-for-env";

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
