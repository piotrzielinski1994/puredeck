import {
  Toaster,
  type UpdateController,
  type UpdateInfo,
  UpdaterProvider,
} from "@pziel/pureui";
import { HotkeysProvider } from "@tanstack/react-hotkeys";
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
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  open: vi.fn(),
  save: vi.fn(),
  readTextFile: vi.fn(),
  writeTextFile: vi.fn(),
  controller: { check: () => Promise.resolve(null) } as UpdateController,
}));

vi.mock("@tauri-apps/api/core", () => ({
  invoke: vi.fn(),
  isTauri: () => false,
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
vi.mock("@/lib/updater/update-controller-for-env", () => ({
  createUpdateControllerForEnv: () => mocks.controller,
  isMobilePlatform: () => false,
}));

import { AppProviders } from "@/app/providers";
import { Main } from "@/components/workspace/main";
import { SettingsView } from "@/components/workspace/settings-view";
import { Sidebar } from "@/components/workspace/sidebar";
import { WorkspaceProvider } from "@/components/workspace/workspace-context";
import { createInMemorySettingsStore } from "@/lib/settings/in-memory-store";
import { DEFAULT_SETTINGS } from "@/lib/settings/settings";
import { SettingsProvider } from "@/lib/settings/settings-context";
import { createInMemoryReviewStore } from "@/lib/study/in-memory-review-store";
import { createInMemoryRevlogStore } from "@/lib/study/in-memory-revlog-store";
import { ThemeProvider } from "@/lib/theme/theme-context";
import { serializeDeck } from "@/lib/workspace/collection";
import { createInMemoryCollectionStore } from "@/lib/workspace/in-memory-collection";
import type { Deck } from "@/lib/workspace/model";
import { rootRoute } from "@/routes/__root";
import { indexRoute } from "@/routes/index";
import {
  filesMatching,
  readRepoFile,
  repoFileExists,
} from "./helpers/source-scan";

const deckSpanish: Deck = {
  id: "spanish",
  name: "Spanish",
  cards: [{ id: "es1", front: "uno", back: "one" }],
};
const deckCapitals: Deck = {
  id: "capitals",
  name: "Capitals",
  cards: [{ id: "cap1", front: "France", back: "Paris" }],
};
const deckVerbs: Deck = {
  id: "verbs",
  name: "Verbs",
  cards: [{ id: "v1", front: "ser", back: "to be" }],
};

function toastElements(): HTMLElement[] {
  return Array.from(
    document.querySelectorAll<HTMLElement>("[data-sonner-toast]"),
  );
}

function toastWithText(text: string | RegExp): HTMLElement | null {
  return (
    toastElements().find((element) => {
      const content = element.textContent ?? "";
      return typeof text === "string"
        ? content.includes(text)
        : text.test(content);
    }) ?? null
  );
}

function isErrorToast(element: HTMLElement): boolean {
  return element.getAttribute("data-type") === "error";
}

function updateInfo(overrides: Partial<UpdateInfo> = {}): UpdateInfo {
  return {
    version: "0.3.0",
    downloadAndInstall: () => Promise.resolve(),
    relaunch: () => new Promise<void>(() => {}),
    ...overrides,
  };
}

function controllerWith(info: UpdateInfo | null): UpdateController {
  return { check: () => Promise.resolve(info) };
}

function renderDeckWorkspace(): void {
  render(
    <>
      <HotkeysProvider>
        <SettingsProvider
          store={createInMemorySettingsStore({
            ...DEFAULT_SETTINGS,
            openTabIds: [deckSpanish.id],
            activeTabId: deckSpanish.id,
          })}
        >
          <ThemeProvider>
            <WorkspaceProvider
              store={createInMemoryCollectionStore({
                spanish: serializeDeck(deckSpanish),
              })}
            >
              <Main />
            </WorkspaceProvider>
          </ThemeProvider>
        </SettingsProvider>
      </HotkeysProvider>
      <Toaster />
    </>,
  );
}

function renderSidebar(files: Record<string, string>): void {
  render(
    <>
      <SettingsProvider
        store={createInMemorySettingsStore({
          ...DEFAULT_SETTINGS,
          openTabIds: [],
          activeTabId: null,
        })}
      >
        <WorkspaceProvider
          store={createInMemoryCollectionStore(files)}
          reviewStore={createInMemoryReviewStore()}
          revlogStore={createInMemoryRevlogStore()}
        >
          <Sidebar />
        </WorkspaceProvider>
      </SettingsProvider>
      <Toaster />
    </>,
  );
}

function renderSettingsWithUpdater(controller: UpdateController): void {
  render(
    <>
      <SettingsProvider store={createInMemorySettingsStore()}>
        <ThemeProvider>
          <UpdaterProvider
            controller={controller}
            getVersion={() => Promise.resolve("0.2.3")}
          >
            <SettingsView />
          </UpdaterProvider>
        </ThemeProvider>
      </SettingsProvider>
      <Toaster />
    </>,
  );
}

function renderRoot() {
  const router = createRouter({
    routeTree: rootRoute.addChildren([indexRoute]),
    history: createMemoryHistory({ initialEntries: ["/"] }),
  });
  return render(
    <AppProviders>
      <RouterProvider router={router} />
    </AppProviders>,
  );
}

const exportButton = () =>
  screen.getByRole("button", { name: "Export collection..." });
const importButton = () =>
  screen.getByRole("button", { name: "Import collection..." });

function insetPx(value: string, edge: "bottom" | "right"): number {
  const match = value.match(
    new RegExp(`^calc\\((\\d+)px \\+ env\\(safe-area-inset-${edge}\\)\\)$`),
  );
  return match ? Number(match[1]) : Number.NaN;
}

beforeEach(() => {
  mocks.open.mockReset();
  mocks.save.mockReset();
  mocks.readTextFile.mockReset();
  mocks.writeTextFile.mockReset();
  mocks.controller = controllerWith(null);
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("puredeck sonner toasts (F1 AC-009 / TC-013)", () => {
  it("should show Saved as a plain toast in the shared toaster and dismiss it after 4000 ms if Mod+S saves the active deck", async () => {
    renderDeckWorkspace();
    await screen.findByLabelText(`Front of ${deckSpanish.cards[0].front}`);
    await act(async () => {});

    vi.useFakeTimers();
    fireEvent.keyDown(document, { key: "s", code: "KeyS", ctrlKey: true });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(10);
    });

    const saved = toastWithText("Saved");
    expect(saved).not.toBeNull();
    expect(isErrorToast(saved as HTMLElement)).toBe(false);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(3900);
    });
    expect(toastWithText("Saved")).not.toBeNull();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(400);
    });
    expect(toastWithText("Saved")).toBeNull();
  });
});

