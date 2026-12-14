import { describe, expect, it } from "vitest";
import {
  filesMatching,
  filesUsingIdentifier,
  importsFromPureui,
  readRepoFile,
  reexportsTypeFromPureui,
  repoFileExists,
} from "./helpers/source-scan";

const SELF = "tests/shared-theme-defaults.test.ts";

describe("shared theme defaults (R5 AC-006 / TC-009)", () => {
  it("should drop the app theme-defaults copy and its test and take APP_TOKENS, EDITOR_TOKENS and DEFAULT_THEME_COLORS from pureui if the shared catalog is adopted", () => {
    expect(repoFileExists("src/lib/theme/theme-defaults.ts")).toBe(false);
    expect(repoFileExists("tests/theme-defaults.test.ts")).toBe(false);
    expect(
      filesMatching(/lib\/theme\/theme-defaults/, ["src", "tests"], [SELF]),
    ).toEqual([]);

    for (const name of [
      "APP_TOKENS",
      "EDITOR_TOKENS",
      "DEFAULT_THEME_COLORS",
    ]) {
      const users = filesUsingIdentifier(name, ["src", "tests"], [SELF]);
      expect(users.length, name).toBeGreaterThan(0);
      expect(
        users.filter((path) => !importsFromPureui(readRepoFile(path), name)),
        name,
      ).toEqual([]);
    }
  });
});

describe("token name types (R5 AC-008 / TC-012)", () => {
  it("should re-export AppTokenName and EditorTokenName from pureui instead of declaring them in settings.ts", () => {
    const source = readRepoFile("src/lib/settings/settings.ts");

    expect(source).not.toMatch(
      /^export type (AppTokenName|EditorTokenName) =/m,
    );
    expect(reexportsTypeFromPureui(source, "AppTokenName")).toBe(true);
    expect(reexportsTypeFromPureui(source, "EditorTokenName")).toBe(true);
  });
});
