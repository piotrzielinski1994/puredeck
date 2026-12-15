import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { AppProviders } from "@/app/providers";

function renderProviders() {
  return render(
    <AppProviders>
      <div data-testid="plain">plain</div>
    </AppProviders>,
  );
}

function keyDown(init: KeyboardEventInit): boolean {
  return fireEvent.keyDown(document.body, init);
}

describe("browser default guards", () => {
  it("should prevent the native menu if the user right-clicks an element with no app menu", () => {
    renderProviders();
    expect(fireEvent.contextMenu(screen.getByTestId("plain"))).toBe(false);
  });

  it.each(["r", "=", "+", "-", "_", "0", "f", "g", "p", "s", "u", "R"])(
    "should prevent the default of Ctrl+%s",
    (key) => {
      renderProviders();
      expect(keyDown({ key, ctrlKey: true })).toBe(false);
      expect(keyDown({ key, metaKey: true })).toBe(false);
    },
  );

  it.each(["c", "v", "x", "a", "z", "y", "w", "q", "m", "h"])(
    "should keep the default of Ctrl+%s",
    (key) => {
      renderProviders();
      expect(keyDown({ key, ctrlKey: true })).toBe(true);
    },
  );

  it("should keep the default of a bare reserved key", () => {
    renderProviders();
    expect(keyDown({ key: "f" })).toBe(true);
  });

  it("should stop guarding once unmounted", () => {
    const { unmount } = renderProviders();
    unmount();
    expect(keyDown({ key: "r", ctrlKey: true })).toBe(true);
    expect(fireEvent.contextMenu(document.body)).toBe(true);
  });
});
