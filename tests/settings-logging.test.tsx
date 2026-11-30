import { EditorView } from "@codemirror/view";
import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { StorageSection } from "@/components/settings/storage-section";
import { ThemeSection } from "@/components/settings/theme-section";
import { createInMemorySettingsStore } from "@/lib/settings/in-memory-store";
import { DEFAULT_SETTINGS } from "@/lib/settings/settings";
import { SettingsProvider } from "@/lib/settings/settings-context";
import { ThemeProvider } from "@/lib/theme/theme-context";
import { captureLog } from "./helpers/capture-log";

const mocks = vi.hoisted(() => ({ open: vi.fn() }));

vi.mock("@tauri-apps/plugin-dialog", () => ({ open: mocks.open }));
vi.mock("@tauri-apps/api/core", () => ({
  isTauri: () => false,
  invoke: () => Promise.resolve(null),
}));
vi.mock("@pziel/pureui", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@pziel/pureui")>()),
  useIsMobile: () => false,
}));

function renderWithSettings(children: ReactNode) {
  render(
    <SettingsProvider
      store={createInMemorySettingsStore({
        ...DEFAULT_SETTINGS,
        theme: { ...DEFAULT_SETTINGS.theme, mode: "light" },
      })}
    >
      <ThemeProvider>{children}</ThemeProvider>
    </SettingsProvider>,
  );
}

function liveView(): EditorView {
  const el = document.querySelector<HTMLElement>(".cm-editor");
  const view = el ? EditorView.findFromDOM(el) : null;
  if (!view) {
    throw new Error("live EditorView not found");
  }
  return view;
}

let capture: ReturnType<typeof captureLog>;

beforeEach(() => {
  mocks.open.mockReset();
  capture = captureLog();
});

afterEach(() => {
  cleanup();
  capture.restore();
});

describe("collection folder pick cancel (AC-010 / TC-015)", () => {
  it("should emit one settings info line ending in cancelled if the folder picker returns null", async () => {
    const user = userEvent.setup();
    mocks.open.mockResolvedValue(null);
    renderWithSettings(<StorageSection />);

    await user.click(
      await screen.findByRole("button", { name: /choose folder/i }),
    );

    await waitFor(() =>
      expect(capture.withPrefix("settings: ")).toEqual([
        { level: "info", message: "settings: collection folder cancelled" },
      ]),
    );
  });
});

describe("theme color editor typing (AC-011 / TC-016)", () => {
  it("should emit no line per editor keystroke and one saved line if 10 characters are typed and Save is pressed", async () => {
    const user = userEvent.setup();
    renderWithSettings(<ThemeSection />);
    await waitFor(() =>
      expect(document.querySelector(".cm-editor")).not.toBeNull(),
    );

    for (let i = 0; i < 10; i += 1) {
      const view = liveView();
      await act(async () => {
        view.dispatch({ changes: { from: 1, insert: " " } });
      });
    }
    await user.click(screen.getByRole("button", { name: "Save" }));

    const lines = capture.areaLines();
    expect(lines).toHaveLength(1);
    expect(lines[0].level).toBe("info");
    expect(lines[0].message).toMatch(
      /^settings: theme colors saved mode=light /,
    );
  });
});
