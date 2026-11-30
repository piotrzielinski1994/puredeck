import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { ToastProvider } from "@/components/ui/toast";
import { DeleteDeckDialog } from "@/components/workspace/delete-deck-dialog";
import { LogsPanel } from "@/components/workspace/logs-panel";
import {
  useLogLines,
  useWorkspace,
  WorkspaceProvider,
} from "@/components/workspace/workspace-context";
import type { LogStream } from "@/lib/logging/log-stream";
import { createInMemorySettingsStore } from "@/lib/settings/in-memory-store";
import { DEFAULT_SETTINGS } from "@/lib/settings/settings";
import { SettingsProvider, useSettings } from "@/lib/settings/settings-context";
import { Rating } from "@/lib/study/fsrs";
import { createInMemoryReviewStore } from "@/lib/study/in-memory-review-store";
import { createInMemoryRevlogStore } from "@/lib/study/in-memory-revlog-store";
import { ThemeProvider } from "@/lib/theme/theme-context";
import {
  type CollectionStore,
  serializeDeck,
} from "@/lib/workspace/collection";
import { createInMemoryCollectionStore } from "@/lib/workspace/in-memory-collection";
import type { Deck } from "@/lib/workspace/model";
import { captureLog } from "./helpers/capture-log";

const deckSpanish: Deck = {
  id: "spanish",
  name: "Spanish",
  cards: [
    { id: "c1", front: "hola", back: "hello" },
    { id: "c2", front: "gato", back: "cat" },
  ],
};

const deckCapitals: Deck = {
  id: "capitals",
  name: "Capitals",
  cards: [{ id: "cap1", front: "France", back: "Paris" }],
};

const RAW_LINE =
  "[2026-07-10T12:34:56Z][INFO] google: connect ok email=jane@example.com (34ms)";

function seededStore(): CollectionStore {
  return createInMemoryCollectionStore({
    spanish: serializeDeck(deckSpanish),
    capitals: serializeDeck(deckCapitals),
  });
}

function failingStore(): CollectionStore {
  const inner = seededStore();
  return {
    load: inner.load,
    save: () => Promise.reject(new Error("EACCES")),
    remove: inner.remove,
  };
}

function streamOf(raws: string[]): LogStream {
  return {
    subscribe: (onLine) => {
      for (const raw of raws) {
        onLine(raw, 3);
      }
      return Promise.resolve(() => {});
    },
  };
}

function Probe() {
  const workspace = useWorkspace();
  const settings = useSettings();
  const { clearLogLines } = useLogLines();
  const spanish = workspace.deckById("spanish");
  return (
    <div>
      <span data-testid="decks">{workspace.decks.length}</span>
      <span data-testid="renaming-id">
        {workspace.renamingDeckId ?? "none"}
      </span>
      <button type="button" onClick={() => workspace.createDeck()}>
        create
      </button>
      <button
        type="button"
        onClick={() => workspace.renameDeck("spanish", "Espanol")}
      >
        rename
      </button>
      <button
        type="button"
        onClick={() => workspace.requestDeleteDeck("capitals")}
      >
        request delete
      </button>
      <button type="button" onClick={() => workspace.confirmDeleteDeck()}>
        confirm delete
      </button>
      <button
        type="button"
        onClick={() => spanish && workspace.saveDeck(spanish)}
      >
        save
      </button>
      <button
        type="button"
        onClick={() => workspace.gradeCard("c1", Rating.Good)}
      >
        grade
      </button>
      <button type="button" onClick={() => workspace.openDeck("spanish")}>
        open tab
      </button>
      <button type="button" onClick={() => workspace.closeTab("spanish")}>
        close tab
      </button>
      <button type="button" onClick={() => settings.saveSidebarCollapsed(true)}>
        collapse sidebar
      </button>
      <button type="button" onClick={() => settings.saveLogsPanelOpen(true)}>
        open logs
      </button>
      <button
        type="button"
        onClick={() => settings.addShortcut("save-active-deck", "Mod+Shift+S")}
      >
        add shortcut
      </button>
      <button
        type="button"
        onClick={() => settings.resetShortcut("save-active-deck")}
      >
        reset shortcut
      </button>
      <button type="button" onClick={clearLogLines}>
        clear logs
      </button>
    </div>
  );
}

