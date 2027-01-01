import { useState, type DragEvent } from "react";
import { MAX_INVENTORY_SIZE, MAX_PARTY_SIZE } from "../../game/content/items";
import type { RunState } from "../../game/model/types";
import { getCardMoveError } from "../../game/run/run";
import { t } from "../../i18n";
import { CardPileView, groupCards, readDraggedCardIds, writeDraggedCardIds, type CardPile } from "./CardPileView";

interface InventoryModalProps {
  run: RunState;
  onMove: (cardIds: string[], destinationId: string) => void;
  onClose: () => void;
}

interface CardSelection {
  sourceId: string;
  definitionId: string;
  activeCardIds: string[];
}

export function InventoryModal({ run, onMove, onClose }: InventoryModalProps) {
  const [selection, setSelection] = useState<CardSelection | null>(null);
  const [message, setMessage] = useState("");

  function activatePile(sourceId: string, pile: CardPile, cardId?: string) {
    setMessage("");
    const samePile = selection?.sourceId === sourceId && selection.definitionId === pile.definitionId;
    if (sourceId !== "inventory" && cardId) {
      const error = getCardMoveError(run, [cardId], "inventory");
      if (error) {
        setMessage(error);
        return;
      }
      onMove([cardId], "inventory");
      setSelection((current) => current?.sourceId === sourceId && current.definitionId === pile.definitionId
        ? { ...current, activeCardIds: current.activeCardIds.filter((id) => id !== cardId) }
        : null);
      return;
    }
    if (sourceId !== "inventory" && !cardId && samePile && selection.activeCardIds.length > 0) {
      moveSelection("inventory", selection.activeCardIds);
      return;
    }
    setSelection((current) => {
      const isSamePile = current?.sourceId === sourceId && current.definitionId === pile.definitionId;
      if (!isSamePile) return { sourceId, definitionId: pile.definitionId, activeCardIds: pile.cards.map((card) => card.instanceId) };
      if (!cardId) return { ...current, activeCardIds: pile.cards.map((card) => card.instanceId) };
      const active = new Set(current.activeCardIds);
      if (active.has(cardId)) active.delete(cardId);
      else active.add(cardId);
      return { ...current, activeCardIds: pile.cards.map((card) => card.instanceId).filter((id) => active.has(id)) };
    });
  }

  function moveSelection(destinationId: string, cardIds = selection?.activeCardIds ?? []) {
    if (cardIds.length === 0) {
      setMessage(t.inventory.activateOne);
      return;
    }
    const error = getCardMoveError(run, cardIds, destinationId);
    if (error) {
      setMessage(error);
      return;
    }
    onMove(cardIds, destinationId);
    setSelection(null);
    setMessage("");
  }

  function acceptDrop(event: DragEvent<HTMLElement>, destinationId: string) {
    event.preventDefault();
    event.stopPropagation();
    moveSelection(destinationId, readDraggedCardIds(event));
  }

  function prepareDrag(sourceId: string, pile: CardPile, cardIds: string[]) {
    setSelection({ sourceId, definitionId: pile.definitionId, activeCardIds: cardIds });
    setMessage("");
  }

  return (
    <div className="inventory-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section className="inventory-modal" role="dialog" aria-modal="true" aria-labelledby="inventory-modal-title">
        <header className="inventory-modal-heading">
          <button className="room-modal-close" aria-label={t.inventory.close} onClick={onClose}>×</button>
        </header>
        <div className="inventory-modal-content">
          <section
            className={`inventory-general inventory-drop-zone ${selection && selection.sourceId !== "inventory" ? "inventory-drop-ready" : ""}`}
            onClick={() => { if (selection && selection.sourceId !== "inventory") moveSelection("inventory"); }}
            onDragOver={(event) => { event.preventDefault(); event.dataTransfer.dropEffect = "move"; }}
            onDrop={(event) => acceptDrop(event, "inventory")}
          >
            <header><h3 id="inventory-modal-title">{t.common.inventory}</h3><span>{run.inventory.length}/{MAX_INVENTORY_SIZE}</span></header>
            <div className="inventory-pile-row">
              {groupCards(run.inventory).map((pile) => <InventoryCardPile key={pile.definitionId} pile={pile} sourceId="inventory" selection={selection} onActivate={activatePile} onDragStart={prepareDrag} />)}
              {run.inventory.length === 0 && <p className="inventory-empty">{t.inventory.noCards}</p>}
            </div>
          </section>

          <div className="inventory-party-rows">
            {run.party.map((character) => <section
              key={character.id}
              className={`inventory-character-row inventory-drop-zone ${!character.alive ? "inventory-character-dead" : ""} ${selection && selection.sourceId !== character.id && character.alive ? "inventory-drop-ready" : ""}`}
              onClick={() => { if (character.alive && selection && selection.sourceId !== character.id) moveSelection(character.id); }}
              onDragOver={(event) => { if (character.alive) { event.preventDefault(); event.dataTransfer.dropEffect = "move"; } }}
              onDrop={(event) => { if (character.alive) acceptDrop(event, character.id); }}
            >
              <header><h3>{character.name}{!character.alive && <small className="inventory-dead-label"> · {t.inventory.fallen}</small>}</h3><span>{t.inventory.deckCount(character.deck.length)}</span></header>
              <div className="inventory-pile-row">
                {groupCards(character.deck).map((pile) => <InventoryCardPile key={pile.definitionId} pile={pile} sourceId={character.id} selection={selection} onActivate={activatePile} onDragStart={prepareDrag} />)}
                {character.deck.length === 0 && <p className="inventory-empty">{t.inventory.emptyDeck}</p>}
              </div>
            </section>)}
            {Array.from({ length: Math.max(0, MAX_PARTY_SIZE - run.party.length) }, (_, index) => <section key={`empty-inventory-slot-${index}`} className="inventory-character-row inventory-character-empty"><header><h3>{t.inventory.availableSlot}</h3></header></section>)}
          </div>
        </div>
        <footer className="inventory-modal-footer">
          <span>{selection ? t.inventory.activeCards(selection.activeCardIds.length) : t.inventory.selectOrDrag}</span>
          {message && <strong role="status">{message}</strong>}
        </footer>
      </section>
    </div>
  );
}

