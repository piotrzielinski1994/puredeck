/// <reference types="node" />
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { describe, expect, it } from "vitest";
import type { AppTokenName } from "@/lib/settings/settings";
import { DEFAULT_THEME_COLORS } from "@/lib/theme/theme-defaults";

// The canonical :root/.dark tokens live in @pziel/pureui/styles/theme.css
// (imported by src/index.css); read it off disk to cross-check the built-in
// defaults against the real CSS.
const nodeRequire = createRequire(import.meta.url);
const indexCss = readFileSync(
  nodeRequire.resolve("@pziel/pureui/styles/theme.css"),
  "utf8",
);

const EXPECTED_APP_TOKENS: AppTokenName[] = [
  "background",
  "foreground",
  "card",
  "card-foreground",
  "popover",
  "popover-foreground",
  "primary",
  "primary-foreground",
  "secondary",
  "secondary-foreground",
  "muted",
  "muted-foreground",
  "accent",
  "accent-foreground",
  "destructive",
  "border",
  "input",
  "ring",
];

function cssVar(block: ":root" | ".dark", token: string): string {
  const start = indexCss.indexOf(`${block} {`);
  expect(start).toBeGreaterThanOrEqual(0);
  const body = indexCss.slice(start).split("}")[0];
  const match = body.match(new RegExp(`--${token}:\\s*([^;]+);`));
  expect(match).not.toBeNull();
  return (match?.[1] ?? "").trim();
}

const norm = (value: string): string => value.replace(/\s+/g, " ").trim();

describe("DEFAULT_THEME_COLORS mirrors index.css (AC-002 / TC-001)", () => {
  it("should mirror every :root and .dark value for every light and dark token", () => {
    EXPECTED_APP_TOKENS.forEach((token) => {
      expect(norm(DEFAULT_THEME_COLORS.light.tokens[token])).toBe(
        norm(cssVar(":root", token)),
      );
      expect(norm(DEFAULT_THEME_COLORS.dark.tokens[token])).toBe(
        norm(cssVar(".dark", token)),
      );
    });
  });
});
