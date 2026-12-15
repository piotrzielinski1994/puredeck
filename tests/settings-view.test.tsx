import { formatForDisplay } from "@tanstack/hotkeys";
import {
  cleanup,
  fireEvent,
  type RenderResult,
  render,
  screen,
} from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { SettingsView } from "@/components/workspace/settings-view";
import { createInMemorySettingsStore } from "@/lib/settings/in-memory-store";
import { DEFAULT_SETTINGS, type Settings } from "@/lib/settings/settings";
import { SettingsProvider } from "@/lib/settings/settings-context";
import type { ShortcutOverrides } from "@/lib/shortcuts/registry";
import { ThemeProvider } from "@/lib/theme/theme-context";

function renderSettings(overrides: ShortcutOverrides = {}): RenderResult {
  const seeded: Settings = { ...DEFAULT_SETTINGS, shortcuts: overrides };
  return render(
    <SettingsProvider store={createInMemorySettingsStore(seeded)}>
      <ThemeProvider>
        <SettingsView />
      </ThemeProvider>
    </SettingsProvider>,
  );
}

async function openShortcuts(): Promise<void> {
  fireEvent.click(await screen.findByRole("tab", { name: /shortcuts/i }));
}

afterEach(() => {
  cleanup();
});

describe("SettingsView (AC-007 / TC-007)", () => {
  it("should show only the Theme section by default and not the Shortcuts list", async () => {
    renderSettings();

    expect(
      await screen.findByRole("button", { name: /system/i }),
    ).toBeInTheDocument();
    expect(screen.queryByText(/flip card/i)).not.toBeInTheDocument();
  });

  it("should switch to the Shortcuts section when its sub-tab is clicked", async () => {
    renderSettings();

    await openShortcuts();

    expect(screen.getByText(/flip card/i)).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /system/i }),
    ).not.toBeInTheDocument();
  });

  it("should switch to the Updates section when its sub-tab is clicked", async () => {
    renderSettings();

    fireEvent.click(await screen.findByRole("tab", { name: /updates/i }));

    expect(
      await screen.findByRole("button", { name: /check for updates/i }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /system/i }),
    ).not.toBeInTheDocument();
  });

  it("should mark the current mode as active if the default mode is system", async () => {
    renderSettings();

    const systemControl = await screen.findByRole("button", {
      name: /system/i,
    });

    expect(systemControl).toHaveAttribute("aria-pressed", "true");
  });
});

describe("SettingsView Shortcuts pane is registry-driven (AC-012 / TC-010)", () => {
  it("should show the override's display label if an action is rebound", async () => {
    renderSettings({ "flip-card": ["Enter"] });

    await openShortcuts();

    expect(screen.getByText(formatForDisplay("Enter"))).toBeInTheDocument();
    expect(
      screen.queryByText(formatForDisplay("Space")),
    ).not.toBeInTheDocument();
  });
});

describe("SettingsView Study sub-tab (F1 TC-014 / AC-010)", () => {
  it("should list the sub-tabs as Theme, Study, Shortcuts, Storage, Updates and show Cards per session with 10 if Study is opened", async () => {
    renderSettings();

    await screen.findByRole("tab", { name: "Theme" });
    expect(
      screen.getAllByRole("tab").map((tab) => tab.textContent?.trim()),
    ).toEqual(["Theme", "Study", "Shortcuts", "Storage", "Updates"]);

    fireEvent.click(screen.getByRole("tab", { name: "Study" }));

    expect(screen.getByLabelText("Cards per session")).toHaveValue("10");
  });
});

describe("SettingsView tab row on a phone (F1 TC-018 / AC-013)", () => {
  it("should scroll the tab row horizontally and keep every tab at full width if the row overflows", async () => {
    renderSettings();

    const tablist = await screen.findByRole("tablist", {
      name: /settings sections/i,
    });

    expect(tablist.className).toMatch(/\boverflow-x-(auto|scroll)\b/);
    for (const tab of screen.getAllByRole("tab")) {
      expect(tab).toHaveClass("shrink-0");
    }
  });
});

describe("SettingsView theme mode row (R11 TC-016 / AC-013)", () => {
  it("should render Light, Dark and System as pureui Buttons if the Theme section is open", async () => {
    renderSettings();

    await screen.findByRole("button", { name: "System" });

    for (const name of ["Light", "Dark", "System"]) {
      expect(screen.getByRole("button", { name })).toHaveAttribute(
        "data-slot",
        "button",
      );
    }
  });
});
