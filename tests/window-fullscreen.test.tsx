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

import type { WindowController } from "@pziel/pureui";
import { AppProviders } from "@/app/providers";
import { DEFAULT_SETTINGS, mergeSettings } from "@/lib/settings/settings";
import { toggleFullscreen } from "@/lib/window/toggle-fullscreen";
import { rootRoute } from "@/routes/__root";
import { indexRoute } from "@/routes/index";
import { captureLog } from "./helpers/capture-log";

function createFakeController(fullscreen: boolean) {
  return {
    isFullscreen: vi.fn(() => Promise.resolve(fullscreen)),
    setFullscreen: vi.fn(() => Promise.resolve()),
    onFullscreenChange: vi.fn(() => Promise.resolve(() => {})),
  } satisfies WindowController;
}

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

let capture: ReturnType<typeof captureLog>;

beforeEach(() => {
  capture = captureLog();
});

afterEach(() => {
  cleanup();
  capture.restore();
});

describe("mergeSettings windowFullscreen", () => {
  // behavior: a fresh install is not fullscreen
  it("should default windowFullscreen to false", () => {
    expect(DEFAULT_SETTINGS.windowFullscreen).toBe(false);
  });

  // behavior: a persisted boolean survives the merge
  it("should keep a boolean windowFullscreen value", () => {
    expect(
      mergeSettings(DEFAULT_SETTINGS, { windowFullscreen: true })
        .windowFullscreen,
    ).toBe(true);
  });

  // behavior: a non-boolean persisted value falls back to the default
  it("should default windowFullscreen to false if the persisted value is not a boolean", () => {
    expect(
      mergeSettings(DEFAULT_SETTINGS, { windowFullscreen: "yes" })
        .windowFullscreen,
    ).toBe(false);
  });
});

describe("toggleFullscreen", () => {
  // behavior: a windowed app enters fullscreen
  it("should enter fullscreen if the window is windowed", async () => {
    const controller = createFakeController(false);

    await toggleFullscreen(controller);

    expect(controller.setFullscreen).toHaveBeenCalledWith(true);
  });

  // behavior: a fullscreen app leaves fullscreen
  it("should leave fullscreen if the window is fullscreen", async () => {
    const controller = createFakeController(true);

    await toggleFullscreen(controller);

    expect(controller.setFullscreen).toHaveBeenCalledWith(false);
  });
});

describe("toggle-fullscreen affordances", () => {
  // behavior: F11 and the palette command both run the toggle once each
  it("should write one toggle line per run if fullscreen is toggled via F11 and the palette", async () => {
    const user = userEvent.setup();
    renderApp();
    await screen.findByText("No deck open");

    fireEvent.keyDown(document, { key: "F11", code: "F11" });
    await settle();
    fireEvent.keyDown(document, { key: "k", code: "KeyK", ctrlKey: true });
    await user.click(await screen.findByText("Toggle fullscreen"));
    await settle();

    expect(capture.withPrefix("layout: toggle fullscreen")).toHaveLength(2);
    expect(
      capture.withPrefix("palette: run").map((line) => line.message),
    ).toEqual(["palette: run command=toggle-fullscreen"]);
  });
});
