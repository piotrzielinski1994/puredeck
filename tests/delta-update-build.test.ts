// @vitest-environment node
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

function jobBlock(workflow: string, job: string): string {
  const lines = workflow.split(/\r?\n/);
  const start = lines.findIndex((line) => line === `  ${job}:`);
  if (start === -1) {
    return "";
  }
  const rest = lines.slice(start + 1);
  const end = rest.findIndex((line) => /^ {2}\S/.test(line));
  return [lines[start], ...(end === -1 ? rest : rest.slice(0, end))].join("\n");
}

function tableDeclaring(manifest: string, crate: string): string[] {
  const headers: string[] = [];
  let current = "";
  for (const line of manifest.split(/\r?\n/)) {
    const header = line.match(/^\[(.+)\]\s*$/);
    if (header) {
      current = header[1];
    } else if (new RegExp(`^${crate}\\s*=`).test(line)) {
      headers.push(current);
    }
  }
  return headers;
}

describe("release deltas job (AC-001, AC-002)", () => {
  it("should run the deltas job after build even if a build failed and never test latest.json through a grep -q pipe if the workflow is read", () => {
    const deltas = jobBlock(
      readFileSync(".github/workflows/release.yml", "utf8"),
      "deltas",
    );

    expect(deltas).not.toBe("");
    expect(deltas).toMatch(/needs:\s*\[?\s*build\s*\]?/);
    expect(deltas).toContain("${{ !cancelled() }}");
    expect(deltas).toContain("latest.json");
    expect(deltas).toContain("deltas.json");
    expect(deltas).not.toMatch(/\|\s*grep\s+-q/);
  });
});

describe("desktop-only delta crates (AC-013)", () => {
  it("should declare qbsdiff only under a target table that excludes android and ios if src-tauri/Cargo.toml is read", () => {
    const tables = tableDeclaring(
      readFileSync("src-tauri/Cargo.toml", "utf8"),
      "qbsdiff",
    );

    expect(tables).toHaveLength(1);
    expect(tables[0]).toMatch(/^target\./);
    expect(tables[0]).toContain("not(");
    expect(tables[0]).toContain("android");
    expect(tables[0]).toContain("ios");
    expect(tables[0]).toMatch(/\.dependencies$/);
  });
});
