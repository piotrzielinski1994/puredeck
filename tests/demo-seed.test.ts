import { describe, expect, it } from "vitest";
import { demoFiles } from "@/lib/collection/demo-seed";
import { decksFromFileMap } from "@/lib/workspace/collection";

describe("demo-seed (AC-002 / TC-002)", () => {
  it("should return a file map whose decksFromFileMap yields the seeded decks", () => {
    const decks = decksFromFileMap(demoFiles());

    expect(decks.length).toBeGreaterThan(0);
    expect(decks.some((deck) => deck.name === "Spanish")).toBe(true);
    expect(decks.some((deck) => deck.name === "Capitals")).toBe(true);
    expect(decks.some((deck) => deck.name === "Verbs")).toBe(true);
  });
});
