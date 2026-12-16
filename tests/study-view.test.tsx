import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { StudyView } from "@/components/workspace/study-view";
import {
  type Card as FsrsCard,
  type Grade,
  newCard,
  Rating,
  type ReviewMap,
} from "@/lib/study/fsrs";
import { buildStudyQueue } from "@/lib/study/queue";
import type { Deck } from "@/lib/workspace/model";
import { captureLog } from "./helpers/capture-log";

const NOW = new Date("2026-07-19T12:00:00Z");
const SAME_DAY_DUE = new Date("2026-07-19T12:06:00Z");
const NEXT_DAY_DUE = new Date("2026-07-20T12:00:00Z");
const FUTURE_DUE = new Date("2026-07-28T12:00:00Z");

function fsrsCardDueAt(due: Date): FsrsCard {
  return { ...newCard(NOW), due };
}

function dropOnGrade(): FsrsCard {
  return fsrsCardDueAt(NEXT_DAY_DUE);
}

const deck: Deck = {
  id: "es",
  name: "Spanish",
  cards: [
    { id: "c1", front: "gato", back: "cat" },
    { id: "c2", front: "hola", back: "hello" },
  ],
};

afterEach(() => {
  cleanup();
});

describe("StudyView flip behavior (AC-008)", () => {
  it("should show the front of the first due card and hide all four grade buttons before flipping", () => {
    render(
      <StudyView deck={deck} reviews={{}} onGrade={dropOnGrade} now={NOW} />,
    );

    expect(screen.getByText("gato")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /again/i }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /hard/i }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /good/i }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /easy/i }),
    ).not.toBeInTheDocument();
  });

  it("should reveal the back and show all four grade buttons when the card is clicked", () => {
    render(
      <StudyView deck={deck} reviews={{}} onGrade={dropOnGrade} now={NOW} />,
    );

    fireEvent.click(screen.getByText("gato"));

    expect(screen.getByText("cat")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /again/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /hard/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /good/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /easy/i })).toBeInTheDocument();
  });

  it("should reveal the back and grade buttons when Space is pressed", () => {
    render(
      <StudyView deck={deck} reviews={{}} onGrade={dropOnGrade} now={NOW} />,
    );

    expect(
      screen.queryByRole("button", { name: /good/i }),
    ).not.toBeInTheDocument();

    fireEvent.keyDown(document, { key: " ", code: "Space" });

    expect(screen.getByText("cat")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /good/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /easy/i })).toBeInTheDocument();
  });
});

describe("StudyView grade dispatch (TC-012 / AC-008)", () => {
  it("should call onGrade with the current card id and Rating.Easy when Easy is clicked", () => {
    const onGrade =
      vi.fn<(cardId: string, grade: Grade) => FsrsCard>(dropOnGrade);
    render(<StudyView deck={deck} reviews={{}} onGrade={onGrade} now={NOW} />);

    fireEvent.click(screen.getByText("gato"));
    fireEvent.click(screen.getByRole("button", { name: /easy/i }));

    expect(onGrade).toHaveBeenCalledWith("c1", Rating.Easy);
    expect(Rating.Easy).toBe(4);
  });
});

describe("StudyView requeue on same-day due (TC-011 / AC-007)", () => {
  it("should requeue the card to the back of the session when the returned due is the same calendar day", () => {
    const onGrade = vi
      .fn<(cardId: string, grade: Grade) => FsrsCard>()
      .mockReturnValueOnce(fsrsCardDueAt(SAME_DAY_DUE))
      .mockReturnValueOnce(fsrsCardDueAt(NEXT_DAY_DUE));
    render(<StudyView deck={deck} reviews={{}} onGrade={onGrade} now={NOW} />);

    fireEvent.click(screen.getByText("gato"));
    fireEvent.click(screen.getByRole("button", { name: /good/i }));

    expect(onGrade).toHaveBeenNthCalledWith(1, "c1", Rating.Good);
    expect(screen.getByText("hola")).toBeInTheDocument();
    expect(screen.queryByText("gato")).not.toBeInTheDocument();

    fireEvent.click(screen.getByText("hola"));
    fireEvent.click(screen.getByRole("button", { name: /good/i }));

    expect(onGrade).toHaveBeenNthCalledWith(2, "c2", Rating.Good);
    expect(screen.getByText("gato")).toBeInTheDocument();
    expect(screen.queryByText(/all caught up/i)).not.toBeInTheDocument();
  });
});

