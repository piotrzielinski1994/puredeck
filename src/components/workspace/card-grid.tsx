import { cn } from "@pziel/pureui";
import { Trash2 } from "lucide-react";
import { useLayoutEffect, useRef, useState } from "react";
import type { Card } from "@/lib/workspace/model";

const CELL = "border-r border-b border-border bg-background";
const INPUT =
  "h-9 w-full bg-background px-2.5 font-mono text-xs text-foreground outline-none placeholder:text-muted-foreground focus-visible:ring-1 focus-visible:ring-ring focus-visible:ring-inset";
const NO_AUTOFILL = {
  autoComplete: "off",
  autoCorrect: "off",
  autoCapitalize: "off",
  spellCheck: false,
} as const;
const COLUMNS = { gridTemplateColumns: "1fr 1fr 2.25rem" };
const ROW_HEIGHT = 37;
const OVERSCAN_ROWS = 8;
const UNMEASURED_VIEWPORT_ROWS = 40;

type RowWindow = { first: number; last: number };

function rowWindow(scrollTop: number, viewportHeight: number): RowWindow {
  const top = Math.floor(scrollTop / ROW_HEIGHT);
  const viewportRows =
    viewportHeight > 0
      ? Math.ceil(viewportHeight / ROW_HEIGHT)
      : UNMEASURED_VIEWPORT_ROWS;
  return {
    first: Math.max(0, top - OVERSCAN_ROWS),
    last: top + viewportRows + OVERSCAN_ROWS,
  };
}

type CardGridProps = {
  cards: Card[];
  onEditCard: (
    id: string,
    patch: Partial<Pick<Card, "front" | "back">>,
  ) => void;
  onRemoveCard: (id: string) => void;
  onAddCard: (front: string, back: string) => void;
};

export function CardGrid({
  cards,
  onEditCard,
  onRemoveCard,
  onAddCard,
}: CardGridProps) {
  const [front, setFront] = useState("");
  const [back, setBack] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState<RowWindow>(() => rowWindow(0, 0));
  const [focusedId, setFocusedId] = useState<string | null>(null);

  const measure = (): void => {
    const element = scrollRef.current;
    if (!element) {
      return;
    }
    const next = rowWindow(element.scrollTop, element.clientHeight);
    setVisible((current) =>
      current.first === next.first && current.last === next.last
        ? current
        : next,
    );
  };

  useLayoutEffect(() => {
    const element = scrollRef.current;
    if (!element) {
      return;
    }
    setVisible(rowWindow(element.scrollTop, element.clientHeight));
    const observer = new ResizeObserver(() =>
      setVisible(rowWindow(element.scrollTop, element.clientHeight)),
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const rowIndexes: number[] = [];
  for (
    let index = visible.first;
    index < Math.min(visible.last, cards.length);
    index++
  ) {
    rowIndexes.push(index);
  }
  const focusedIndex =
    focusedId === null ? -1 : cards.findIndex((card) => card.id === focusedId);
  if (
    focusedIndex !== -1 &&
    (focusedIndex < visible.first || focusedIndex >= visible.last)
  ) {
    rowIndexes.push(focusedIndex);
  }

  const commitAdd = (): void => {
    const trimmedFront = front.trim();
    const trimmedBack = back.trim();
    if (trimmedFront === "" || trimmedBack === "") {
      return;
    }
    onAddCard(trimmedFront, trimmedBack);
    setFront("");
    setBack("");
  };

  const handleAddKeyDown = (
    event: React.KeyboardEvent<HTMLInputElement>,
  ): void => {
    if (event.key === "Enter") {
      event.preventDefault();
      commitAdd();
    }
  };

  const commitEdit = (
    card: Card,
    field: "front" | "back",
    value: string,
  ): void => {
    if (value === card[field]) {
      return;
    }
    onEditCard(card.id, { [field]: value });
  };

  return (
    <div
      ref={scrollRef}
      role="grid"
      aria-label="Cards"
      onScroll={measure}
      className="h-full overflow-auto"
    >
      <div className="border-t border-l border-border">
        <div className="relative" style={{ height: cards.length * ROW_HEIGHT }}>
          {rowIndexes.map((index) => {
            const card = cards[index];
            return (
              <div
                key={card.id}
                className="absolute inset-x-0 grid"
                style={{
                  ...COLUMNS,
                  top: index * ROW_HEIGHT,
                  height: ROW_HEIGHT,
                }}
              >
                <div className={CELL}>
                  <input
                    aria-label={`Front of ${card.front}`}
                    defaultValue={card.front}
                    onFocus={() => setFocusedId(card.id)}
                    onBlur={(event) => {
                      setFocusedId(null);
                      commitEdit(card, "front", event.target.value);
                    }}
                    className={INPUT}
                    {...NO_AUTOFILL}
                  />
                </div>
                <div className={CELL}>
                  <input
                    aria-label={`Back of ${card.front}`}
                    defaultValue={card.back}
                    onFocus={() => setFocusedId(card.id)}
                    onBlur={(event) => {
                      setFocusedId(null);
                      commitEdit(card, "back", event.target.value);
                    }}
                    className={INPUT}
                    {...NO_AUTOFILL}
                  />
                </div>
                <div className={cn(CELL, "flex items-center justify-center")}>
                  <button
                    type="button"
                    aria-label={`Remove ${card.front}`}
                    onClick={() => onRemoveCard(card.id)}
                    onFocus={() => setFocusedId(card.id)}
                    onBlur={() => setFocusedId(null)}
                    className="flex items-center text-muted-foreground hover:text-foreground"
                  >
                    <Trash2 className="size-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
        <div className="grid" style={COLUMNS}>
          <div className={CELL}>
            <input
              aria-label="New card front"
              placeholder="front"
              value={front}
              onChange={(event) => setFront(event.target.value)}
              onBlur={commitAdd}
              onKeyDown={handleAddKeyDown}
              className={INPUT}
              {...NO_AUTOFILL}
            />
          </div>
          <div className={CELL}>
            <input
              aria-label="New card back"
              placeholder="back"
              value={back}
              onChange={(event) => setBack(event.target.value)}
              onBlur={commitAdd}
              onKeyDown={handleAddKeyDown}
              className={INPUT}
              {...NO_AUTOFILL}
            />
          </div>
          <div className={CELL} />
        </div>
      </div>
    </div>
  );
}
