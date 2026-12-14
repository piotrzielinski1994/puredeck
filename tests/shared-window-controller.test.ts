import { readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  filesMatching,
  filesUsingIdentifier,
  importsFromPureui,
  readRepoFile,
} from "./helpers/source-scan";

const SELF = "tests/shared-window-controller.test.ts";

describe("shared window controller (R4 AC-005 / TC-009)", () => {
  it("should keep only window-controller.ts and toggle-fullscreen.ts in src/lib/window and import the provider, hook and fullscreen sync from pureui if the shared window module is adopted", () => {
    const entries = readdirSync("src/lib/window")
      .filter((name) => name !== "__tests__")
      .sort();
    expect(entries).toEqual(["toggle-fullscreen.ts", "window-controller.ts"]);
    expect(
      filesMatching(
        /lib\/window\/window-(controller-context|fullscreen-sync)/,
        ["src", "tests"],
        [SELF],
      ),
    ).toEqual([]);

    for (const name of [
      "WindowControllerProvider",
      "useWindowController",
      "WindowFullscreenSync",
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
