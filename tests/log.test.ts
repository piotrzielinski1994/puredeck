import { invoke } from "@tauri-apps/api/core";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { log, logError } from "@/lib/logging/log";
import { captureLog } from "./helpers/capture-log";

vi.mock("@tauri-apps/api/core", () => ({
  invoke: vi.fn(),
  isTauri: () => false,
}));

const mockedInvoke = vi.mocked(invoke);
const hostWindow = window as unknown as Record<string, unknown>;

function enterTauriHost() {
  hostWindow.__TAURI_INTERNALS__ = {};
}

beforeEach(() => {
  mockedInvoke.mockReset();
});

afterEach(() => {
  delete hostWindow.__TAURI_INTERNALS__;
  vi.restoreAllMocks();
});

describe("log facade in a Tauri host (AC-001 / TC-001)", () => {
  it("should send each level and message through the log_message bridge if a Tauri host is present", async () => {
    enterTauriHost();
    mockedInvoke.mockResolvedValue(undefined);

    log.info("deck: create deck=d1");
    log.debug("layout: persist logs panel size=30");
    log.warn("settings: theme colors rejected mode=light (invalid JSON)");
    log.error("deck: save failed deck=d1: Error: EACCES");

    await vi.waitFor(() => {
      expect(mockedInvoke).toHaveBeenCalledWith("log_message", {
        level: "info",
        message: "deck: create deck=d1",
      });
      expect(mockedInvoke).toHaveBeenCalledWith("log_message", {
        level: "debug",
        message: "layout: persist logs panel size=30",
      });
      expect(mockedInvoke).toHaveBeenCalledWith("log_message", {
        level: "warn",
        message: "settings: theme colors rejected mode=light (invalid JSON)",
      });
      expect(mockedInvoke).toHaveBeenCalledWith("log_message", {
        level: "error",
        message: "deck: save failed deck=d1: Error: EACCES",
      });
    });
  });
});

describe("log facade without a Tauri host (AC-002 / TC-002)", () => {
  it("should write the message to the matching console method and skip invoke if no Tauri host is present", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

    log.warn("x");
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn).toHaveBeenCalledWith("x");
    expect(mockedInvoke).not.toHaveBeenCalled();
  });
});

describe("log facade bridge failure (AC-003 / TC-003 / TC-004)", () => {
  it("should return without throwing and leave no unhandled rejection if the bridge invoke rejects", async () => {
    enterTauriHost();
    mockedInvoke.mockRejectedValue(new Error("bridge down"));
    const unhandled = vi.fn();
    process.on("unhandledRejection", unhandled);

    try {
      expect(() => log.error("x")).not.toThrow();
      await new Promise((resolve) => setTimeout(resolve, 10));
    } finally {
      process.off("unhandledRejection", unhandled);
    }

    expect(mockedInvoke).toHaveBeenCalled();
    expect(unhandled).not.toHaveBeenCalled();
  });

  it("should not throw if the bridge invoke throws synchronously", () => {
    enterTauriHost();
    mockedInvoke.mockImplementation(() => {
      throw new Error("sync boom");
    });

    expect(() => log.info("x")).not.toThrow();
  });
});

describe("logError (AC-004 / TC-005)", () => {
  it("should write one error line made of the message and the stringified error if logError is called", () => {
    const capture = captureLog();

    logError("deck: save failed deck=d1", new Error("EACCES"));

    expect(capture.lines()).toEqual([
      { level: "error", message: "deck: save failed deck=d1: Error: EACCES" },
    ]);
    capture.restore();
  });
});