function InventoryCardPile({ pile, sourceId, selection, onActivate, onDragStart }: {
  pile: CardPile;
  sourceId: string;
  selection: CardSelection | null;
  onActivate: (sourceId: string, pile: CardPile, cardId?: string) => void;
  onDragStart: (sourceId: string, pile: CardPile, cardIds: string[]) => void;
}) {
  const isSelected = selection?.sourceId === sourceId && selection.definitionId === pile.definitionId;
  const activeIds = isSelected ? new Set(selection.activeCardIds) : new Set(pile.cards.map((card) => card.instanceId));

  function handleDragStart(event: DragEvent<HTMLButtonElement>, cardId: string) {
    const active = isSelected ? selection.activeCardIds : pile.cards.map((card) => card.instanceId);
    const selectedIds = active.includes(cardId) ? active : [cardId];
    onDragStart(sourceId, pile, selectedIds);
    writeDraggedCardIds(event, selectedIds);
  }

  return <CardPileView
    pile={pile}
    className={isSelected ? "inventory-pile-selected" : ""}
    activeIds={activeIds}
    cardClassName={(active) => `${sourceId === "inventory" ? "inventory-stored-card" : ""} ${active ? "" : "inventory-card-inactive"}`}
    copyLabel={t.inventory.copyLabel}
    onCardClick={(card, index) => onActivate(sourceId, pile, index === 0 ? undefined : card.instanceId)}
    onCardDragStart={(event, card) => handleDragStart(event, card.instanceId)}
  />;
}