describe("StudyView rebuilds the queue when reviews load late (cold start)", () => {
  it("should exclude a now-future card once reviews arrive after the initial empty mount", () => {
    const single: Deck = { id: "es", name: "Spanish", cards: [deck.cards[0]] };
    const { rerender } = render(
      <StudyView deck={single} reviews={{}} onGrade={dropOnGrade} now={NOW} />,
    );

    expect(screen.getByText("gato")).toBeInTheDocument();

    rerender(
      <StudyView
        deck={single}
        reviews={{ c1: fsrsCardDueAt(FUTURE_DUE) }}
        onGrade={dropOnGrade}
        now={NOW}
      />,
    );

    expect(screen.getByText(/all caught up/i)).toBeInTheDocument();
    expect(screen.queryByText("gato")).not.toBeInTheDocument();
  });
});

const bodyText = () => document.body.textContent ?? "";

const REMAINING = (n: number) =>
  new RegExp(`${n}\\s*(cards?\\s*)?(left|remaining|to go)`, "i");

describe("StudyView session progress readout (F5 TC-001/TC-002 / AC-001)", () => {
  it("should show reviewed 0 and 2 remaining if the session starts with two due cards", () => {
    render(
      <StudyView deck={deck} reviews={{}} onGrade={dropOnGrade} now={NOW} />,
    );

    expect(bodyText()).toMatch(/reviewed\D*0/i);
    expect(bodyText()).toMatch(REMAINING(2));
    expect(screen.queryByText(/accuracy/i)).not.toBeInTheDocument();
  });

  it("should show reviewed 1 and 1 remaining if the first of two due cards is graded", () => {
    render(
      <StudyView deck={deck} reviews={{}} onGrade={dropOnGrade} now={NOW} />,
    );

    fireEvent.click(screen.getByText("gato"));
    fireEvent.click(screen.getByRole("button", { name: /good/i }));

    expect(bodyText()).toMatch(/reviewed\D*1/i);
    expect(bodyText()).toMatch(REMAINING(1));
    expect(screen.queryByText(/accuracy/i)).not.toBeInTheDocument();
  });
});

describe("StudyView completion summary (F5 TC-003/TC-008 / AC-002/AC-003)", () => {
  it("should break down the ratings as Again 1 Hard 0 Good 1 Easy 0 if two cards are graded to completion", () => {
    render(
      <StudyView deck={deck} reviews={{}} onGrade={dropOnGrade} now={NOW} />,
    );

    fireEvent.click(screen.getByText("gato"));
    fireEvent.click(screen.getByRole("button", { name: /good/i }));
    fireEvent.click(screen.getByText("hola"));
    fireEvent.click(screen.getByRole("button", { name: /again/i }));

    expect(bodyText()).toMatch(/reviewed\D*2/i);
    expect(bodyText()).toMatch(/again\D*1/i);
    expect(bodyText()).toMatch(/hard\D*0/i);
    expect(bodyText()).toMatch(/good\D*1/i);
    expect(bodyText()).toMatch(/easy\D*0/i);
  });

  it("should show the completion summary and hide the card and grade buttons if every due card is graded away", () => {
    render(
      <StudyView deck={deck} reviews={{}} onGrade={dropOnGrade} now={NOW} />,
    );

    fireEvent.click(screen.getByText("gato"));
    fireEvent.click(screen.getByRole("button", { name: /good/i }));
    fireEvent.click(screen.getByText("hola"));
    fireEvent.click(screen.getByRole("button", { name: /good/i }));

    expect(bodyText()).toMatch(/reviewed\D*2/i);
    expect(bodyText()).toMatch(/accuracy/i);
    expect(bodyText()).toMatch(/\b100\s*%/);
    expect(screen.queryByText("gato")).not.toBeInTheDocument();
    expect(screen.queryByText("hola")).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /again/i }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /good/i }),
    ).not.toBeInTheDocument();
  });
});

