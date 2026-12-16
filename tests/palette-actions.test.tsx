import { formatForDisplay } from "@tanstack/hotkeys";
import {
  createMemoryHistory,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router";
import {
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
  writeTextFile: vi.fn(),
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
  readTextFile: vi.fn(),
  writeTextFile: mocks.writeTextFile,
}));

import { AppProviders } from "@/app/providers";
import { SHORTCUT_ACTIONS } from "@/lib/shortcuts/registry";
import { rootRoute } from "@/routes/__root";
import { indexRoute } from "@/routes/index";
import { type CapturedLine, captureLog } from "./helpers/capture-log";

type User = ReturnType<typeof userEvent.setup>;
type KeyInit = Parameters<typeof fireEvent.keyDown>[1];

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

function openPalette() {
  fireEvent.keyDown(document, { key: "k", code: "KeyK", ctrlKey: true });
}

async function runCommand(user: User, name: string) {
  openPalette();
  const palette = await screen.findByRole("dialog");
  await user.click(await within(palette).findByText(name));
}

async function openSpanish(user: User) {
  await runCommand(user, "Open deck: Spanish");
  await screen.findByRole("tab", { name: /^Spanish/ });
}

async function openSpanishStudy(user: User) {
  await runCommand(user, "Study: Spanish");
  await screen.findByRole("button", { name: "Flip card" });
}

async function flipStudyCard(user: User) {
  await openSpanishStudy(user);
  await user.click(screen.getByRole("button", { name: "Flip card" }));
  await screen.findByRole("button", { name: "Good" });
}

async function openStorageSettings(user: User) {
  await runCommand(user, "Open settings");
  await user.click(await screen.findByRole("tab", { name: "Storage" }));
  await screen.findByText(/not connected/i);
}

type Case = {
  name: string;
  key: KeyInit;
  setup?: (user: User) => Promise<void>;
  line?: string;
  text?: RegExp;
};

const CASES: Case[] = [
  {
    name: "Toggle sidebar",
    key: { key: "b", code: "KeyB", ctrlKey: true },
    line: "layout: sidebar collapsed=true",
  },
  {
    name: "Save",
    key: { key: "s", code: "KeyS", ctrlKey: true },
    setup: openSpanish,
    line: "deck: save deck=spanish",
  },
  {
    name: "New deck",
    key: { key: "n", code: "KeyN", ctrlKey: true },
    line: "deck: create deck=",
  },
  {
    name: "Rename deck",
    key: { key: "F2", code: "F2" },
    setup: openSpanish,
    line: "deck: rename begin deck=spanish",
  },
  {
    name: "Delete deck",
    key: { key: "Backspace", code: "Backspace", ctrlKey: true },
    setup: openSpanish,
    line: "deck: delete requested deck=spanish",
  },
  {
    name: "Study deck",
    key: { key: "Enter", code: "Enter", ctrlKey: true },
    setup: openSpanish,
    line: "tabs: open tab=__study__:spanish kind=study",
  },
  {
    name: "Close tab",
    key: { key: "w", code: "KeyW", ctrlKey: true },
    setup: openSpanish,
    line: "tabs: close tab=spanish",
  },
  {
    name: "Flip card",
    key: { key: " ", code: "Space" },
    setup: openSpanishStudy,
    line: "study: flip card=",
  },
  {
    name: "Grade Again",
    key: { key: "1", code: "Digit1" },
    setup: flipStudyCard,
    line: "grade=Again",
  },
  {
    name: "Grade Hard",
    key: { key: "2", code: "Digit2" },
    setup: flipStudyCard,
    line: "grade=Hard",
  },
  {
    name: "Grade Good",
    key: { key: "3", code: "Digit3" },
    setup: flipStudyCard,
    line: "grade=Good",
  },
  {
    name: "Grade Easy",
    key: { key: "4", code: "Digit4" },
    setup: flipStudyCard,
    line: "grade=Easy",
  },
  {
    name: "Export collection",
    key: { key: "E", code: "KeyE", ctrlKey: true, shiftKey: true },
    line: "transfer: export decks=1 path=/decks.json",
  },
  {
    name: "Import collection",
    key: { key: "O", code: "KeyO", ctrlKey: true, shiftKey: true },
    line: "transfer: import cancelled",
  },
  {
    name: "Clear logs",
    key: { key: "K", code: "KeyK", ctrlKey: true, shiftKey: true },
    line: "layout: logs panel cleared",
  },
  {
    name: "Choose deck folder",
    key: { key: "f", code: "KeyF", ctrlKey: true, altKey: true },
    line: "settings: collection folder cancelled",
  },
  {
    name: "Reset deck folder",
    key: { key: "r", code: "KeyR", ctrlKey: true, altKey: true },
    line: "settings: collection folder reset skipped",
  },
  {
    name: "Connect Google Drive",
    key: { key: "g", code: "KeyG", ctrlKey: true, altKey: true },
    setup: openStorageSettings,
    text: /connected as demo@example.com/i,
  },
];

