import { cn } from "@pziel/pureui";
import { useEffect, useMemo, useRef, useState } from "react";
import { log } from "@/lib/logging/log";
import { DEFAULT_SESSION_SIZE } from "@/lib/settings/settings";
import { useViewActions } from "@/lib/shortcuts/use-view-actions";
import {
  type Card as FsrsCard,
  type Grade,
  Rating,
  type ReviewMap,
} from "@/lib/study/fsrs";
import { buildStudyQueue, nowDate, planStudyQueue } from "@/lib/study/queue";
import type { Card, Deck } from "@/lib/workspace/model";

const GRADES = [
  ["Again", Rating.Again],
  ["Hard", Rating.Hard],
  ["Good", Rating.Good],
  ["Easy", Rating.Easy],
] as const satisfies readonly (readonly [string, Grade])[];

const ZERO_TALLY: Record<Grade, number> = {
  [Rating.Again]: 0,
  [Rating.Hard]: 0,
  [Rating.Good]: 0,
  [Rating.Easy]: 0,
};

function isSameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

export function StudyView({
  deck,
  reviews,
  onGrade,
  now: nowProp,
  sessionSize = DEFAULT_SESSION_SIZE,
}: {
  deck: Deck;
  reviews: ReviewMap;
  onGrade: (cardId: string, grade: Grade) => FsrsCard;
  now?: Date;
  sessionSize?: number;
}) {
  const [now, setNow] = useState(() => nowProp ?? nowDate());
  const [graded, setGraded] = useState<ReviewMap>({});
  const known = useMemo(() => ({ ...reviews, ...graded }), [reviews, graded]);
  const studiedIds = useMemo(() => new Set(Object.keys(graded)), [graded]);
  const [queue, setQueue] = useState<Card[]>(() =>
    buildStudyQueue(deck, reviews, now, sessionSize),
  );
  const [isFlipped, setIsFlipped] = useState(false);
  const [tally, setTally] = useState<Record<Grade, number>>(ZERO_TALLY);
  const hasGraded = useRef(false);

  useEffect(() => {
    if (hasGraded.current) {
      return;
    }
    const plan = planStudyQueue(deck, known, now, sessionSize, studiedIds);
    if (plan.skipped > 0) {
      log.debug(
        `study: mirrors skipped deck=${deck.id} skipped=${plan.skipped}`,
      );
    }
    setQueue(plan.cards);
  }, [deck, known, now, sessionSize, studiedIds]);

  const card = queue[0];

  const flip = () => {
    if (!card) {
      log.info(`study: flip skipped deck=${deck.id} reason=no-card`);
      return;
    }
    if (isFlipped) {
      return;
    }
    log.info(`study: flip card=${card.id}`);
    setIsFlipped(true);
  };

  const grade = (value: Grade) => {
    if (!card || !isFlipped) {
      log.info(
        `study: grade skipped deck=${deck.id} reason=${card ? "not-flipped" : "no-card"}`,
      );
      return;
    }
    hasGraded.current = true;
    setIsFlipped(false);
    setTally((current) => ({ ...current, [value]: current[value] + 1 }));
    const scheduled = onGrade(card.id, value);
    setGraded((current) => ({ ...current, [card.id]: scheduled }));
    setQueue((current) =>
      isSameDay(scheduled.due, now)
        ? [...current.slice(1), current[0]]
        : current.slice(1),
    );
  };

  const startNextSession = () => {
    const at = nowProp ?? nowDate();
    const plan = planStudyQueue(deck, known, at, sessionSize, studiedIds);
    if (card || plan.cards.length === 0) {
      log.info(
        `study: next session skipped deck=${deck.id} reason=${card ? "in-session" : "none-due"}`,
      );
      return;
    }
    log.info(`study: next session deck=${deck.id} cards=${plan.cards.length}`);
    hasGraded.current = false;
    setNow(at);
    setQueue(plan.cards);
    setTally(ZERO_TALLY);
    setIsFlipped(false);
  };

  const reviewed =
    tally[Rating.Again] +
    tally[Rating.Hard] +
    tally[Rating.Good] +
    tally[Rating.Easy];
  const accuracy =
    reviewed === 0
      ? 0
      : Math.round(((reviewed - tally[Rating.Again]) / reviewed) * 100);

  useViewActions({
    "flip-card": flip,
    "grade-again": () => grade(Rating.Again),
    "grade-hard": () => grade(Rating.Hard),
    "grade-good": () => grade(Rating.Good),
    "grade-easy": () => grade(Rating.Easy),
    "next-study-session": startNextSession,
  });

  if (deck.cards.length === 0) {
    return (
      <div className="flex h-full items-center justify-center text-muted-foreground">
        No cards to study.
      </div>
    );
  }

  if (!card) {
    if (reviewed === 0) {
      return (
        <div className="flex h-full flex-col items-center justify-center gap-2 text-center text-muted-foreground">
          <p className="text-base font-medium text-foreground">All caught up</p>
          <p>No cards due for review.</p>
        </div>
      );
    }
    const remaining = planStudyQueue(
      deck,
      known,
      nowProp ?? nowDate(),
      Number.POSITIVE_INFINITY,
      studiedIds,
    ).cards.length;
    return (
      <div className="flex h-full flex-col items-center justify-center gap-5 p-6 text-center text-muted-foreground">
        <div className="flex flex-col gap-1">
          <p className="text-base font-medium text-foreground">
            {remaining > 0 ? "Session complete" : "All caught up"}
          </p>
          <p>{`You reviewed ${reviewed} ${reviewed === 1 ? "card" : "cards"} today.`}</p>
        </div>
        <dl className="grid grid-cols-2 gap-x-8 gap-y-1 text-sm">
          {GRADES.map(([label, value]) => (
            <div
              key={label}
              className="flex items-center justify-between gap-4"
            >
              <dt>{label}</dt>
              <dd className="font-medium text-foreground">{tally[value]}</dd>
            </div>
          ))}
        </dl>
        <p className="text-sm">{`Accuracy ${accuracy}%`}</p>
        {remaining > 0 && (
          <>
            <p>{`${remaining} more ${remaining === 1 ? "card" : "cards"} due.`}</p>
            <button
              type="button"
              onClick={startNextSession}
              className="min-h-11 border bg-primary px-4 py-1.5 text-sm font-medium text-primary-foreground hover:brightness-90 md:min-h-0"
            >
              Next session
            </button>
          </>
        )}
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col items-center justify-center gap-5 p-6">
      <p className="text-xs tracking-wide text-muted-foreground">
        {`reviewed ${reviewed}`} &middot; {`${queue.length} left`}
      </p>
      <button
        type="button"
        aria-label="Flip card"
        onClick={flip}
        className="flex min-h-52 w-full max-w-md flex-col items-center justify-center gap-4 border bg-card p-8"
      >
        <span className="text-3xl font-medium">{card.front}</span>
        {isFlipped && (
          <>
            <span className="h-px w-14 bg-border" />
            <span className="text-xl text-muted-foreground">{card.back}</span>
          </>
        )}
      </button>
      {isFlipped && (
        <div className="grid w-full max-w-md grid-cols-3 gap-2 md:flex md:w-auto md:max-w-none md:flex-wrap md:justify-center">
          {GRADES.map(([label, value]) => (
            <button
              key={label}
              type="button"
              onClick={() => grade(value)}
              className={cn(
                "min-h-11 min-w-20 border px-3 py-1.5 text-center text-sm font-medium hover:bg-accent md:min-h-0",
                value === Rating.Again && "order-last col-span-3 md:order-none",
              )}
            >
              {label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