describe("puredeck transfer toasts (F1 AC-009 / TC-014)", () => {
  it("should show Imported 2 decks. and Exported 3 decks. toasts if 2 decks are imported and the 3 decks are exported", async () => {
    const user = userEvent.setup();
    renderSidebar({ spanish: serializeDeck(deckSpanish) });
    await screen.findByText("Spanish");
    mocks.open.mockResolvedValue("/picked/inbox.json");
    mocks.readTextFile.mockResolvedValue(
      JSON.stringify({
        format: "puredeck-collection",
        version: 1,
        decks: [deckCapitals, deckVerbs],
      }),
    );

    await user.click(importButton());
    await screen.findByText("Verbs");
    await waitFor(() =>
      expect(toastWithText("Imported 2 decks.")).not.toBeNull(),
    );

    mocks.save.mockResolvedValue("/picked/puredeck-collection.json");
    await user.click(exportButton());
    await waitFor(() =>
      expect(toastWithText("Exported 3 decks.")).not.toBeNull(),
    );
    expect(toastElements().filter(isErrorToast)).toHaveLength(0);
  });
});

describe("puredeck transfer error toasts (F1 AC-009 / TC-015)", () => {
  it("should show each failure as an error toast and no plain toast if an export and an import fail", async () => {
    const user = userEvent.setup();
    renderSidebar({ spanish: serializeDeck(deckSpanish) });
    await screen.findByText("Spanish");
    mocks.save.mockResolvedValue("/picked/x.json");
    mocks.writeTextFile.mockRejectedValue(new Error("disk full"));

    await user.click(exportButton());
    await waitFor(() => expect(toastWithText(/disk full/i)).not.toBeNull());
    expect(isErrorToast(toastWithText(/disk full/i) as HTMLElement)).toBe(true);

    mocks.open.mockResolvedValue("/picked/broken.json");
    mocks.readTextFile.mockResolvedValue("{ truncated json");
    await user.click(importButton());

    await waitFor(() =>
      expect(toastElements().filter(isErrorToast)).toHaveLength(2),
    );
    expect(
      toastElements().filter((element) => !isErrorToast(element)),
    ).toHaveLength(0);
  });
});

