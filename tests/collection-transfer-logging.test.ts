import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  exportCollection,
  importCollection,
} from "@/lib/deck/import-export/collection-transfer";
import { captureLog } from "./helpers/capture-log";

const mocks = vi.hoisted(() => ({
  save: vi.fn(),
  open: vi.fn(),
  readTextFile: vi.fn(),
  writeTextFile: vi.fn(),
}));

vi.mock("@tauri-apps/plugin-dialog", () => ({
  open: mocks.open,
  save: mocks.save,
}));
vi.mock("@tauri-apps/plugin-fs", () => ({
  exists: vi.fn(async () => false),
  mkdir: vi.fn(async () => {}),
  readDir: vi.fn(async () => []),
  readTextFile: mocks.readTextFile,
  remove: vi.fn(async () => {}),
  writeTextFile: mocks.writeTextFile,
}));

let capture: ReturnType<typeof captureLog>;

beforeEach(() => {
  mocks.save.mockReset();
  mocks.open.mockReset();
  mocks.readTextFile.mockReset();
  mocks.writeTextFile.mockReset();
  capture = captureLog();
});

afterEach(() => {
  capture.restore();
});

describe("import failure line (AC-009 / TC-014)", () => {
  it("should emit one transfer error line with the path and the parse error text if the imported file is invalid JSON", async () => {
    mocks.open.mockResolvedValue("/picked/broken.json");
    mocks.readTextFile.mockResolvedValue("{ not json");

    const result = await importCollection();

    const lines = capture.withPrefix("transfer: ");
    expect(lines).toHaveLength(1);
    expect(lines[0].level).toBe("error");
    expect(lines[0].message).toMatch(/^transfer: import failed /);
    expect(lines[0].message).toContain("path=/picked/broken.json");
    expect(result.kind).toBe("error");
    if (result.kind === "error") {
      expect(lines[0].message).toContain(result.message);
    }
  });
});

describe("export and import cancel lines (AC-010 / TC-015)", () => {
  it("should emit one transfer info line ending in cancelled if the export save dialog returns null", async () => {
    mocks.save.mockResolvedValue(null);

    await exportCollection([]);

    expect(capture.withPrefix("transfer: ")).toEqual([
      { level: "info", message: "transfer: export cancelled" },
    ]);
  });

  it("should emit one transfer info line ending in cancelled if the import open dialog returns null", async () => {
    mocks.open.mockResolvedValue(null);

    await importCollection();

    expect(capture.withPrefix("transfer: ")).toEqual([
      { level: "info", message: "transfer: import cancelled" },
    ]);
  });
});
