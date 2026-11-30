// @vitest-environment node
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const AREA_PREFIXES = [
  "tabs:",
  "deck:",
  "card:",
  "study:",
  "transfer:",
  "layout:",
  "palette:",
  "settings:",
  "shortcuts:",
  "google:",
  "update:",
  "app:",
];

function loggingSection(): string {
  const doc = readFileSync("CLAUDE.md", "utf8");
  const start = doc.indexOf("## Logging (mandatory)");
  if (start === -1) {
    return "";
  }
  const next = doc.indexOf("\n## ", start + 1);
  return next === -1 ? doc.slice(start) : doc.slice(start, next);
}

describe("CLAUDE.md logging rule (AC-019 / TC-024)", () => {
  it("should state the facade import, levels, key=value ids, Rust command rule and every area prefix if the Logging section is read", () => {
    const section = loggingSection();

    expect(section).not.toBe("");
    expect(section).toContain("@/lib/logging/log");
    for (const level of ["debug", "info", "warn", "error"]) {
      expect(section).toContain(level);
    }
    expect(section).toContain("key=value");
    expect(section).toContain("#[tauri::command]");
    for (const prefix of AREA_PREFIXES) {
      expect(section).toContain(prefix);
    }
  });
});
