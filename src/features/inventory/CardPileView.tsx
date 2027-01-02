import type { DragEvent } from "react";
import { GameCardFace } from "../../components/GameCardFace";
import { getCardDefinition } from "../../game/content/cards";
import type { CardInstance } from "../../game/model/types";

export interface CardPile {
  definitionId: string;
  cards: CardInstance[];
}

/** Agrupa las copias iguales, en el orden en que aparecen. */
export function groupCards(cards: readonly CardInstance[]): CardPile[] {
  const piles = new Map<string, CardPile>();
  for (const card of cards) {
    const pile = piles.get(card.definitionId);
    if (pile) pile.cards.push(card);
    else piles.set(card.definitionId, { definitionId: card.definitionId, cards: [card] });
  }
  return [...piles.values()];
}

interface CardPileViewProps {
  pile: CardPile;
  className?: string;
  /** Copias activas (inventario) o elegidas (altar). */
  activeIds: ReadonlySet<string>;
  cardClassName: (active: boolean) => string;
  /** Las inactivas solo se arrastran si se indica. */
  dragInactive?: boolean;
  /** La cantidad ya se muestra fuera de la pila. */
  hideCount?: boolean;
  copyLabel: (name: string, index: number, total: number, active: boolean) => string;
  /** Dato breve en el pie de cada carta. */
  note?: string;
  /** `index` 0 es la carta superior. */
  onCardClick: (card: CardInstance, index: number) => void;
  onCardDragStart: (event: DragEvent<HTMLButtonElement>, card: CardInstance) => void;
  onCardDragEnd?: () => void;
}

/** Copias iguales de una carta, ladeadas y apiladas, con su cantidad. Lo usan el inventario y el altar. */
export function CardPileView({ pile, className = "", activeIds, cardClassName, dragInactive = false, hideCount = false, copyLabel, note, onCardClick, onCardDragStart, onCardDragEnd }: CardPileViewProps) {
  return (
    <div className={`inventory-card-pile ${className}`} style={{ width: 132 + Math.max(0, pile.cards.length - 1) * 20 }}>
      {pile.cards.map((card, index) => {
        const active = activeIds.has(card.instanceId);
        return <button
          key={card.instanceId}
          data-card-id={card.instanceId}
          type="button"
          className={`card-preview playable-card inventory-pile-card ${cardClassName(active)} ${index === 0 ? "inventory-pile-top" : "inventory-pile-back"}`}
          style={{ left: index * 20, zIndex: index === 0 ? pile.cards.length + 1 : pile.cards.length - index, transform: `rotate(${Math.min(index, 5) * 1.15 - 2}deg)` }}
          aria-label={copyLabel(getCardDefinition(card.definitionId).name, index + 1, pile.cards.length, active)}
          aria-pressed={active}
          draggable={active || dragInactive}
          onClick={(event) => { event.stopPropagation(); onCardClick(card, index); }}
          onDragStart={(event) => onCardDragStart(event, card)}
          onDragEnd={onCardDragEnd}
        >
          <GameCardFace card={card} note={note} />
          {index === 0 && !hideCount && <span className="inventory-pile-count">×{pile.cards.length}</span>}
        </button>;
      })}
    </div>
  );
}

/** Ids de las cartas arrastradas desde una pila; vacío si lo que se suelta no es una carta. */
export function readDraggedCardIds(event: DragEvent<HTMLElement>): string[] {
  try {
    const ids: unknown = JSON.parse(event.dataTransfer.getData("text/plain"));
    return Array.isArray(ids) && ids.every((id): id is string => typeof id === "string") ? ids : [];
  } catch {
    return [];
  }
}

export function writeDraggedCardIds(event: DragEvent<HTMLElement>, cardIds: readonly string[]): void {
  event.dataTransfer.setData("text/plain", JSON.stringify(cardIds));
  event.dataTransfer.effectAllowed = "move";
}
