import {
  createMemoryHistory,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const seed = vi.hoisted(() => ({
  current: {} as Record<string, unknown>,
}));

vi.mock("@tauri-apps/api/core", () => ({
  invoke: vi.fn(),
  isTauri: () => false,
}));

vi.mock("@/lib/runtime/environment", () => ({
  isDevBrowser: vi.fn(() => false),
}));

vi.mock("@/lib/collection/demo-seed", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@/lib/collection/demo-seed")>();
  return {
    ...actual,
    demoSettings: () => ({ ...actual.demoSettings(), ...seed.current }),
  };
});

import { AppProviders } from "@/app/providers";
import { isDevBrowser } from "@/lib/runtime/environment";
import { SHORTCUT_ACTIONS } from "@/lib/shortcuts/registry";
import { SETTINGS_TAB_ID } from "@/lib/workspace/model";
import { rootRoute } from "@/routes/__root";
import { indexRoute } from "@/routes/index";
import { captureLog } from "./helpers/capture-log";
import { filesMatching } from "./helpers/source-scan";

const mockedIsDevBrowser = vi.mocked(isDevBrowser);

const SETTINGS_OPEN_LINE = `tabs: open tab=${SETTINGS_TAB_ID} kind=settings`;

type MediaListener = (event: { matches: boolean }) => void;

function stubMobileMatchMedia() {
  const listeners = new Set<MediaListener>();
  const mql = {
    matches: true,
    media: "(max-width: 767px)",
    onchange: null,
    addEventListener: (_type: string, listener: MediaListener) => {
      listeners.add(listener);
    },
    removeEventListener: (_type: string, listener: MediaListener) => {
      listeners.delete(listener);
    },
    addListener: (listener: MediaListener) => listeners.add(listener),
    removeListener: (listener: MediaListener) => listeners.delete(listener),
    dispatchEvent: () => true,
  };
  window.matchMedia = ((query: string) => {
    void query;
    return mql;
  }) as unknown as typeof window.matchMedia;
}

function renderApp(
  options: { seeded?: Record<string, unknown>; extra?: ReactNode } = {},
) {
  mockedIsDevBrowser.mockReturnValue(options.seeded !== undefined);
  seed.current = options.seeded ?? {};
  const testRouter = createRouter({
    routeTree: rootRoute.addChildren([indexRoute]),
    history: createMemoryHistory({ initialEntries: ["/"] }),
  });
  return render(
    <AppProviders>
      <RouterProvider router={testRouter} />
      {options.extra}
    </AppProviders>,
  );
}

async function settle() {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 20));
  });
}

function pressCtrlComma(target: Document | Element = document): boolean {
  return fireEvent.keyDown(target, { key: ",", code: "Comma", ctrlKey: true });
}

function pressCtrlAltS(): boolean {
  return fireEvent.keyDown(document, {
    key: "s",
    code: "KeyS",
    ctrlKey: true,
    altKey: true,
  });
}

function openTabs(): { label: string | null; selected: boolean }[] {
  const tablist = screen.getByRole("tablist", { name: "Open tabs" });
  return within(tablist)
    .queryAllByRole("tab")
    .map((tab) => ({
      label: tab.textContent,
      selected: tab.getAttribute("aria-selected") === "true",
    }));
}

function settingsOpenLines(): string[] {
  return capture.withPrefix(SETTINGS_OPEN_LINE).map((line) => line.message);
}

let capture: ReturnType<typeof captureLog>;

beforeEach(() => {
  capture = captureLog();
});

afterEach(() => {
  cleanup();
  capture.restore();
  seed.current = {};
  mockedIsDevBrowser.mockReset();
});

