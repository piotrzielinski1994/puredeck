import { GraduationCap } from "lucide-react";
import { CardGrid } from "@/components/workspace/card-grid";
import type { CardChange } from "@/components/workspace/workspace-context";
import {
  withCardAdded,
  withCardEdited,
  withCardRemoved,
} from "@/lib/workspace/deck-ops";
import type { Card, Deck } from "@/lib/workspace/model";

export function DeckView({
  deck,
  onStudy,
  onSaveDeck,
}: {
  deck: Deck;
  onStudy?: () => void;
  onSaveDeck?: (deck: Deck, change?: CardChange) => void;
}) {
  const onEditCard = (
    id: string,
    patch: Partial<Pick<Card, "front" | "back">>,
  ): void =>
    onSaveDeck?.(withCardEdited(deck, id, patch), { kind: "edit", cardId: id });
  const onRemoveCard = (id: string): void =>
    onSaveDeck?.(withCardRemoved(deck, id), { kind: "remove", cardId: id });
  const onAddCard = (front: string, back: string): void => {
    const added = withCardAdded(deck, front, back);
    const cardId = added.cards[added.cards.length - 1]?.id ?? "";
    onSaveDeck?.(added, { kind: "add", cardId });
  };

  return (
    <div className="flex h-full flex-col">
      <div className="flex h-10 shrink-0 items-stretch border-b bg-muted/30">
        <div className="flex flex-1 items-center gap-2 px-3 text-sm font-semibold">
          {deck.name}
          <span className="font-normal text-muted-foreground">
            {deck.cards.length} cards
          </span>
        </div>
        <button
          type="button"
          aria-label="Study"
          title="Study"
          onClick={onStudy}
          className="flex h-full w-10 items-center justify-center border-l bg-primary text-primary-foreground hover:brightness-90"
        >
          <GraduationCap className="size-4" />
        </button>
      </div>
      <div className="min-h-0 flex-1 overflow-auto">
        <CardGrid
          cards={deck.cards}
          onEditCard={onEditCard}
          onRemoveCard={onRemoveCard}
          onAddCard={onAddCard}
        />
      </div>
    </div>
  );
}
