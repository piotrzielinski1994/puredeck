// @vitest-environment node
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const GLOSSARY_TERMS = [
  "Base release",
  "Updater artifact",
  "Delta patch",
  "Delta manifest",
  "Patch base",
  "Full download",
];

describe("delta update docs (AC-015)", () => {
  it("should name deltas.json, the full download fallback, the updater gotchas and the six glossary terms if the docs are read", () => {
    const readme = readFileSync("README.md", "utf8");
    const learnings = readFileSync("docs/learnings.md", "utf8");
    const glossary = readFileSync("docs/glossary.md", "utf8");

    expect(readme).toContain("deltas.json");
    expect(readme).toMatch(/full download/i);
    expect(learnings).toContain("Update.target");
    expect(learnings).toContain("{os}-{arch}");
    expect(learnings).toContain(".app.tar.gz");
    for (const term of GLOSSARY_TERMS) {
      expect(glossary).toContain(`### ${term}`);
    }
  });
});