describe("StudyView requeued card counts twice (F5 TC-004 / AC-002/E-2)", () => {
  it("should count a same-day requeued card graded twice as two reviews if the session completes", () => {
    const onGrade = vi
      .fn<(cardId: string, grade: Grade) => FsrsCard>()
      .mockReturnValueOnce(fsrsCardDueAt(SAME_DAY_DUE))
      .mockReturnValueOnce(fsrsCardDueAt(NEXT_DAY_DUE))
      .mockReturnValueOnce(fsrsCardDueAt(NEXT_DAY_DUE));
    render(<StudyView deck={deck} reviews={{}} onGrade={onGrade} now={NOW} />);

    fireEvent.click(screen.getByText("gato"));
    fireEvent.click(screen.getByRole("button", { name: /again/i }));

    fireEvent.click(screen.getByText("hola"));
    fireEvent.click(screen.getByRole("button", { name: /good/i }));

    fireEvent.click(screen.getByText("gato"));
    fireEvent.click(screen.getByRole("button", { name: /good/i }));

    expect(bodyText()).toMatch(/reviewed\D*3/i);
    expect(bodyText()).toMatch(/again\D*1/i);
    expect(bodyText()).toMatch(/good\D*2/i);
  });
});

describe("StudyView accuracy (F5 TC-005 / AC-003)", () => {
  it("should report accuracy 75 percent if three cards are Good and one is Again", () => {
    const deck4: Deck = {
      id: "es",
      name: "Spanish",
      cards: [
        { id: "c1", front: "uno", back: "one" },
        { id: "c2", front: "dos", back: "two" },
        { id: "c3", front: "tres", back: "three" },
        { id: "c4", front: "cuatro", back: "four" },
      ],
    };

    render(
      <StudyView deck={deck4} reviews={{}} onGrade={dropOnGrade} now={NOW} />,
    );

    fireEvent.click(screen.getByText("uno"));
    fireEvent.click(screen.getByRole("button", { name: /good/i }));
    fireEvent.click(screen.getByText("dos"));
    fireEvent.click(screen.getByRole("button", { name: /good/i }));
    fireEvent.click(screen.getByText("tres"));
    fireEvent.click(screen.getByRole("button", { name: /good/i }));
    fireEvent.click(screen.getByText("cuatro"));
    fireEvent.click(screen.getByRole("button", { name: /again/i }));

    expect(bodyText()).toMatch(/reviewed\D*4/i);
    expect(bodyText()).toMatch(/good\D*3/i);
    expect(bodyText()).toMatch(/again\D*1/i);
    expect(bodyText()).toMatch(/accuracy/i);
    expect(bodyText()).toMatch(/\b75\s*%/);
  });
});

describe("StudyView accuracy all-Again (F5 E-4 / AC-003)", () => {
  it("should report accuracy 0 percent and still show the summary if every card is graded Again", () => {
    const onGrade = vi
      .fn<(cardId: string, grade: Grade) => FsrsCard>()
      .mockReturnValue(fsrsCardDueAt(NEXT_DAY_DUE));
    render(<StudyView deck={deck} reviews={{}} onGrade={onGrade} now={NOW} />);

    fireEvent.click(screen.getByText("gato"));
    fireEvent.click(screen.getByRole("button", { name: /again/i }));
    fireEvent.click(screen.getByText("hola"));
    fireEvent.click(screen.getByRole("button", { name: /again/i }));

    expect(bodyText()).toMatch(/reviewed\D*2/i);
    expect(bodyText()).toMatch(/again\D*2/i);
    expect(bodyText()).toMatch(/accuracy/i);
    expect(bodyText()).toMatch(/\b0\s*%/);
  });
});

describe("StudyView no summary without work (F5 TC-006/TC-007 / AC-004/AC-005)", () => {
  it("should show no summary if the queue is empty at mount with zero grades", () => {
    const single: Deck = { id: "es", name: "Spanish", cards: [deck.cards[0]] };
    render(
      <StudyView
        deck={single}
        reviews={{ c1: fsrsCardDueAt(FUTURE_DUE) }}
        onGrade={dropOnGrade}
        now={NOW}
      />,
    );

    expect(screen.getByText(/all caught up/i)).toBeInTheDocument();
    expect(bodyText()).not.toMatch(/reviewed\s*\d/i);
    expect(screen.queryByText(/accuracy/i)).not.toBeInTheDocument();
  });

  it("should show no progress readout or summary if the deck has no cards", () => {
    const empty: Deck = { id: "es", name: "Spanish", cards: [] };
    render(
      <StudyView deck={empty} reviews={{}} onGrade={dropOnGrade} now={NOW} />,
    );

    expect(screen.getByText(/no cards to study/i)).toBeInTheDocument();
    expect(bodyText()).not.toMatch(/reviewed\s*\d/i);
    expect(screen.queryByText(/accuracy/i)).not.toBeInTheDocument();
  });
});

