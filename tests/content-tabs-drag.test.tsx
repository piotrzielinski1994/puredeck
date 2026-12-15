import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { AppProviders } from "@/app/providers";
import { ContentTabs } from "@/components/workspace/content-tabs";
import { WorkspaceProvider } from "@/components/workspace/workspace-context";
import { createInMemorySettingsStore } from "@/lib/settings/in-memory-store";
import { SettingsProvider } from "@/lib/settings/settings-context";
import { ThemeProvider } from "@/lib/theme/theme-context";
import { DEMO_DECKS } from "@/lib/workspace/demo-data";

function renderTabs() {
  const store = createInMemorySettingsStore();
  return render(
    <AppProviders>
      <SettingsProvider store={store}>
        <ThemeProvider>
          <WorkspaceProvider decks={DEMO_DECKS}>
            <ContentTabs />
          </WorkspaceProvider>
        </ThemeProvider>
      </SettingsProvider>
    </AppProviders>,
  );
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const liveRegion = () => document.querySelector('[id^="DndLiveRegion"]');
const touchAt = (x: number) => ({ touches: [{ clientX: x, clientY: 0 }] });

async function firstTab() {
  fireEvent.click(await screen.findByRole("button", { name: "New tab" }));
  return screen.findByRole("tab", { name: /Settings/ });
}

afterEach(() => {
  cleanup();
});

describe("content tabs drag on touch and mouse", () => {
  it("should let the browser pan the tab strip on touch", async () => {
    renderTabs();
    const tab = await firstTab();

    expect(tab).not.toHaveClass("touch-none");
  });

  it("should not start a drag if a touch swipes before the hold delay", async () => {
    renderTabs();
    const tab = await firstTab();

    fireEvent.touchStart(tab, touchAt(100));
    fireEvent.touchMove(tab, touchAt(60));
    await act(() => wait(350));

    expect(liveRegion()).toBeEmptyDOMElement();
    fireEvent.touchEnd(tab);
  });

  it("should start a drag if a touch holds still past the delay", async () => {
    renderTabs();
    const tab = await firstTab();

    fireEvent.touchStart(tab, touchAt(100));
    await act(() => wait(350));

    expect(liveRegion()).toHaveTextContent(/draggable item/i);
    fireEvent.touchEnd(tab);
    await act(() => wait(60));
  });

  it("should start a drag if the mouse moves past 5px while pressed", async () => {
    renderTabs();
    const tab = await firstTab();

    fireEvent.mouseDown(tab, { button: 0, clientX: 100, clientY: 0 });
    fireEvent.mouseMove(document, { clientX: 120, clientY: 0 });

    await act(() => wait(0));
    expect(liveRegion()).toHaveTextContent(/draggable item/i);
    fireEvent.mouseUp(document);
    await act(() => wait(60));
  });
});
