import { createVitestConfig } from "@pziel/pureui/vitest";
import { mergeConfig } from "vitest/config";

export default mergeConfig(
  createVitestConfig({
    appUrl: import.meta.url,
    setupFiles: ["./tests/setup.ts"],
    include: ["tests/**/*.{test,spec}.{ts,tsx}"],
  }),
  // The full suite runs CPU-bound jsdom files in parallel; the 5s default
  // timed out a dynamic-import test that finishes in well under a second alone.
  { test: { testTimeout: 30_000 } },
);
