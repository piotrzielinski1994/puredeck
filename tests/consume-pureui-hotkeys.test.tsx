import { useActionHotkeys } from "@pziel/pureui";
import { HotkeysProvider } from "@tanstack/react-hotkeys";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ShortcutActionId } from "@/lib/shortcuts/registry";
import { useEffectiveShortcuts } from "@/lib/shortcuts/use-effective-shortcuts";

// R15 Task 5. puredeck CONSUMES the hoisted useActionHotkeys hook from
// @pziel/pureui. TC-011 - puredeck's provider-tolerant settings read still fires
// the handler with NO SettingsProvider mounted (falls back to DEFAULT_SETTINGS,
// never throws) - the read stays app-side in useEffectiveShortcuts().

function Harness({
  handlers,
}: {
  handlers: Partial<Record<ShortcutActionId, () => void>>;
}) {
  useActionHotkeys(handlers, useEffectiveShortcuts(), { preventDefault: true });
  return <span data-testid="ready">ready</span>;
}

afterEach(() => {
  cleanup();
});

describe("puredeck consumes the pureui useActionHotkeys hook (TC-011)", () => {
  // TC-011 - behavior: with NO SettingsProvider, the provider-tolerant seam
  // falls back to DEFAULT_SETTINGS and the default-bound key still fires.
  it("should fire the default-bound handler with no SettingsProvider mounted", async () => {
    const flip = vi.fn();

    render(
      <HotkeysProvider>
        <Harness handlers={{ "flip-card": flip }} />
      </HotkeysProvider>,
    );
    await screen.findByTestId("ready");
    await act(async () => {});

    // flip-card's registry default is Space.
    fireEvent.keyDown(document, { key: " ", code: "Space" });

    expect(flip).toHaveBeenCalledTimes(1);
  });
});