function renderWorkspace({
  store = seededStore(),
  logStream,
  extra = null,
}: {
  store?: CollectionStore;
  logStream?: LogStream;
  extra?: ReactNode;
} = {}) {
  render(
    <ToastProvider>
      <SettingsProvider
        store={createInMemorySettingsStore({
          ...DEFAULT_SETTINGS,
          openTabIds: [],
          activeTabId: null,
        })}
      >
        <ThemeProvider>
          <WorkspaceProvider
            store={store}
            reviewStore={createInMemoryReviewStore()}
            revlogStore={createInMemoryRevlogStore()}
            logStream={logStream}
          >
            <Probe />
            {extra}
          </WorkspaceProvider>
        </ThemeProvider>
      </SettingsProvider>
    </ToastProvider>,
  );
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

describe("deck action lines (AC-007 / TC-008)", () => {
  it("should emit one deck line each if a deck is created, renamed, delete-requested, delete-confirmed and saved", async () => {
    const user = userEvent.setup();
    renderWorkspace();
    await waitFor(() =>
      expect(screen.getByTestId("decks")).toHaveTextContent("2"),
    );

    await user.click(screen.getByRole("button", { name: "create" }));
    const createdId = screen.getByTestId("renaming-id").textContent ?? "";
    await user.click(screen.getByRole("button", { name: "rename" }));
    await user.click(screen.getByRole("button", { name: "request delete" }));
    await user.click(screen.getByRole("button", { name: "confirm delete" }));
    await user.click(screen.getByRole("button", { name: "save" }));
    await settle();

    const messages = capture.withPrefix("deck: ").map((line) => line.message);
    const once = (message: string) =>
      expect(
        messages.filter((m) => m === message),
        message,
      ).toHaveLength(1);
    once(`deck: create deck=${createdId} name=New Deck`);
    once("deck: rename deck=spanish name=Espanol");
    once("deck: delete requested deck=capitals");
    once("deck: delete deck=capitals");
    once("deck: save deck=spanish cards=2");
  });
});

describe("study grade line (AC-007 / TC-009)", () => {
  it("should emit exactly one info study line with card, grade and due if card c1 is graded Good", async () => {
    const user = userEvent.setup();
    renderWorkspace();
    await waitFor(() =>
      expect(screen.getByTestId("decks")).toHaveTextContent("2"),
    );

    await user.click(screen.getByRole("button", { name: "grade" }));
    await settle();

    const lines = capture.withPrefix("study: ");
    expect(lines).toHaveLength(1);
    expect(lines[0].level).toBe("info");
    expect(lines[0].message).toContain("card=c1");
    expect(lines[0].message).toContain("grade=Good");
    expect(lines[0].message).toMatch(/due=\d{4}-\d{2}-\d{2}T[\d:.]+Z/);
  });
});

describe("tab and layout lines (AC-007 / TC-010)", () => {
  it("should emit one line each if a deck tab is opened and closed, the sidebar is toggled and the Logs panel is toggled", async () => {
    const user = userEvent.setup();
    renderWorkspace();
    await waitFor(() =>
      expect(screen.getByTestId("decks")).toHaveTextContent("2"),
    );

    await user.click(screen.getByRole("button", { name: "open tab" }));
    await user.click(screen.getByRole("button", { name: "close tab" }));
    await user.click(screen.getByRole("button", { name: "collapse sidebar" }));
    await user.click(screen.getByRole("button", { name: "open logs" }));
    await settle();

    const messages = capture.areaLines().map((line) => line.message);
    const once = (message: string) =>
      expect(
        messages.filter((m) => m === message),
        message,
      ).toHaveLength(1);
    once("tabs: open tab=spanish kind=deck");
    once("tabs: close tab=spanish");
    once("layout: sidebar collapsed=true");
    once("layout: logs panel open=true");
  });
});

describe("shortcut rebinding lines (AC-007 / TC-011)", () => {
  it("should emit two shortcuts lines for save-active-deck if a binding is added and then reset", async () => {
    const user = userEvent.setup();
    renderWorkspace();
    await waitFor(() =>
      expect(screen.getByTestId("decks")).toHaveTextContent("2"),
    );

    await user.click(screen.getByRole("button", { name: "add shortcut" }));
    await user.click(screen.getByRole("button", { name: "reset shortcut" }));
    await settle();

    const lines = capture.withPrefix("shortcuts: ");
    expect(lines).toHaveLength(2);
    expect(lines[0].message).toMatch(/^shortcuts: add /);
    expect(lines[1].message).toMatch(/^shortcuts: reset /);
    for (const line of lines) {
      expect(line.level).toBe("info");
      expect(line.message).toContain("action=save-active-deck");
    }
  });
});

describe("persist failure line (AC-009 / TC-013)", () => {
  it("should emit one error line with the deck id and EACCES and no success line if the deck write fails", async () => {
    const user = userEvent.setup();
    renderWorkspace({ store: failingStore() });
    await waitFor(() =>
      expect(screen.getByTestId("decks")).toHaveTextContent("2"),
    );

    await user.click(screen.getByRole("button", { name: "save" }));
    await settle();

    const lines = capture.withPrefix("deck: ");
    expect(lines).toHaveLength(1);
    expect(lines[0].level).toBe("error");
    expect(lines[0].message).toContain("deck=spanish");
    expect(lines[0].message).toContain("EACCES");
  });
});

describe("delete dialog cancel line (AC-010 / TC-015)", () => {
  it("should emit one deck line ending in cancelled if Cancel is pressed in the delete-deck dialog", async () => {
    const user = userEvent.setup();
    renderWorkspace({ extra: <DeleteDeckDialog /> });
    await waitFor(() =>
      expect(screen.getByTestId("decks")).toHaveTextContent("2"),
    );

    await user.click(screen.getByRole("button", { name: "request delete" }));
    await user.click(await screen.findByRole("button", { name: "Cancel" }));
    await settle();

    const cancelled = capture
      .withPrefix("deck: ")
      .filter((line) => line.message.includes(" cancelled"));
    expect(cancelled).toEqual([
      { level: "info", message: "deck: delete cancelled deck=capitals" },
    ]);
  });
});

describe("Logs search typing (AC-011 / TC-016)", () => {
  it("should emit no line per Logs search keystroke and only the clear line if 10 characters are typed and Clear is pressed", async () => {
    const user = userEvent.setup();
    renderWorkspace({ logStream: streamOf([RAW_LINE]), extra: <LogsPanel /> });

    const search = await screen.findByRole("searchbox", {
      name: "Search logs",
    });
    await user.type(search, "jane@examp");
    await user.click(screen.getByRole("button", { name: "Clear" }));
    await settle();

    expect(capture.areaLines()).toEqual([
      { level: "info", message: "layout: logs panel cleared" },
    ]);
  });
});

describe("no feedback loop (AC-012 / TC-017)", () => {
  it("should emit no line for 3 lines received into the Logs panel and only the clear line if the panel is then cleared", async () => {
    const user = userEvent.setup();
    renderWorkspace({ logStream: streamOf([RAW_LINE, RAW_LINE, RAW_LINE]) });
    await waitFor(() =>
      expect(screen.getByTestId("decks")).toHaveTextContent("2"),
    );
    await settle();

    await user.click(screen.getByRole("button", { name: "clear logs" }));
    await settle();

    expect(capture.areaLines()).toEqual([
      { level: "info", message: "layout: logs panel cleared" },
    ]);
  });
});
