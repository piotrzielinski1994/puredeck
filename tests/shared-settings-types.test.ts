import { describe, expect, it } from "vitest";
import { readRepoFile, reexportsTypeFromPureui } from "./helpers/source-scan";

describe("settings types from pureui (R3 AC-001 / TC-001, TC-002)", () => {
  it("should re-export ThemeMode and PanelLayout from pureui instead of declaring them in settings.ts", () => {
    const source = readRepoFile("src/lib/settings/settings.ts");

    expect(source).not.toMatch(/^export type (ThemeMode|PanelLayout) =/m);
    expect(reexportsTypeFromPureui(source, "ThemeMode")).toBe(true);
    expect(reexportsTypeFromPureui(source, "PanelLayout")).toBe(true);
  });
});
