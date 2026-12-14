import "@testing-library/jest-dom/vitest";
import { toast } from "sonner";
import { afterEach } from "vitest";

// A few tests opt into `@vitest-environment node` (build-level guards with no
// DOM). The DOM stubs below reference jsdom globals, so skip them when there is
// no document - guarding here keeps those node tests from crashing on import.
const hasDom = typeof document !== "undefined";

class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}

if (!("ResizeObserver" in globalThis)) {
  globalThis.ResizeObserver =
    ResizeObserverStub as unknown as typeof ResizeObserver;
}

if (hasDom) {
  Element.prototype.scrollIntoView = () => {};
  Element.prototype.setPointerCapture = () => {};
}

if (hasDom && !Range.prototype.getClientRects) {
  Range.prototype.getClientRects = () =>
    ({
      length: 0,
      item: () => null,
      [Symbol.iterator]: function* () {},
    }) as unknown as DOMRectList;
}
if (hasDom && !Range.prototype.getBoundingClientRect) {
  Range.prototype.getBoundingClientRect = () =>
    ({
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      width: 0,
      height: 0,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    }) as DOMRect;
}

if (hasDom) {
  window.matchMedia = (query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  });
}

afterEach(() => {
  toast.dismiss();
});