const mirrors: Deck = {
  id: "d1",
  name: "Mirrors",
  cards: [
    { id: "c1", front: "hi", back: "cześć" },
    { id: "c2", front: "cześć", back: "hi" },
  ],
};

const flipButton = () => screen.getByRole("button", { name: /flip card/i });

describe("StudyView mirror skip on Again requeue (F3 TC-007 / AC-004)", () => {
  it("should show the kept card again and never its mirror if the kept card is graded Again", () => {
    const onGrade = vi
      .fn<(cardId: string, grade: Grade) => FsrsCard>()
      .mockReturnValueOnce(fsrsCardDueAt(SAME_DAY_DUE))
      .mockReturnValue(fsrsCardDueAt(NEXT_DAY_DUE));
    render(
      <StudyView deck={mirrors} reviews={{}} onGrade={onGrade} now={NOW} />,
    );

    expect(flipButton().textContent).toBe("hi");
    fireEvent.click(flipButton());
    fireEvent.click(screen.getByRole("button", { name: /again/i }));

    expect(flipButton().textContent).toBe("hi");
    fireEvent.click(flipButton());
    fireEvent.click(screen.getByRole("button", { name: /easy/i }));

    expect(screen.getByText(/all caught up/i)).toBeInTheDocument();
    expect(onGrade.mock.calls.map(([cardId]) => cardId)).toEqual(["c1", "c1"]);
  });
});

describe("StudyView skipped mirror stays due (F3 TC-010 / AC-006)", () => {
  it("should grade only the kept card and queue the skipped mirror if the queue is rebuilt with the returned reviews", () => {
    const reviews: ReviewMap = {};
    const onGrade = vi.fn((cardId: string, _grade: Grade) => {
      const next = fsrsCardDueAt(NEXT_DAY_DUE);
      reviews[cardId] = next;
      return next;
    });
    render(
      <StudyView deck={mirrors} reviews={{}} onGrade={onGrade} now={NOW} />,
    );

    fireEvent.click(flipButton());
    fireEvent.click(screen.getByRole("button", { name: /good/i }));

    expect(screen.getByText(/all caught up/i)).toBeInTheDocument();
    expect(onGrade.mock.calls.map(([cardId]) => cardId)).toEqual(["c1"]);
    expect(
      buildStudyQueue(mirrors, reviews, NOW).map((card) => card.id),
    ).toEqual(["c2"]);
  });
});

describe("StudyView counts queued cards only (F3 TC-012 / AC-008)", () => {
  it("should show 2 left and a tally of 2 reviewed if one of three due cards is a skipped mirror", () => {
    const deck3: Deck = {
      id: "d1",
      name: "Mirrors",
      cards: [...mirrors.cards, { id: "c3", front: "dog", back: "pies" }],
    };
    render(
      <StudyView deck={deck3} reviews={{}} onGrade={dropOnGrade} now={NOW} />,
    );

    expect(bodyText()).toMatch(/\b2 left/);

    fireEvent.click(flipButton());
    fireEvent.click(screen.getByRole("button", { name: /easy/i }));
    fireEvent.click(flipButton());
    fireEvent.click(screen.getByRole("button", { name: /easy/i }));

    expect(screen.getByText(/all caught up/i)).toBeInTheDocument();
    expect(screen.getByText("You reviewed 2 cards today.")).toBeInTheDocument();
  });
});

