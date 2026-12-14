import { HotkeysProvider } from "@tanstack/react-hotkeys";
import {
  cleanup,
  fireEvent,
  type RenderResult,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@tauri-apps/api/core", () => ({
  invoke: vi.fn(),
  isTauri: () => false,
}));

import { Main } from "@/components/workspace/main";
import { SettingsView } from "@/components/workspace/settings-view";
import { WorkspaceProvider } from "@/components/workspace/workspace-context";
import { createInMemorySettingsStore } from "@/lib/settings/in-memory-store";
import {
  DEFAULT_SETTINGS,
  type Settings,
  type SettingsStore,
} from "@/lib/settings/settings";
import { SettingsProvider } from "@/lib/settings/settings-context";
import { createInMemoryReviewStore } from "@/lib/study/in-memory-review-store";
import { createInMemoryRevlogStore } from "@/lib/study/in-memory-revlog-store";
import { ThemeProvider } from "@/lib/theme/theme-context";
import { serializeDeck } from "@/lib/workspace/collection";
import { createInMemoryCollectionStore } from "@/lib/workspace/in-memory-collection";
import { type Deck, studyTabId } from "@/lib/workspace/model";
import { captureLog } from "./helpers/capture-log";

const ERROR_TEXT = "Enter a whole number from 1 to 999.";

function seededStore(sessionSize?: number): SettingsStore {
  const seeded = { ...DEFAULT_SETTINGS, sessionSize } as Settings;
  return createInMemorySettingsStore(seeded);
}

function renderSettings(store: SettingsStore): RenderResult {
  return render(
    <SettingsProvider store={store}>
      <ThemeProvider>
        <SettingsView />
      </ThemeProvider>
    </SettingsProvider>,
  );
}

async function openStudy(): Promise<HTMLInputElement> {
  fireEvent.click(await screen.findByRole("tab", { name: "Study" }));
  return screen.getByLabelText("Cards per session") as HTMLInputElement;
}

async function persistedSize(store: SettingsStore): Promise<unknown> {
  return ((await store.load()) as Settings & { sessionSize?: unknown })
    .sessionSize;
}

let capture: ReturnType<typeof captureLog>;

beforeEach(() => {
  capture = captureLog();
});

afterEach(() => {
  cleanup();
  capture.restore();
});

describe("Study section save (F1 TC-015 / AC-011)", () => {
  it.each([
    { commit: "blur", keys: "25", blur: true },
    { commit: "Enter", keys: "25{Enter}", blur: false },
  ])(
    "should store sessionSize 25 and show 25 after a settings reload if 25 is committed by $commit",
    async ({ keys, blur }) => {
      const user = userEvent.setup();
      const store = seededStore(10);
      renderSettings(store);
      const field = await openStudy();

      await user.clear(field);
      await user.type(field, keys);
      if (blur) {
        await user.tab();
      }

      await waitFor(async () => expect(await persistedSize(store)).toBe(25));

      cleanup();
      renderSettings(store);
      expect(await openStudy()).toHaveValue("25");
    },
  );
});

describe("Study section same value (F1 TC-016 / AC-011)", () => {
  it("should write nothing to the store if the field is focused and blurred without a change", async () => {
    const user = userEvent.setup();
    const store = seededStore(25);
    const save = vi.spyOn(store, "save");
    renderSettings(store);
    const field = await openStudy();
    save.mockClear();

    await user.click(field);
    await user.tab();

    expect(field).toHaveValue("25");
    expect(save).not.toHaveBeenCalled();
  });
});

