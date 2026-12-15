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
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@tauri-apps/api/core", () => ({
  invoke: vi.fn(),
  isTauri: () => false,
}));

import { AppProviders } from "@/app/providers";
import { SHORTCUT_ACTIONS } from "@/lib/shortcuts/registry";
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

async function settle() {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 20));
  });
}

function pressToggle() {
  fireEvent.keyDown(document, {
    key: "L",
    code: "KeyL",
    ctrlKey: true,
    shiftKey: true,
  });
}

let capture: ReturnType<typeof captureLog>;

beforeEach(() => {
  capture = captureLog();
});

afterEach(() => {
  cleanup();
  capture.restore();
  document.documentElement.classList.remove("dark");
});

describe("toggle-theme", () => {
  it("should register toggle-theme on Mod+Shift+L like purequery", () => {
    expect(
      SHORTCUT_ACTIONS.find(
        (action) => action.id === ("toggle-theme" as string),
      ),
    ).toEqual({
      id: "toggle-theme",
      name: "Toggle theme",
      description: "Cycle the theme: light, dark, system.",
      defaultHotkey: "Mod+Shift+L",
    });
  });

  it("should cycle system, light, dark if Mod+Shift+L fires twice", async () => {
    renderApp();
    await screen.findByText("No deck open");

    pressToggle();
    await settle();
    pressToggle();
    await settle();

    expect(
      capture.withPrefix("settings: theme mode=").map((line) => line.message),
    ).toEqual(["settings: theme mode=light", "settings: theme mode=dark"]);
    expect(document.documentElement.classList.contains("dark")).toBe(true);
  });

  it("should toggle the theme once if the palette Toggle theme command runs", async () => {
    const user = userEvent.setup();
    renderApp();
    await screen.findByText("No deck open");

    fireEvent.keyDown(document, { key: "k", code: "KeyK", ctrlKey: true });
    await user.click(await screen.findByText("Toggle theme"));
    await settle();

    expect(
      capture.withPrefix("settings: theme mode=").map((line) => line.message),
    ).toEqual(["settings: theme mode=light"]);
    expect(
      capture.withPrefix("palette: run").map((line) => line.message),
    ).toEqual(["palette: run command=toggle-theme"]);
  });
});
