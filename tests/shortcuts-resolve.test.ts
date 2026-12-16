import { describe, expect, it } from "vitest";
import {
  SHORTCUT_ACTIONS,
  type ShortcutActionId,
  type ShortcutOverrides,
} from "@/lib/shortcuts/registry";
import {
  findConflict,
  resolveShortcuts,
  safeNormalize,
} from "@/lib/shortcuts/resolve";

const EXPECTED: Record<ShortcutActionId, string> = {
  "open-command-palette": "Mod+K",
  "open-settings": "Mod+,",
  "flip-card": "Space",
  "toggle-sidebar": "Mod+B",
  "panel-expand": "Mod+Alt+=",
  "panel-shrink": "Mod+Alt+-",
  "save-active-deck": "Mod+S",
  "toggle-logs-panel": "Mod+J",
  "toggle-fullscreen": "F11",
  "toggle-theme": "Mod+Shift+L",
  "new-deck": "Mod+N",
  "rename-deck": "F2",
  "delete-deck": "Mod+Backspace",
  "study-deck": "Mod+Enter",
  "close-tab": "Mod+W",
  "grade-again": "1",
  "grade-hard": "2",
  "grade-good": "3",
  "grade-easy": "4",
  "next-study-session": "N",
  "export-collection": "Mod+Shift+E",
  "import-collection": "Mod+Shift+O",
  "clear-logs": "Mod+Shift+K",
  "choose-collection-folder": "Mod+Alt+F",
  "reset-collection-folder": "Mod+Alt+R",
  "connect-google-drive": "Mod+Alt+G",
  "disconnect-google-drive": "Mod+Alt+D",
};

const EXPECTED_IDS = Object.keys(EXPECTED).sort();

describe("resolveShortcuts array model (AC-001 / TC-001 / TC-002 / TC-003)", () => {
  it("should let a valid override list win over the registry default", () => {
    const effective = resolveShortcuts({ "flip-card": ["Enter"] });

    expect(effective["flip-card"]).toEqual(["Enter"]);
    expect(effective["open-command-palette"]).toEqual(["Mod+K"]);
    expect(effective["toggle-sidebar"]).toEqual(["Mod+B"]);
  });

  it("should ignore an override for an unknown action id and keep every default", () => {
    const overrides = {
      "flip-card": ["Enter"],
      "bogus-id": ["X"],
    } as unknown as ShortcutOverrides;

    const effective = resolveShortcuts(overrides);

    expect(effective).not.toHaveProperty("bogus-id");
    expect(Object.keys(effective).sort()).toEqual(EXPECTED_IDS);
    expect(effective["flip-card"]).toEqual(["Enter"]);
  });
});

describe("findConflict (AC-005 / TC-014)", () => {
  it("should return the owning action id if another action's default holds the hotkey", () => {
    const effective = resolveShortcuts({});

    const owner = findConflict("Mod+K", "flip-card", effective);

    expect(owner).toBe("open-command-palette");
  });
});

describe("open-settings keymap fallback (F5 AC-007 / TC-009)", () => {
  it("should resolve open-settings to Mod+, if the keymap has no open-settings entry", () => {
    const effective = resolveShortcuts({});

    expect(effective["open-settings"]).toEqual(["Mod+,"]);
  });
});

describe("open-settings default conflict (F5 AC-008 / TC-010)", () => {
  it("should find no conflict for Mod+, and keep every other default if no override is set", () => {
    const effective = resolveShortcuts({});

    expect(findConflict("Mod+,", "open-settings", effective)).toBeNull();
    expect(
      Object.fromEntries(
        Object.entries(effective).map(([id, hotkeys]) => [id, hotkeys[0]]),
      ),
    ).toEqual(EXPECTED);
    expect(
      Object.values(effective).every((hotkeys) => hotkeys.length === 1),
    ).toBe(true);
  });
});

describe("registry default hotkeys", () => {
  it("should give every action a valid default hotkey held by no other action", () => {
    const defaults = SHORTCUT_ACTIONS.map((action) =>
      safeNormalize(action.defaultHotkey),
    );

    expect(defaults).not.toContain(null);
    expect(new Set(defaults).size).toBe(SHORTCUT_ACTIONS.length);
  });
});