describe("Study section invalid input (F1 TC-017 / AC-012)", () => {
  it.each(["", "0", "1000", "-3", "2.5", "abc"])(
    "should show the range error and write nothing if %j is committed",
    async (raw) => {
      const user = userEvent.setup();
      const store = seededStore(25);
      const save = vi.spyOn(store, "save");
      renderSettings(store);
      const field = await openStudy();
      save.mockClear();

      await user.clear(field);
      if (raw !== "") {
        await user.type(field, raw);
      }
      await user.tab();

      expect(screen.getByText(ERROR_TEXT)).toBeInTheDocument();
      expect(save).not.toHaveBeenCalled();
      expect(await persistedSize(store)).toBe(25);
    },
  );

  it("should clear the error and store sessionSize 5 if 5 is committed after a rejected value", async () => {
    const user = userEvent.setup();
    const store = seededStore(25);
    renderSettings(store);
    const field = await openStudy();

    await user.clear(field);
    await user.type(field, "abc");
    await user.tab();
    expect(screen.getByText(ERROR_TEXT)).toBeInTheDocument();

    await user.clear(field);
    await user.type(field, "5");
    await user.tab();

    expect(screen.queryByText(ERROR_TEXT)).not.toBeInTheDocument();
    await waitFor(async () => expect(await persistedSize(store)).toBe(5));
  });

  it("should keep the stored size for the study session if a rejected value is committed", async () => {
    const user = userEvent.setup();
    const deck: Deck = {
      id: "d1",
      name: "Alpha",
      cards: Array.from({ length: 5 }, (_, index) => ({
        id: `a${index + 1}`,
        front: `front-${index + 1}`,
        back: `back-${index + 1}`,
      })),
    };
    const store = createInMemorySettingsStore({
      ...DEFAULT_SETTINGS,
      sessionSize: 3,
      openTabIds: [studyTabId("d1")],
      activeTabId: studyTabId("d1"),
    } as Settings);
    render(
      <HotkeysProvider>
        <SettingsProvider store={store}>
          <ThemeProvider>
            <WorkspaceProvider
              store={createInMemoryCollectionStore({ d1: serializeDeck(deck) })}
              reviewStore={createInMemoryReviewStore()}
              revlogStore={createInMemoryRevlogStore()}
            >
              <Main />
              <SettingsView />
            </WorkspaceProvider>
          </ThemeProvider>
        </SettingsProvider>
      </HotkeysProvider>,
    );

    await waitFor(() =>
      expect(document.body.textContent).toMatch(/reviewed 0\s*·\s*3 left/),
    );
    const field = await openStudy();

    await user.clear(field);
    await user.type(field, "abc");
    await user.tab();

    expect(screen.getByText(ERROR_TEXT)).toBeInTheDocument();
    expect(document.body.textContent).toMatch(/reviewed 0\s*·\s*3 left/);
  });
});

describe("Study section field on a phone (F1 TC-018 / AC-013)", () => {
  it("should open the numeric keypad and keep the min-h-11 touch height if the Cards per session field renders", async () => {
    renderSettings(seededStore(10));

    const field = await openStudy();

    expect(field).toHaveAttribute("inputmode", "numeric");
    expect(field).toHaveClass("min-h-11");
  });
});

describe("Study section log lines (F1 TC-019 / AC-014)", () => {
  it("should emit one info line with the value if 25 is committed", async () => {
    const user = userEvent.setup();
    renderSettings(seededStore(10));
    const field = await openStudy();

    await user.clear(field);
    await user.type(field, "25");
    await user.tab();

    await waitFor(() =>
      expect(capture.withPrefix("settings: session size")).toEqual([
        { level: "info", message: "settings: session size value=25" },
      ]),
    );
  });

  it("should emit one warn line without the raw input if abc is committed", async () => {
    const user = userEvent.setup();
    renderSettings(seededStore(10));
    const field = await openStudy();

    await user.clear(field);
    await user.type(field, "abc");
    await user.tab();

    expect(capture.withPrefix("settings: session size")).toEqual([
      { level: "warn", message: "settings: session size rejected" },
    ]);
    for (const line of capture.lines()) {
      expect(line.message).not.toContain("abc");
    }
  });

  it("should emit no line if 5 characters are typed without a commit", async () => {
    const user = userEvent.setup();
    renderSettings(seededStore(10));
    const field = await openStudy();
    const before = capture.areaLines().length;

    await user.type(field, "12345");

    expect(capture.areaLines()).toHaveLength(before);
  });

  it("should emit no line if the stored value is committed again", async () => {
    const user = userEvent.setup();
    renderSettings(seededStore(25));
    const field = await openStudy();
    const before = capture.areaLines().length;

    await user.click(field);
    await user.tab();

    expect(field).toHaveValue("25");
    expect(capture.areaLines()).toHaveLength(before);
  });
});
