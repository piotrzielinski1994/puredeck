import { ShortcutsSection } from "@pziel/pureui";
import { formatForDisplay } from "@tanstack/hotkeys";
import { HotkeysProvider } from "@tanstack/react-hotkeys";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createInMemorySettingsStore } from "@/lib/settings/in-memory-store";
import {
  DEFAULT_SETTINGS,
  type Settings,
  type SettingsStore,
} from "@/lib/settings/settings";
import { SettingsProvider, useSettings } from "@/lib/settings/settings-context";
import {
  SHORTCUT_ACTIONS,
  type ShortcutOverrides,
} from "@/lib/shortcuts/registry";
import { findConflict, resolveShortcuts } from "@/lib/shortcuts/resolve";

// Wire the hoisted pureui ShortcutsSection with puredeck's real registry, resolve
// and settings mutators - the same wiring as the SettingsView render site, so
// this stays a consume-integration proof over the real action catalog.
function WiredShortcutsSection() {
  const {
    settings,
    addShortcut,
    removeShortcut,
    replaceShortcut,
    resetShortcut,
  } = useSettings();

  return (
    <ShortcutsSection
      actions={SHORTCUT_ACTIONS}
      effective={resolveShortcuts(settings.shortcuts)}
      overrides={settings.shortcuts}
      store={{
        add: addShortcut,
        remove: removeShortcut,
        replace: replaceShortcut,
        reset: resetShortcut,
      }}
      findConflict={findConflict}
      help="Press Add and type a combination to bind it; an action can have several."
    />
  );
}

function renderSection(overrides: ShortcutOverrides = {}) {
  const seeded: Settings = { ...DEFAULT_SETTINGS, shortcuts: overrides };
  const inner = createInMemorySettingsStore(seeded);
  const saveSpy = vi.fn(inner.save);
  const store: SettingsStore = { load: inner.load, save: saveSpy };

  const result = render(
    <HotkeysProvider>
      <SettingsProvider store={store}>
        <WiredShortcutsSection />
      </SettingsProvider>
    </HotkeysProvider>,
  );

  return { ...result, saveSpy };
}

function actionById(id: string): (typeof SHORTCUT_ACTIONS)[number] {
  const action = SHORTCUT_ACTIONS.find((a) => a.id === id);
  if (!action) {
    throw new Error(`shortcut action not found: ${id}`);
  }
  return action;
}

const SIDEBAR = actionById("toggle-sidebar");
const PALETTE = actionById("open-command-palette");

afterEach(() => {
  cleanup();
});

describe("ShortcutsSection add (AC-004 / TC-010)", () => {
  it("should persist an appended binding if a new free combo is recorded", async () => {
    const user = userEvent.setup();
    const { saveSpy } = renderSection();

    const addButton = await screen.findByRole("button", {
      name: new RegExp(`add shortcut for ${SIDEBAR.name}`, "i"),
    });
    await user.click(addButton);

    await user.keyboard("{Control>}y{/Control}");

    await waitFor(() => {
      expect(saveSpy).toHaveBeenCalled();
    });
    const persisted = saveSpy.mock.calls[saveSpy.mock.calls.length - 1][0];
    expect(persisted.shortcuts["toggle-sidebar"]).toEqual(["Mod+B", "Mod+Y"]);
  });
});

describe("ShortcutsSection conflict (AC-005 / TC-014)", () => {
  it("should name the owning action and not persist if a used combo is recorded", async () => {
    const user = userEvent.setup();
    const { saveSpy } = renderSection();

    const addButton = await screen.findByRole("button", {
      name: new RegExp(`add shortcut for ${SIDEBAR.name}`, "i"),
    });
    await user.click(addButton);

    await user.keyboard("{Control>}k{/Control}");

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent(
      `${PALETTE.name} already uses that shortcut`,
    );
    expect(saveSpy).not.toHaveBeenCalled();
  });
});

describe("ShortcutsSection edit/replace (AC-004 / AC-006 / TC-015)", () => {
  it("should replace the clicked binding in place if a free combo is recorded", async () => {
    const user = userEvent.setup();
    const { saveSpy } = renderSection({ "toggle-sidebar": ["Mod+B", "Mod+G"] });

    const chip = await screen.findByRole("button", {
      name: `Edit ${formatForDisplay("Mod+B")} for ${SIDEBAR.name}`,
    });
    await user.click(chip);

    await user.keyboard("{Control>}y{/Control}");

    await waitFor(() => {
      expect(saveSpy).toHaveBeenCalled();
    });
    const persisted = saveSpy.mock.calls[saveSpy.mock.calls.length - 1][0];
    expect(persisted.shortcuts["toggle-sidebar"]).toEqual(["Mod+Y", "Mod+G"]);
  });
});

describe("ShortcutsSection open-settings row (F5 AC-007 / TC-008)", () => {
  it("should list Open settings with Mod+, if no override is set", async () => {
    renderSection();

    expect(
      await screen.findByRole("button", {
        name: `Edit ${formatForDisplay("Mod+,")} for Open settings`,
      }),
    ).toBeInTheDocument();
  });
});
