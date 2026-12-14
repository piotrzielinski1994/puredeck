import { readFileSync } from "node:fs";
import {
  createMemoryHistory,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@tauri-apps/api/core", () => ({
  invoke: vi.fn(),
  isTauri: () => false,
}));

import { AppProviders } from "@/app/providers";
import { rootRoute } from "@/routes/__root";
import { indexRoute } from "@/routes/index";

afterEach(() => {
  cleanup();
});

describe("Android edge-to-edge safe area", () => {
  it("should let the webview extend under the system bars so safe-area insets are reported", () => {
    const html = readFileSync("index.html", "utf8");

    expect(html).toMatch(/name="viewport"[^>]*viewport-fit=cover/);
  });

  it("should pad the app shell by every safe-area inset so the top bar stays below the status bar", async () => {
    const testRouter = createRouter({
      routeTree: rootRoute.addChildren([indexRoute]),
      history: createMemoryHistory({ initialEntries: ["/"] }),
    });
    const { container } = render(
      <AppProviders>
        <RouterProvider router={testRouter} />
      </AppProviders>,
    );

    await screen.findByText("No deck open");
    const shell = container.querySelector(".h-screen");

    expect(shell).toHaveClass(
      "pt-[env(safe-area-inset-top)]",
      "pr-[env(safe-area-inset-right)]",
      "pb-[env(safe-area-inset-bottom)]",
      "pl-[env(safe-area-inset-left)]",
    );
  });
});
