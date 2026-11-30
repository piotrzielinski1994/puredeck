import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { captureLog } from "./helpers/capture-log";

const mocks = vi.hoisted(() => ({
  storeSave: vi.fn(),
  writeTextFile: vi.fn(),
  readDir: vi.fn(),
  exists: vi.fn(),
  readTextFile: vi.fn(),
}));

vi.mock("@tauri-apps/plugin-store", () => {
  class LazyStore {
    get(): Promise<undefined> {
      return Promise.resolve(undefined);
    }
    set(): Promise<void> {
      return Promise.resolve();
    }
    save(): Promise<void> {
      return mocks.storeSave();
    }
  }
  return { LazyStore };
});
vi.mock("@tauri-apps/plugin-fs", () => ({
  exists: mocks.exists,
  mkdir: vi.fn(async () => {}),
  readDir: mocks.readDir,
  readTextFile: mocks.readTextFile,
  remove: vi.fn(async () => {}),
  writeTextFile: mocks.writeTextFile,
}));
vi.mock("@tauri-apps/api/path", () => ({
  appDataDir: async () => "/data",
  join: async (...parts: string[]) => parts.join("/"),
}));

let capture: ReturnType<typeof captureLog>;

beforeEach(() => {
  for (const mock of Object.values(mocks)) {
    mock.mockReset();
  }
  capture = captureLog();
});

afterEach(() => {
  capture.restore();
});

describe("Tauri store adapters on write failure (AC-009)", () => {
  it("should reject review and revlog saves if the store write fails", async () => {
    mocks.storeSave.mockRejectedValue(new Error("EACCES"));
    const { createTauriReviewStore } = await import(
      "@/lib/study/tauri-review-store"
    );
    const { createTauriRevlogStore } = await import(
      "@/lib/study/tauri-revlog-store"
    );

    await expect(createTauriReviewStore().save({})).rejects.toThrow("EACCES");
    await expect(createTauriRevlogStore().save([])).rejects.toThrow("EACCES");
  });

  it("should reject a deck save if the file write fails", async () => {
    mocks.writeTextFile.mockRejectedValue(new Error("EACCES"));
    const { createTauriCollectionStore } = await import(
      "@/lib/workspace/tauri-collection"
    );

    await expect(
      createTauriCollectionStore("/decks").save({
        id: "d1",
        name: "D",
        cards: [],
      }),
    ).rejects.toThrow("EACCES");
  });

  it("should log one settings persist error line per key and still resolve if the settings write fails", async () => {
    mocks.storeSave.mockRejectedValue(new Error("EACCES"));
    const { createTauriSettingsStore } = await import(
      "@/lib/settings/tauri-store"
    );
    const { DEFAULT_SETTINGS } = await import("@/lib/settings/settings");

    await createTauriSettingsStore().save(DEFAULT_SETTINGS);

    expect(capture.areaLines()).toEqual([
      {
        level: "error",
        message: "settings: persist failed key=settings: Error: EACCES",
      },
      {
        level: "error",
        message: "settings: persist failed key=shortcuts: Error: EACCES",
      },
    ]);
  });
});

describe("deck load lines (AC-007)", () => {
  it("should log the local deck count if the folder holds deck files", async () => {
    mocks.exists.mockResolvedValue(true);
    mocks.readDir.mockResolvedValue([{ name: "d1.json", isDirectory: false }]);
    mocks.readTextFile.mockResolvedValue(
      JSON.stringify({ id: "d1", name: "D", cards: [] }),
    );
    const { createTauriCollectionStore } = await import(
      "@/lib/workspace/tauri-collection"
    );

    await createTauriCollectionStore("/decks").load();

    expect(capture.areaLines()).toEqual([
      { level: "info", message: "deck: loaded decks=1 source=local" },
    ]);
  });

  it("should log one load failed error line and fall back to the demo decks if reading the folder fails", async () => {
    mocks.exists.mockRejectedValue(new Error("EIO"));
    const { createTauriCollectionStore } = await import(
      "@/lib/workspace/tauri-collection"
    );

    const decks = await createTauriCollectionStore("/decks").load();

    expect(decks.length).toBeGreaterThan(0);
    expect(capture.areaLines()).toEqual([
      { level: "error", message: "deck: load failed source=demo: Error: EIO" },
    ]);
  });
});