describe("StudyView mirrors skipped log line (F3 TC-014/TC-015 / AC-009)", () => {
  let capture: ReturnType<typeof captureLog>;

  beforeEach(() => {
    capture = captureLog();
  });

  afterEach(() => {
    capture.restore();
  });

  it("should emit exactly one debug line with the deck id and skip count and no card text if a mirror is skipped", () => {
    const secret: Deck = {
      id: "d1",
      name: "Secrets",
      cards: [
        { id: "c1", front: "secret-front", back: "secret-back" },
        { id: "c2", front: "secret-back", back: "secret-front" },
      ],
    };
    render(
      <StudyView deck={secret} reviews={{}} onGrade={dropOnGrade} now={NOW} />,
    );

    expect(capture.withPrefix("study: mirrors skipped")).toEqual([
      { level: "debug", message: "study: mirrors skipped deck=d1 skipped=1" },
    ]);
    for (const line of capture.lines()) {
      expect(line.message).not.toContain("secret-front");
      expect(line.message).not.toContain("secret-back");
    }
  });

  it("should emit no mirrors skipped line for a build that skips nothing if an earlier build skipped a mirror", () => {
    const nearMiss: Deck = {
      id: "d2",
      name: "Near miss",
      cards: [
        { id: "c1", front: "hi", back: "cześć" },
        { id: "c2", front: "cześć", back: "hello" },
      ],
    };
    render(
      <StudyView deck={mirrors} reviews={{}} onGrade={dropOnGrade} now={NOW} />,
    );
    cleanup();
    render(
      <StudyView
        deck={nearMiss}
        reviews={{}}
        onGrade={dropOnGrade}
        now={NOW}
      />,
    );

    expect(
      capture.withPrefix("study: mirrors skipped").map((line) => line.message),
    ).toEqual(["study: mirrors skipped deck=d1 skipped=1"]);
  });
});

const flipCardAndGradeNames = () =>
  screen
    .getAllByRole("button")
    .map((button) => button.getAttribute("aria-label") ?? button.textContent);

describe("StudyView grade order (F2 TC-007 / AC-004)", () => {
  it("should list the grade buttons as Again Hard Good Easy right after Flip card if the card is flipped", () => {
    render(
      <StudyView deck={deck} reviews={{}} onGrade={dropOnGrade} now={NOW} />,
    );

    fireEvent.click(flipButton());

    const names = flipCardAndGradeNames();
    const flipIndex = names.indexOf("Flip card");
    expect(flipIndex).toBeGreaterThanOrEqual(0);
    expect(names.slice(flipIndex + 1)).toEqual([
      "Again",
      "Hard",
      "Good",
      "Easy",
    ]);
  });
});

describe("StudyView grade dispatch per button (F2 TC-008 / AC-005)", () => {
  it.each([
    { label: "Again", rating: Rating.Again, value: 1 },
    { label: "Hard", rating: Rating.Hard, value: 2 },
    { label: "Good", rating: Rating.Good, value: 3 },
    { label: "Easy", rating: Rating.Easy, value: 4 },
  ] as const)(
    "should call onGrade once with c1 and rating $value if the $label button is clicked",
    ({ label, rating, value }) => {
      const onGrade =
        vi.fn<(cardId: string, grade: Grade) => FsrsCard>(dropOnGrade);
      render(
        <StudyView deck={deck} reviews={{}} onGrade={onGrade} now={NOW} />,
      );

      fireEvent.click(flipButton());
      fireEvent.click(screen.getByRole("button", { name: label }));

      expect(rating).toBe(value);
      expect(onGrade).toHaveBeenCalledTimes(1);
      expect(onGrade).toHaveBeenCalledWith("c1", value);
    },
  );
});

function wordDeck(count: number, id = "big"): Deck {
  return {
    id,
    name: "Words",
    cards: Array.from({ length: count }, (_, index) => ({
      id: `w${index + 1}`,
      front: `front-${index + 1}`,
      back: `back-${index + 1}`,
    })),
  };
}

type Schedule = (cardId: string, grade: Grade) => FsrsCard;

function LiveStudy({
  deck: liveDeck,
  sessionSize,
  schedule = dropOnGrade,
}: {
  deck: Deck;
  sessionSize: number;
  schedule?: Schedule;
}) {
  const [reviews, setReviews] = useState<ReviewMap>({});
  const onGrade = (cardId: string, value: Grade): FsrsCard => {
    const next = schedule(cardId, value);
    setReviews((current) => ({ ...current, [cardId]: next }));
    return next;
  };
  return (
    <StudyView
      deck={liveDeck}
      reviews={reviews}
      onGrade={onGrade}
      now={NOW}
      sessionSize={sessionSize}
    />
  );
}

