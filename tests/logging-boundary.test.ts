// @vitest-environment node
import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

function walk(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory()
      ? walk(`${dir}/${entry.name}`)
      : [`${dir}/${entry.name}`],
  );
}

const sources = walk("src").filter((file) => /\.(ts|tsx)$/.test(file));
const outsideLogging = sources.filter(
  (file) => !file.startsWith("src/lib/logging/"),
);

describe("logging boundary (AC-006 / TC-007)", () => {
  it("should keep logMessage and tauri-log-sink out of every module outside src/lib/logging", () => {
    const offenders = outsideLogging.filter((file) =>
      /tauri-log-sink|\blogMessage\b/.test(readFileSync(file, "utf8")),
    );

    expect(offenders).toEqual([]);
  });

  it("should route every console.error in src/lib through the facade", () => {
    const offenders = outsideLogging
      .filter((file) => file.startsWith("src/lib/"))
      .filter((file) => /console\.error/.test(readFileSync(file, "utf8")));

    expect(offenders).toEqual([]);
  });
});
