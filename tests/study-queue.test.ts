import { describe, expect, it } from "vitest";
import {
  createScheduler,
  type Card as FsrsCard,
  gradeReview,
  newCard,
  Rating,
  type ReviewMap,
} from "@/lib/study/fsrs";
import { buildStudyQueue, isDue, planStudyQueue } from "@/lib/study/queue";
import type { Deck } from "@/lib/workspace/model";

const NOW = new Date("2026-07-19T12:00:00Z");
const PAST_SAME_DAY = new Date("2026-07-19T06:00:00Z");
const FUTURE_SAME_DAY = new Date("2026-07-19T18:00:00Z");
const CARD_ANCHOR = new Date("2020-01-01T00:00:00Z");

function fsrsCardDueAt(due: Date): FsrsCard {
  return { ...newCard(CARD_ANCHOR), due };
}

function futureReviewCard(cid: string): FsrsCard {
  const scheduler = createScheduler();
  const learnAt = new Date("2026-07-19T12:00:00Z");
  const graduateAt = new Date("2026-07-19T12:10:00Z");
  const learning = gradeReview(
    scheduler,
    newCard(learnAt),
    Rating.Good,
    cid,
    learnAt,
  );
  return gradeReview(scheduler, learning.card, Rating.Good, cid, graduateAt)
    .card;
}

function makeDeck(): Deck {
  return {
    id: "es",
    name: "Spanish",
    cards: [
      { id: "c1", front: "uno", back: "one" },
      { id: "c2", front: "dos", back: "two" },
      { id: "c3", front: "tres", back: "three" },
      { id: "c4", front: "cuatro", back: "four" },
    ],
  };
}

describe("isDue (AC-006)", () => {
  it("should treat a new card with no review entry as due", () => {
    expect(isDue(undefined, NOW)).toBe(true);
  });

  it("should treat a card whose due datetime is in the past as due", () => {
    expect(isDue(fsrsCardDueAt(PAST_SAME_DAY), NOW)).toBe(true);
  });

  it("should treat a card whose due datetime exactly equals now as due", () => {
    expect(isDue(fsrsCardDueAt(new Date(NOW.getTime())), NOW)).toBe(true);
  });

  it("should treat a card due later the same day as not due", () => {
    expect(isDue(fsrsCardDueAt(FUTURE_SAME_DAY), NOW)).toBe(false);
  });
});

describe("buildStudyQueue due filter (TC-008 / AC-006)", () => {
  it("should return the new, past, and due-now cards in deck order and exclude the future card", () => {
    const deck = makeDeck();
    const future = futureReviewCard("c4");

    expect(future.due.getTime()).toBeGreaterThan(NOW.getTime());

    const reviews: ReviewMap = {
      c2: fsrsCardDueAt(PAST_SAME_DAY),
      c3: fsrsCardDueAt(new Date(NOW.getTime())),
      c4: future,
    };

    const queue = buildStudyQueue(deck, reviews, NOW);

    expect(queue.map((card) => card.id)).toEqual(["c1", "c2", "c3"]);
  });
});

describe("buildStudyQueue none due (TC-009 / AC-006)", () => {
  it("should return an empty queue when every card is due in the future", () => {
    const deck = makeDeck();
    const reviews: ReviewMap = {
      c1: fsrsCardDueAt(FUTURE_SAME_DAY),
      c2: fsrsCardDueAt(new Date("2026-07-20T00:00:00Z")),
      c3: fsrsCardDueAt(new Date("2026-12-31T00:00:00Z")),
      c4: futureReviewCard("c4"),
    };

    const queue = buildStudyQueue(deck, reviews, NOW);

    expect(queue).toEqual([]);
  });
});

function mirrorDeck(cards: [string, string, string][]): Deck {
  return {
    id: "d1",
    name: "Mirrors",
    cards: cards.map(([id, front, back]) => ({ id, front, back })),
  };
}

function queuedIds(deck: Deck, reviews: ReviewMap = {}): string[] {
  return buildStudyQueue(deck, reviews, NOW).map((card) => card.id);
}

describe("buildStudyQueue mirror match rule (F3 TC-001/TC-002 / AC-001/AC-004)", () => {
  it("should keep only the first card if a due card and its mirror are both due", () => {
    const deck = mirrorDeck([
      ["c1", "hi", "cześć"],
      ["c2", "cześć", "hi"],
    ]);

    expect(queuedIds(deck)).toEqual(["c1"]);
  });

  it("should treat cards as mirrors if they differ only in case and surrounding whitespace", () => {
    const deck = mirrorDeck([
      ["c1", "Hi ", "Cześć"],
      ["c2", "cześć", " HI"],
    ]);

    expect(queuedIds(deck)).toEqual(["c1"]);
  });

  it("should treat cards as mirrors if one side is in NFD form and the other in NFC form", () => {
    const nfd = "cze\u015b\u0107".normalize("NFD");
    expect(nfd).not.toBe("cze\u015b\u0107");
    const deck = mirrorDeck([
      ["c1", "Hi ", "Cześć"],
      ["c2", nfd, " HI"],
    ]);

    expect(queuedIds(deck)).toEqual(["c1"]);
  });
});