const readout = (reviewed: number, left: number) =>
  new RegExp(`reviewed ${reviewed}\\s*·\\s*${left} left`);

function gradeCurrent(label: "Again" | "Hard" | "Good" | "Easy"): string {
  const front = flipButton().textContent ?? "";
  fireEvent.click(flipButton());
  fireEvent.click(screen.getByRole("button", { name: label }));
  return front;
}

function gradeEasy(times: number): string[] {
  return Array.from({ length: times }, () => gradeCurrent("Easy"));
}

const nextSessionButton = () =>
  screen.queryByRole("button", { name: "Next session" });

describe("StudyView session cap (F1 TC-001 / AC-001)", () => {
  it("should start with the first 10 due cards and show reviewed 0 · 10 left if 25 new cards are due and the size is 10", () => {
    render(<LiveStudy deck={wordDeck(25)} sessionSize={10} />);

    expect(bodyText()).toMatch(readout(0, 10));
    expect(flipButton().textContent).toBe("front-1");
  });
});

describe("StudyView session within the cap (F1 TC-003 / AC-002)", () => {
  it.each([
    { due: 3, size: 10 },
    { due: 3, size: 3 },
  ])(
    "should hold all $due due cards and show $due left if the size is $size",
    ({ due, size }) => {
      render(<LiveStudy deck={wordDeck(due)} sessionSize={size} />);

      expect(bodyText()).toMatch(readout(0, due));
    },
  );
});