describe("open-settings registry (AC-001 / TC-001)", () => {
  it("should register open-settings on Mod+, second after open-command-palette like purequery", () => {
    expect(SHORTCUT_ACTIONS[0].id).toBe("open-command-palette");
    expect(SHORTCUT_ACTIONS[1]).toEqual({
      id: "open-settings",
      name: "Open settings",
      description: "Go to the settings page.",
      defaultHotkey: "Mod+,",
    });
    const ids = SHORTCUT_ACTIONS.map((action) => action.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe("open-settings source leftovers (AC-001 / AC-006 / TC-002)", () => {
  it("should keep the only Mod+, literal in the registry and no Open Settings literal in src", () => {
    expect(filesMatching(/"Mod\+,"/, ["src"])).toEqual([
      "src/lib/shortcuts/registry.ts",
    ]);
    expect(filesMatching(/Open Settings/, ["src"])).toEqual([]);
  });
});

describe("open-settings hotkey (AC-002 / TC-003)", () => {
  it("should append and activate the Settings tab and log one open line if Mod+, fires with no Settings tab", async () => {
    renderApp();
    await screen.findByText("No deck open");

    const notPrevented = pressCtrlComma();
    await settle();

    expect(openTabs()).toEqual([{ label: "Settings", selected: true }]);
    expect(settingsOpenLines()).toEqual([SETTINGS_OPEN_LINE]);
    expect(notPrevented).toBe(false);
  });
});

describe("open-settings hotkey, Settings open but inactive (AC-003 / TC-004)", () => {
  it("should activate the existing Settings tab and keep the tab order if Mod+, fires", async () => {
    renderApp({
      seeded: {
        openTabIds: ["spanish", SETTINGS_TAB_ID, "capitals"],
        activeTabId: "spanish",
      },
    });
    await waitFor(() => {
      expect(openTabs()).toEqual([
        { label: "Spanish", selected: true },
        { label: "Settings", selected: false },
        { label: "Capitals", selected: false },
      ]);
    });

    pressCtrlComma();
    await settle();

    expect(openTabs()).toEqual([
      { label: "Spanish", selected: false },
      { label: "Settings", selected: true },
      { label: "Capitals", selected: false },
    ]);
  });
});

describe("open-settings hotkey, Settings active (AC-004 / TC-005)", () => {
  it("should keep one active Settings tab and the tab list unchanged if Mod+, fires twice", async () => {
    renderApp({
      seeded: {
        openTabIds: ["spanish", SETTINGS_TAB_ID],
        activeTabId: SETTINGS_TAB_ID,
      },
    });
    const expected = [
      { label: "Spanish", selected: false },
      { label: "Settings", selected: true },
    ];
    await waitFor(() => {
      expect(openTabs()).toEqual(expected);
    });

    const firstNotPrevented = pressCtrlComma();
    await settle();
    const secondNotPrevented = pressCtrlComma();
    await settle();

    expect(openTabs()).toEqual(expected);
    expect([firstNotPrevented, secondNotPrevented]).toEqual([false, false]);
  });
});

describe("open-settings hotkey in a text input (AC-005 / TC-006)", () => {
  it("should insert a bare comma without opening Settings and open Settings if Mod+, fires in the input", async () => {
    const user = userEvent.setup();
    renderApp({ extra: <input aria-label="probe" /> });
    await screen.findByText("No deck open");
    const probe = screen.getByLabelText("probe");

    await user.type(probe, ",");
    await settle();

    expect(probe).toHaveValue(",");
    expect(openTabs()).toEqual([]);

    probe.focus();
    pressCtrlComma(probe);
    await settle();

    expect(openTabs()).toEqual([{ label: "Settings", selected: true }]);
  });
});

describe("open-settings palette command (AC-006 / TC-007)", () => {
  it("should open Settings and log the palette run plus one open line if the Open settings command runs", async () => {
    const user = userEvent.setup();
    renderApp();
    await screen.findByText("No deck open");

    fireEvent.keyDown(document, { key: "k", code: "KeyK", ctrlKey: true });
    await user.click(await screen.findByText("Open settings"));
    await settle();

    expect(openTabs()).toEqual([{ label: "Settings", selected: true }]);
    expect(
      capture.withPrefix("palette: run").map((line) => line.message),
    ).toEqual(["palette: run command=open-settings"]);
    expect(
      capture.withPrefix("tabs: open").map((line) => line.message),
    ).toEqual([SETTINGS_OPEN_LINE]);
  });
});

describe("open-settings rebinding in the app (AC-007 / TC-008)", () => {
  it("should open Settings only on the rebound combo and on no combo if the binding list is empty", async () => {
    renderApp({ seeded: { shortcuts: { "open-settings": ["Mod+Alt+S"] } } });
    await screen.findByText("No deck open");

    pressCtrlComma();
    await settle();
    expect(openTabs()).toEqual([]);

    pressCtrlAltS();
    await settle();
    expect(openTabs()).toEqual([{ label: "Settings", selected: true }]);

    cleanup();
    renderApp({ seeded: { shortcuts: { "open-settings": [] } } });
    await screen.findByText("No deck open");

    pressCtrlComma();
    pressCtrlAltS();
    await settle();
    expect(openTabs()).toEqual([]);
  });
});

describe("open-settings on a phone (AC-009 / TC-011)", () => {
  afterEach(() => {
    // @ts-expect-error clean the stub so the global desktop stub is not shadowed.
    delete window.matchMedia;
  });

  it("should open Settings with no keyboard if the header palette button and the Open settings row are tapped", async () => {
    const user = userEvent.setup();
    stubMobileMatchMedia();
    renderApp();

    await user.click(
      await screen.findByRole("button", { name: "Open command palette" }),
    );
    await user.click(await screen.findByText("Open settings"));
    await settle();

    expect(openTabs()).toEqual([{ label: "Settings", selected: true }]);
    expect(
      await screen.findByRole("tab", { name: "Theme" }),
    ).toBeInTheDocument();
  });
});
