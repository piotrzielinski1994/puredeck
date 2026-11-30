import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { ToastProvider } from "@/components/ui/toast";
import { StudyView } from "@/components/workspace/study-view";
import {
  useWorkspace,
  WorkspaceProvider,
} from "@/components/workspace/workspace-context";
import { PaletteProvider, usePalette } from "@/lib/palette/palette-context";
import { createInMemorySettingsStore } from "@/lib/settings/in-memory-store";
import { DEFAULT_SETTINGS } from "@/lib/settings/settings";
import { SettingsProvider, useSettings } from "@/lib/settings/settings-context";
import { newCard } from "@/lib/study/fsrs";
import { createInMemoryReviewStore } from "@/lib/study/in-memory-review-store";
import { createInMemoryRevlogStore } from "@/lib/study/in-memory-revlog-store";
import { ThemeProvider } from "@/lib/theme/theme-context";
import { serializeDeck } from "@/lib/workspace/collection";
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

function Probe() {
  const workspace = useWorkspace();
  const settings = useSettings();
  const palette = usePalette();
  const spanish = workspace.deckById("spanish");
  const buttons: [string, () => void][] = [
    ["activate", () => workspace.setActiveTab("spanish")],
    ["begin rename", () => workspace.beginRename("spanish")],
    ["cancel rename", () => workspace.cancelRename()],
    ["rename same", () => workspace.renameDeck("spanish", "Spanish")],
    [
      "remove card",
      () =>
        spanish &&
        workspace.saveDeck(
          { ...spanish, cards: spanish.cards.slice(1) },
          { kind: "remove", cardId: "c1" },
        ),
    ],
    ["open palette", () => palette.setOpen(true)],
    ["theme dark", () => settings.saveThemeMode("dark")],
    ["folder pick", () => settings.saveCollectionPath("D:/decks")],
    ["folder reset", () => settings.saveCollectionPath(undefined)],
    [
      "remove shortcut",
      () => settings.removeShortcut("save-active-deck", "Mod+S"),
    ],
    [
      "replace shortcut",
      () =>
        settings.replaceShortcut("save-active-deck", "Mod+S", "Mod+Shift+S"),
    ],
    [
      "add invalid shortcut",
      () => settings.addShortcut("save-active-deck", ""),
    ],
  ];
  return (
    <div>
      <span data-testid="decks">{workspace.decks.length}</span>
      {buttons.map(([name, run]) => (
        <button key={name} type="button" onClick={run}>
          {name}
        </button>
      ))}
    </div>
  );
}

function renderWorkspace() {
  render(
    <ToastProvider>
      <SettingsProvider
        store={createInMemorySettingsStore({
          ...DEFAULT_SETTINGS,
          openTabIds: ["spanish"],
          activeTabId: null,
        })}
      >
        <ThemeProvider>
          <PaletteProvider>
            <WorkspaceProvider
              store={createInMemoryCollectionStore({
                spanish: serializeDeck(deckSpanish),
              })}
              reviewStore={createInMemoryReviewStore()}
              revlogStore={createInMemoryRevlogStore()}
            >
              <Probe />
            </WorkspaceProvider>
          </PaletteProvider>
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

async function clickAll(names: string[]) {
  const user = userEvent.setup();
  renderWorkspace();
  await waitFor(() =>
    expect(screen.getByTestId("decks")).toHaveTextContent("1"),
  );
  for (const name of names) {
    await user.click(screen.getByRole("button", { name }));
  }
  await settle();
  return capture.areaLines().map((line) => line.message);
}

describe("action lines not covered by the RED suite (AC-007)", () => {
  it("should emit tab, rename and card lines if those actions run", async () => {
    const messages = await clickAll([
      "activate",
      "begin rename",
      "cancel rename",
      "cancel rename",
      "rename same",
      "remove card",
    ]);

    expect(messages).toEqual([
      "tabs: activate tab=spanish",
      "deck: rename begin deck=spanish",
      "deck: rename cancelled deck=spanish",
      "deck: rename unchanged deck=spanish",
      "card: remove deck=spanish card=c1",
    ]);
  });

  it("should emit palette, theme, folder and shortcut lines and skip an invalid hotkey if those actions run", async () => {
    const messages = await clickAll([
      "open palette",
      "open palette",
      "theme dark",
      "folder pick",
      "folder reset",
      "remove shortcut",
      "replace shortcut",
      "add invalid shortcut",
    ]);

    expect(messages).toEqual([
      "palette: open",
      "settings: theme mode=dark",
      "settings: collection folder path=D:/decks",
      "settings: collection folder reset",
      "shortcuts: remove action=save-active-deck hotkey=Mod+S",
      "shortcuts: replace action=save-active-deck hotkey=Mod+Shift+S old=Mod+S",
    ]);
  });
});

describe("study flip line (AC-007)", () => {
  it("should emit one flip line per card if the flipped card is clicked again", async () => {
    const user = userEvent.setup();
    render(
      <StudyView
        deck={deckSpanish}
        reviews={{}}
        onGrade={() => newCard(new Date())}
      />,
    );

    await user.click(screen.getByRole("button", { name: "Flip card" }));
    await user.click(screen.getByRole("button", { name: "Flip card" }));

    expect(capture.areaLines()).toEqual([
      { level: "info", message: "study: flip card=c1" },
    ]);
  });
});