describe("puredeck root toaster (F1 AC-009 / TC-023, AC-010)", () => {
  it("should mount exactly one shared toaster if the app root renders", async () => {
    renderRoot();
    await screen.findByText("No deck open");

    expect(
      document.querySelectorAll('section[aria-label^="Notifications"]'),
    ).toHaveLength(1);
  });

  it("should keep toasts at least 16px clear of the bottom and right safe-area insets if the app root shows a toast", async () => {
    mocks.controller = controllerWith(updateInfo());
    renderRoot();
    await screen.findByText("No deck open");
    await waitFor(() =>
      expect(toastWithText("Update available: 0.3.0")).not.toBeNull(),
    );

    const toaster = document.querySelector<HTMLElement>(
      "[data-sonner-toaster]",
    );
    const offset = (name: string) =>
      toaster?.style.getPropertyValue(name) ?? "";
    for (const prefix of ["--offset", "--mobile-offset"]) {
      expect(
        insetPx(offset(`${prefix}-bottom`), "bottom"),
      ).toBeGreaterThanOrEqual(16);
      expect(
        insetPx(offset(`${prefix}-right`), "right"),
      ).toBeGreaterThanOrEqual(16);
    }
  });
});

describe("puredeck update toast steps (F1 AC-015)", () => {
  it("should turn the startup update toast into an Update failed error toast if the download fails", async () => {
    const user = userEvent.setup();
    mocks.controller = controllerWith(
      updateInfo({
        downloadAndInstall: () => Promise.reject(new Error("network down")),
      }),
    );
    renderRoot();
    await screen.findByText("No deck open");
    const available = await waitFor(() => {
      const element = toastWithText("Update available: 0.3.0");
      expect(element).not.toBeNull();
      return element as HTMLElement;
    });

    await user.click(
      within(available).getByRole("button", { name: "Update now" }),
    );

    await waitFor(() => expect(toastWithText("Update failed")).not.toBeNull());
    expect(isErrorToast(toastWithText("Update failed") as HTMLElement)).toBe(
      true,
    );
    expect(toastElements()).toHaveLength(1);
    expect(screen.queryByRole("button", { name: "Update now" })).toBeNull();
  });

  it("should show Installing… in the same toast with no Update now action if a download started from Settings > Updates finishes", async () => {
    const user = userEvent.setup();
    renderSettingsWithUpdater(
      controllerWith(
        updateInfo({
          downloadAndInstall: async (onProgress) => {
            onProgress(42);
          },
        }),
      ),
    );

    await user.click(await screen.findByRole("tab", { name: /updates/i }));
    await user.click(
      await screen.findByRole("button", { name: /check for updates/i }),
    );
    const available = await waitFor(() => {
      const element = toastWithText("Update available: 0.3.0");
      expect(element).not.toBeNull();
      return element as HTMLElement;
    });
    await user.click(
      within(available).getByRole("button", { name: "Update now" }),
    );

    await waitFor(() => expect(toastWithText("Installing…")).not.toBeNull());
    expect(toastElements()).toHaveLength(1);
    expect(screen.queryByRole("button", { name: "Update now" })).toBeNull();
  });
});

describe("puredeck toast dependencies (F1 AC-013 / TC-021)", () => {
  it("should depend on @pziel/pureui ^0.23.0 and sonner ^2.0.7 with one installed sonner copy", () => {
    const pkg = JSON.parse(readRepoFile("package.json")) as {
      dependencies: Record<string, string>;
    };

    expect(pkg.dependencies["@pziel/pureui"]).toBe("^0.23.0");
    expect(pkg.dependencies.sonner).toBe("^2.0.7");
    expect(repoFileExists("node_modules/sonner/package.json")).toBe(true);
    expect(
      repoFileExists("node_modules/@pziel/pureui/node_modules/sonner"),
    ).toBe(false);
  });
});

describe("puredeck toast leftovers (F1 AC-014 / TC-022)", () => {
  it("should leave no app toast module and no ToastProvider, useToast or createHandleUpdateToastSink in src if the shared toaster is adopted", () => {
    expect(repoFileExists("src/components/ui/toast.tsx")).toBe(false);
    expect(
      filesMatching(
        /components\/ui\/(toast|sonner)|ToastProvider|useToast|createHandleUpdateToastSink/,
        ["src"],
      ),
    ).toEqual([]);
  });
});