describe("buildStudyQueue self-mirror (F3 TC-003/TC-004 / AC-001/AC-002)", () => {
  it("should queue a lone card whose front equals its back if it is due", () => {
    const deck = mirrorDeck([
      ["c1", "OK", "ok"],
      ["c2", "hi", "cześć"],
      ["c3", "cześć", "hi"],
    ]);

    expect(queuedIds(deck)).toEqual(["c1", "c2"]);
  });

  it("should keep only the first of two self-mirror cards if both are due", () => {
    const deck = mirrorDeck([
      ["c1", "OK", "ok"],
      ["c2", "ok", "OK"],
    ]);

    expect(queuedIds(deck)).toEqual(["c1"]);
  });
});

describe("buildStudyQueue near miss (F3 TC-005 / AC-003)", () => {
  it("should queue both cards if they differ after normalization on one side", () => {
    const deck = mirrorDeck([
      ["c1", "hi", "cześć"],
      ["c2", "cześć", "hello"],
      ["c3", "hello", "cześć"],
    ]);

    expect(queuedIds(deck)).toEqual(["c1", "c2"]);
  });
});

describe("buildStudyQueue deck order wins (F3 TC-006 / AC-004)", () => {
  it("should keep the earlier card in deck order and skip its later mirror if unrelated cards sit between them", () => {
    const deck = mirrorDeck([
      ["c1", "dog", "pies"],
      ["c2", "cat", "kot"],
      ["c3", "pies", "dog"],
    ]);

    expect(queuedIds(deck)).toEqual(["c1", "c2"]);
  });
});

describe("buildStudyQueue only queued cards count (F3 TC-008/TC-009 / AC-005)", () => {
  it("should queue a due card if its mirror is not due", () => {
    const deck = mirrorDeck([
      ["c1", "hi", "cześć"],
      ["c2", "cześć", "hi"],
      ["c3", "hi", "cześć"],
    ]);
    const reviews: ReviewMap = {
      c1: fsrsCardDueAt(new Date("2026-07-20T12:00:00Z")),
    };

    expect(queuedIds(deck, reviews)).toEqual(["c2"]);
  });

  it("should compare a card only with queued cards and not with skipped ones", () => {
    const deck = mirrorDeck([
      ["A", "hi", "cześć"],
      ["B", "cześć", "hi"],
      ["C", "hi", "cześć"],
    ]);

    expect(queuedIds(deck)).toEqual(["A", "C"]);
  });
});

describe("planStudyQueue skip count (F3)", () => {
  it("should count each skipped mirror if mirrors are due", () => {
    const deck = mirrorDeck([
      ["a", "hi", "cześć"],
      ["b", "cześć", "hi"],
      ["c", "dog", "pies"],
      ["d", "pies", "dog"],
      ["e", "cat", "kot"],
    ]);

    const plan = planStudyQueue(deck, {}, NOW);

    expect(plan.cards.map((c) => c.id)).toEqual(["a", "c", "e"]);
    expect(plan.skipped).toBe(2);
  });

  it("should count zero skipped if no due card has a queued mirror", () => {
    const deck = mirrorDeck([
      ["c1", "hi", "cześć"],
      ["c2", "cześć", "hello"],
    ]);

    expect(planStudyQueue(deck, {}, NOW).skipped).toBe(0);
  });
});

describe("buildStudyQueue session cap (F1 TC-002 / AC-001)", () => {
  it("should return only the first 2 due cards in deck order if the limit is 2 and one card is not due", () => {
    const deck = makeDeck();
    const reviews: ReviewMap = {
      c2: fsrsCardDueAt(FUTURE_SAME_DAY),
    };

    const queue = buildStudyQueue(deck, reviews, NOW, 2);

    expect(queue.map((card) => card.id)).toEqual(["c1", "c3"]);
  });
});

describe("planStudyQueue studied cards (F1 x F3)", () => {
  it("should leave out a due mirror of a studied card and keep a due studied card", () => {
    const deck = mirrorDeck([
      ["c1", "hi", "cześć"],
      ["c2", "cześć", "hi"],
      ["c3", "dog", "pies"],
    ]);

    const plan = planStudyQueue(
      deck,
      {},
      NOW,
      Number.POSITIVE_INFINITY,
      new Set(["c1", "c3"]),
    );

    expect(plan.cards.map((c) => c.id)).toEqual(["c1", "c3"]);
  });
});
