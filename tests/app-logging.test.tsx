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
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@tauri-apps/api/core", () => ({
  invoke: vi.fn(),
  isTauri: () => false,
}));

import { HotkeysProvider } from "@tanstack/react-hotkeys";
import { AppProviders } from "@/app/providers";
import { ToastProvider } from "@/components/ui/toast";
import { Main } from "@/components/workspace/main";
import { WorkspaceProvider } from "@/components/workspace/workspace-context";
import { createInMemorySettingsStore } from "@/lib/settings/in-memory-store";
import { DEFAULT_SETTINGS } from "@/lib/settings/settings";
import { SettingsProvider } from "@/lib/settings/settings-context";
import { createInMemoryReviewStore } from "@/lib/study/in-memory-review-store";
import { createInMemoryRevlogStore } from "@/lib/study/in-memory-revlog-store";
import { ThemeProvider } from "@/lib/theme/theme-context";
import { serializeDeck } from "@/lib/workspace/collection";
import { createInMemoryCollectionStore } from "@/lib/workspace/in-memory-collection";
import { rootRoute } from "@/routes/__root";
import { indexRoute } from "@/routes/index";
import { captureLog } from "./helpers/capture-log";

function renderApp() {
  const testRouter = createRouter({
    routeTree: rootRoute.addChildren([indexRoute]),
    history: createMemoryHistory({ initialEntries: ["/"] }),
  });
  return render(
    <AppProviders>
      <RouterProvider router={testRouter} />
    </AppProviders>,
  );
}

function renderDeckWorkspace() {
  render(
    <ToastProvider>
      <HotkeysProvider>
        <SettingsProvider
          store={createInMemorySettingsStore({
            ...DEFAULT_SETTINGS,
            openTabIds: ["d1"],
            activeTabId: "d1",
          })}
        >
          <ThemeProvider>
            <WorkspaceProvider
              store={createInMemoryCollectionStore({
                d1: serializeDeck({ id: "d1", name: "Private", cards: [] }),
              })}
              reviewStore={createInMemoryReviewStore()}
              revlogStore={createInMemoryRevlogStore()}
            >
              <Main />
            </WorkspaceProvider>
          </ThemeProvider>
        </SettingsProvider>
      </HotkeysProvider>
    </ToastProvider>,
  );
}

function pressMod(key: string) {
  fireEvent.keyDown(document, {
    key,
    code: `Key${key.toUpperCase()}`,
    ctrlKey: true,
  });
}

async function runPaletteCommand(
  user: ReturnType<typeof userEvent.setup>,
  name: string,
) {
  pressMod("k");
  await user.click(await screen.findByText(name));
}

async function settle() {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 20));
  });
}

let capture: ReturnType<typeof captureLog>;

beforeEach(() => {
  capture = captureLog();
});

afterEach(() => {
  cleanup();
  capture.restore();
});

describe("one line per affordance (AC-008 / TC-012)", () => {
  it("should emit exactly one action line per run if the Logs panel is toggled via Mod+J and the palette and a deck is created via footer button, context menu and palette", async () => {
    const user = userEvent.setup();
    renderApp();
    await screen.findByText("No deck open");

    pressMod("j");
    await settle();
    await runPaletteCommand(user, "Toggle logs panel");
    await settle();
    await runPaletteCommand(user, "New deck");
    await settle();
    await user.click(screen.getByRole("button", { name: "+ New deck" }));
    await settle();
    fireEvent.contextMenu(screen.getByRole("navigation", { name: /decks/i }));
    await user.click(
      await screen.findByRole("menuitem", { name: /new deck/i }),
    );
    await settle();

    expect(capture.withPrefix("layout: logs panel")).toHaveLength(2);
    expect(capture.withPrefix("deck: create")).toHaveLength(3);
    expect(
      capture.withPrefix("palette: run").map((line) => line.message),
    ).toEqual([
      "palette: run command=toggle-logs-panel",
      "palette: run command=new-deck",
    ]);
  });
});

describe("privacy (AC-014 / TC-019)", () => {
  it("should identify the card by id and never log its front or back text if a card is added, edited, studied and graded", async () => {
    const user = userEvent.setup();
    renderDeckWorkspace();

    await user.type(
      await screen.findByLabelText("New card front"),
      "secret-front",
    );
    await user.type(
      screen.getByLabelText("New card back"),
      "secret-back{Enter}",
    );
    await settle();
    await user.type(
      await screen.findByLabelText("Front of secret-front"),
      "-x",
    );
    await user.tab();
    await settle();
    await user.click(screen.getByRole("button", { name: "Study" }));
    await user.click(await screen.findByRole("button", { name: "Flip card" }));
    await user.click(await screen.findByRole("button", { name: "Good" }));
    await settle();

    await waitFor(() => {
      expect(capture.withPrefix("card: add")).toHaveLength(1);
      expect(capture.withPrefix("card: edit")).toHaveLength(1);
      expect(capture.withPrefix("study: grade")).toHaveLength(1);
    });
    for (const line of capture.areaLines()) {
      expect(line.message).not.toContain("secret-front");
      expect(line.message).not.toContain("secret-back");
    }
    expect(capture.withPrefix("card: add")[0].message).toMatch(/card=\S+/);
  });
});