describe("StudyView requeue keeps the session slots (F1 TC-004 / AC-003)", () => {
  it("should show 2 left after a same-day Again and never show card 3 if the size is 2 and 3 cards are due", () => {
    const schedule = vi
      .fn<Schedule>()
      .mockReturnValueOnce(fsrsCardDueAt(SAME_DAY_DUE))
      .mockReturnValue(fsrsCardDueAt(NEXT_DAY_DUE));
    render(
      <LiveStudy deck={wordDeck(3)} sessionSize={2} schedule={schedule} />,
    );

    const seen = [gradeCurrent("Again")];
    expect(bodyText()).toMatch(readout(1, 2));
    seen.push(...gradeEasy(2));

    expect(seen).toEqual(["front-1", "front-2", "front-1"]);
    expect(screen.getByText("You reviewed 3 cards today.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /flip card/i })).toBeNull();
  });
});

describe("StudyView size change mid-session (F1 TC-006 / AC-004 / AC-007)", () => {
  it("should keep 9 left after the size drops to 2 and start the next session with 2 cards if one card was graded first", () => {
    const big = wordDeck(15);
    const { rerender } = render(<LiveStudy deck={big} sessionSize={10} />);

    gradeEasy(1);
    rerender(<LiveStudy deck={big} sessionSize={2} />);

    expect(bodyText()).toMatch(readout(1, 9));

    gradeEasy(9);
    fireEvent.click(screen.getByRole("button", { name: "Next session" }));

    expect(bodyText()).toMatch(readout(0, 2));
  });
});

describe("StudyView size change before the first grade (F1 TC-007 / AC-004)", () => {
  it("should rebuild the session to 2 left if the size drops from 10 to 2 before any grade", () => {
    const big = wordDeck(15);
    const { rerender } = render(<LiveStudy deck={big} sessionSize={10} />);

    rerender(<LiveStudy deck={big} sessionSize={2} />);

    expect(bodyText()).toMatch(readout(0, 2));
  });
});

describe("StudyView session complete with cards still due (F1 TC-005/TC-008/TC-009 / AC-005)", () => {
  it("should show 4 more cards due after one Easy grade if the size is 1 and 5 cards are due", () => {
    render(<LiveStudy deck={wordDeck(5)} sessionSize={1} />);

    expect(bodyText()).toMatch(readout(0, 1));
    gradeEasy(1);

    expect(screen.getByText("Session complete")).toBeInTheDocument();
    expect(screen.getByText("4 more cards due.")).toBeInTheDocument();
  });

  it("should show Session complete, 2 more cards due, a Next session button and an Easy 10 tally if 12 are due and 10 are graded Easy", () => {
    render(<LiveStudy deck={wordDeck(12)} sessionSize={10} />);

    gradeEasy(10);

    expect(screen.getByText("Session complete")).toBeInTheDocument();
    expect(screen.queryByText(/all caught up/i)).not.toBeInTheDocument();
    expect(screen.getByText("2 more cards due.")).toBeInTheDocument();
    expect(nextSessionButton()).toBeInTheDocument();
    expect(bodyText()).toMatch(/easy\D*10/i);
    expect(bodyText()).toMatch(/accuracy/i);
  });

  it("should use the singular 1 more card due if 11 are due and the size is 10", () => {
    render(<LiveStudy deck={wordDeck(11)} sessionSize={10} />);

    gradeEasy(10);

    expect(screen.getByText("1 more card due.")).toBeInTheDocument();
  });
});

describe("StudyView session complete with nothing due (F1 TC-010 / AC-006)", () => {
  it("should show All caught up with no due line and no Next session button if all 4 due cards are graded and the size is 10", () => {
    render(<LiveStudy deck={wordDeck(4)} sessionSize={10} />);

    gradeEasy(4);

    expect(screen.getByText("All caught up")).toBeInTheDocument();
    expect(screen.queryByText(/more cards? due/i)).not.toBeInTheDocument();
    expect(nextSessionButton()).not.toBeInTheDocument();
  });
});

describe("StudyView next session (F1 TC-011 / AC-007)", () => {
  it("should show card 11 with reviewed 0 · 2 left and a fresh tally if Next session is pressed after 10 of 12 due cards", () => {
    render(<LiveStudy deck={wordDeck(12)} sessionSize={10} />);
    gradeEasy(10);

    fireEvent.click(screen.getByRole("button", { name: "Next session" }));

    expect(flipButton().textContent).toBe("front-11");
    expect(bodyText()).toMatch(readout(0, 2));

    gradeEasy(2);

    expect(screen.getByText("All caught up")).toBeInTheDocument();
    expect(screen.getByText("You reviewed 2 cards today.")).toBeInTheDocument();
    expect(bodyText()).toMatch(/easy\D*2(?!\d)/i);
  });
});

describe("StudyView Next session touch target (F1 TC-018 / AC-013)", () => {
  it("should give the Next session button the min-h-11 touch height if the summary offers it", () => {
    render(<LiveStudy deck={wordDeck(12)} sessionSize={10} />);
    gradeEasy(10);

    expect(nextSessionButton()).toHaveClass("min-h-11");
  });
});

describe("StudyView next session log line (F1 TC-020 / AC-015)", () => {
  let capture: ReturnType<typeof captureLog>;

  beforeEach(() => {
    capture = captureLog();
  });

  afterEach(() => {
    capture.restore();
  });

  it("should emit exactly one info line with the deck id and card count if Next session is pressed with 2 cards due", () => {
    render(<LiveStudy deck={wordDeck(12, "d7")} sessionSize={10} />);
    gradeEasy(10);

    fireEvent.click(screen.getByRole("button", { name: "Next session" }));

    expect(capture.withPrefix("study: next session")).toEqual([
      { level: "info", message: "study: next session deck=d7 cards=2" },
    ]);
  });
});

describe("StudyView next session hotkey", () => {
  it("should start the next session if N is pressed after 10 of 12 due cards", () => {
    render(<LiveStudy deck={wordDeck(12)} sessionSize={10} />);
    gradeEasy(10);

    fireEvent.keyDown(document, { key: "n", code: "KeyN" });

    expect(flipButton().textContent).toBe("front-11");
    expect(bodyText()).toMatch(readout(0, 2));
  });

  it("should keep the current card and log a skipped line if N is pressed mid-session", () => {
    const capture = captureLog();
    render(<LiveStudy deck={wordDeck(12)} sessionSize={10} />);

    fireEvent.keyDown(document, { key: "n", code: "KeyN" });

    expect(flipButton().textContent).toBe("front-1");
    expect(capture.withPrefix("study: next session")).toEqual([
      {
        level: "info",
        message: "study: next session skipped deck=big reason=in-session",
      },
    ]);
    capture.restore();
  });
});
