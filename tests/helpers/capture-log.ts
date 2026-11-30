import { vi } from "vitest";

export type CapturedLevel = "debug" | "info" | "warn" | "error";
export type CapturedLine = { level: CapturedLevel; message: string };

const LEVELS: readonly CapturedLevel[] = ["debug", "info", "warn", "error"];
const AREA_LINE = /^[a-z]+: /;

export function captureLog(): {
  lines(): CapturedLine[];
  areaLines(): CapturedLine[];
  withPrefix(prefix: string): CapturedLine[];
  restore(): void;
} {
  const captured: CapturedLine[] = [];
  const spies = LEVELS.map((level) =>
    vi.spyOn(console, level).mockImplementation((...args: unknown[]) => {
      captured.push({ level, message: args.map(String).join(" ") });
    }),
  );
  const lines = () => [...captured];
  const areaLines = () =>
    lines().filter((line) => AREA_LINE.test(line.message));
  return {
    lines,
    areaLines,
    withPrefix: (prefix) =>
      areaLines().filter((line) => line.message.startsWith(prefix)),
    restore: () => {
      for (const spy of spies) {
        spy.mockRestore();
      }
    },
  };
}
