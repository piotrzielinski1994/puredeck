import { afterEach, describe, expect, it, vi } from "vitest";
import { captureLog } from "./helpers/capture-log";

const boot = vi.hoisted(() => ({
  linesAtRender: null as string[] | null,
  readLines: (): string[] => [],
}));

vi.mock("react-dom/client", () => {
  const createRoot = () => ({
    render: () => {
      boot.linesAtRender = boot.readLines();
    },
  });
  return { default: { createRoot }, createRoot };
});
vi.mock("@/router", () => ({ router: {} }));
vi.mock("@/app/providers", () => ({
  AppProviders: ({ children }: { children: unknown }) => children,
}));
vi.mock("@/index.css", () => ({}));

afterEach(() => {
  document.body.innerHTML = "";
});

describe("frontend boot line (AC-013 / TC-018)", () => {
  it("should emit app: frontend boot once before React renders if main.tsx is loaded", async () => {
    const capture = captureLog();
    boot.readLines = () => capture.lines().map((line) => line.message);
    const root = document.createElement("div");
    root.id = "root";
    document.body.appendChild(root);

    await import("@/main");

    const bootLines = capture
      .lines()
      .filter((line) => line.message === "app: frontend boot");
    expect(bootLines).toEqual([
      { level: "info", message: "app: frontend boot" },
    ]);
    expect(boot.linesAtRender).toContain("app: frontend boot");
    capture.restore();
  });
});
