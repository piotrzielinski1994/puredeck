import type { LogStream } from "@pziel/pureui";
import {
  cleanup,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { LogsPanel } from "@/components/workspace/logs-panel";
import { WorkspaceProvider } from "@/components/workspace/workspace-context";
import { createInMemorySettingsStore } from "@/lib/settings/in-memory-store";
import { SettingsProvider } from "@/lib/settings/settings-context";
import { ThemeProvider } from "@/lib/theme/theme-context";
import { captureLog } from "./helpers/capture-log";
import { filesMatching, repoFileExists } from "./helpers/source-scan";

const SELF = "tests/shared-logs-panel.test.tsx";

const ERROR_RAW =
  "[2026-12-14T12:00:02Z][ERROR] google: connect failed (40ms): connection refused";
const INFO_RAW =
  "[2026-12-14T12:00:01Z][INFO] google: connect ok email=jane@example.com (34ms)";

function streamOf(
  lines: ReadonlyArray<[raw: string, level: number]>,
): LogStream {
  return {
    subscribe: (onLine) => {
      for (const [raw, level] of lines) {
        onLine(raw, level);
      }
      return Promise.resolve(() => {});
    },
  };
}

function renderLogsPanel(logStream: LogStream): void {
  render(
    <SettingsProvider store={createInMemorySettingsStore()}>
      <ThemeProvider>
        <WorkspaceProvider decks={[]} logStream={logStream}>
          <LogsPanel />
        </WorkspaceProvider>
      </ThemeProvider>
    </SettingsProvider>,
  );
}

function stubMatchMedia(matches: boolean): void {
  window.matchMedia = ((query: string) => ({
    matches,
    media: query,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
}

const defaultMatchMedia = window.matchMedia;
let capture: ReturnType<typeof captureLog>;

beforeEach(() => {
  capture = captureLog();
});

afterEach(() => {
  cleanup();
  capture.restore();
  window.matchMedia = defaultMatchMedia;
});

describe("puredeck Logs panel on the shared LogsPanel (F2 AC-013 / TC-018)", () => {
  it("should show an uppercase level badge, filter by the email kv field and log the clear if stream lines reach the Logs panel", async () => {
    const user = userEvent.setup();
    renderLogsPanel(
      streamOf([
        [INFO_RAW, 3],
        [ERROR_RAW, 5],
      ]),
    );

    const rows = await waitFor(() => {
      const items = within(
        screen.getByRole("list", { name: "Application logs" }),
      ).getAllByRole("listitem");
      expect(items).toHaveLength(2);
      return items;
    });
    const errorRow = rows.find((row) =>
      row.textContent?.includes("connection refused"),
    ) as HTMLElement;
    const badge = within(errorRow).getByText(/^error$/i);
    expect(badge).toHaveClass("uppercase", "text-red-600");
    expect(errorRow).not.toHaveClass("text-destructive");

    const search = screen.getByRole("searchbox", { name: "Search logs" });
    expect(search).toHaveAttribute("placeholder", "level:error email:jane ...");
    await user.type(search, "email:jane");
    const filtered = within(
      screen.getByRole("list", { name: "Application logs" }),
    ).getAllByRole("listitem");
    expect(filtered).toHaveLength(1);
    expect(filtered[0].textContent).toContain("email=jane@example.com");

    await user.click(screen.getByRole("button", { name: "Clear logs" }));

    expect(
      screen.getByText("No application logs yet this session."),
    ).toBeInTheDocument();
    expect(capture.withPrefix("layout: logs panel cleared")).toHaveLength(1);
  });
});

describe("puredeck Logs panel touch size (F2 AC-013 / TC-019)", () => {
  it("should give the search box and Clear logs a 44px touch target if the viewport is 767px or narrower", async () => {
    stubMatchMedia(true);
    renderLogsPanel(streamOf([[INFO_RAW, 3]]));

    const clear = await screen.findByRole("button", { name: "Clear logs" });

    expect(screen.getByRole("searchbox", { name: "Search logs" })).toHaveClass(
      "min-h-11",
    );
    expect(clear).toHaveClass("min-h-11");
  });
});

describe("puredeck Logs panel leftovers (F2 AC-017 / TC-024)", () => {
  it("should leave no app log viewer parts, log-stream module or Tauri stream adapter in src or tests if the shared LogsPanel is adopted", () => {
    expect(repoFileExists("src/lib/logging/log-stream.ts")).toBe(false);
    expect(
      filesMatching(
        /LogLineRow|LogSearchInput|LEVEL_BADGE_CLASS|SEARCH_SEGMENT_CLASS|createTauriLogStream|lib\/logging\/log-stream(?!-for-env)/,
        ["src", "tests"],
        [SELF],
      ),
    ).toEqual([]);
  });
});
