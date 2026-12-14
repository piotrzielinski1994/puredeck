import type { Card as FsrsCard, ReviewMap } from "@/lib/study/fsrs";
import type { Card, Deck } from "@/lib/workspace/model";

export function nowDate(): Date {
  return new Date();
}

export function isDue(review: FsrsCard | undefined, now: Date): boolean {
  if (!review) {
    return true;
  }
  return review.due.getTime() <= now.getTime();
}

export type StudyQueue = { cards: Card[]; skipped: number };

function norm(value: string): string {
  return value.normalize("NFC").trim().toLowerCase();
}

function directionKey(from: string, to: string): string {
  return JSON.stringify([norm(from), norm(to)]);
}

export function planStudyQueue(
  deck: Deck,
  reviews: ReviewMap,
  now: Date,
  limit: number = Number.POSITIVE_INFINITY,
  studiedIds: ReadonlySet<string> = new Set(),
): StudyQueue {
  const due = deck.cards.filter((card) => isDue(reviews[card.id], now));
  const queued = new Set<string>(
    deck.cards
      .filter((card) => studiedIds.has(card.id))
      .map((card) => directionKey(card.front, card.back)),
  );
  const cards = due.filter((card) => {
    if (
      !studiedIds.has(card.id) &&
      queued.has(directionKey(card.back, card.front))
    ) {
      return false;
    }
    queued.add(directionKey(card.front, card.back));
    return true;
  });
  return { cards: cards.slice(0, limit), skipped: due.length - cards.length };
}

export function buildStudyQueue(
  deck: Deck,
  reviews: ReviewMap,
  now: Date,
  limit?: number,
): Card[] {
  return planStudyQueue(deck, reviews, now, limit).cards;
}