const hasLine = (lines: CapturedLine[], text: string) =>
  lines.some((entry) => entry.message.includes(text));

let log: ReturnType<typeof captureLog>;

beforeEach(() => {
  mocks.open.mockReset().mockResolvedValue(null);
  mocks.save.mockReset().mockResolvedValue("/decks.json");
  mocks.writeTextFile.mockReset().mockResolvedValue(undefined);
  log = captureLog();
});

afterEach(() => {
  log.restore();
  cleanup();
});

describe("command palette lists every registry action", () => {
  it("should show each action with its default hotkey chip except the palette itself", async () => {
    renderApp();
    await screen.findByText("No deck open");

    openPalette();
    const palette = await screen.findByRole("dialog");

    for (const action of SHORTCUT_ACTIONS) {
      if (action.id === "open-command-palette") {
        expect(within(palette).queryByText(action.name)).toBeNull();
        continue;
      }
      const row = within(palette).getByText(action.name).closest("[cmdk-item]");
      expect(row).not.toBeNull();
      expect(
        within(row as HTMLElement).getByText(
          formatForDisplay(action.defaultHotkey),
        ),
      ).toBeInTheDocument();
    }
  });
});

async function expectRan(line?: string, text?: RegExp) {
  if (text) {
    expect(await screen.findByText(text)).toBeInTheDocument();
  }
  if (line) {
    await waitFor(() => expect(hasLine(log.lines(), line)).toBe(true));
  }
}

describe.each(CASES)("$name", ({ name, key, setup, line, text }) => {
  it("should run the action if the palette command is run", async () => {
    const user = userEvent.setup();
    renderApp();
    await screen.findByText("No deck open");
    await setup?.(user);

    await runCommand(user, name);

    await expectRan(line, text);
  });

  it("should run the same action if its default hotkey is pressed", async () => {
    const user = userEvent.setup();
    renderApp();
    await screen.findByText("No deck open");
    await setup?.(user);

    fireEvent.keyDown(document, key);

    await expectRan(line, text);
  });
});

describe("selected-item and view-owned commands with no target", () => {
  it("should log a skipped line and change nothing if Rename deck runs with no deck open", async () => {
    const user = userEvent.setup();
    renderApp();
    await screen.findByText("No deck open");

    await runCommand(user, "Rename deck");

    await waitFor(() =>
      expect(hasLine(log.lines(), "deck: rename skipped reason=no-deck")).toBe(
        true,
      ),
    );
    expect(screen.queryByRole("textbox", { name: "Rename deck" })).toBeNull();
  });

  it("should log a skipped line if Flip card runs with no study view open", async () => {
    const user = userEvent.setup();
    renderApp();
    await screen.findByText("No deck open");

    await runCommand(user, "Flip card");

    await waitFor(() =>
      expect(
        hasLine(
          log.lines(),
          "palette: skipped command=flip-card reason=no-target",
        ),
      ).toBe(true),
    );
  });
});

describe("Rename deck from the palette", () => {
  it("should keep the rename field open after the palette closes", async () => {
    const user = userEvent.setup();
    renderApp();
    await screen.findByText("No deck open");
    await openSpanish(user);

    await runCommand(user, "Rename deck");

    const field = await screen.findByRole("textbox", { name: "Rename deck" });
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(field).toBeInTheDocument();
    expect(field).toHaveFocus();
  });
});

describe("Disconnect Google Drive", () => {
  it("should disconnect the account if the palette command is run", async () => {
    const user = userEvent.setup();
    renderApp();
    await screen.findByText("No deck open");
    await openStorageSettings(user);
    await runCommand(user, "Connect Google Drive");
    await screen.findByText(/connected as demo@example.com/i);

    await runCommand(user, "Disconnect Google Drive");

    expect(await screen.findByText(/not connected/i)).toBeInTheDocument();
  });
});
