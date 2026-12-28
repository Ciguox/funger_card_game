import { useState, type DragEvent } from "react";
import { GameCardFace } from "../../components/GameCardFace";
import { getCardDefinition } from "../../game/content/cards";
import type { CardInstance, RunState } from "../../game/model/types";
import { getCardMoveError } from "../../game/run/run";

interface InventoryModalProps {
  run: RunState;
  onMove: (cardIds: string[], destinationId: string) => void;
  onClose: () => void;
}

interface CardPile {
  definitionId: string;
  cards: CardInstance[];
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
      setMessage("Activa al menos una carta de la pila.");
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

  function readDraggedIds(event: DragEvent<HTMLElement>): string[] {
    try {
      const ids: unknown = JSON.parse(event.dataTransfer.getData("text/plain"));
      return Array.isArray(ids) && ids.every((id): id is string => typeof id === "string") ? ids : [];
    } catch {
      return [];
    }
  }

  function acceptDrop(event: DragEvent<HTMLElement>, destinationId: string) {
    event.preventDefault();
    event.stopPropagation();
    moveSelection(destinationId, readDraggedIds(event));
  }

  function prepareDrag(sourceId: string, pile: CardPile, cardIds: string[]) {
    setSelection({ sourceId, definitionId: pile.definitionId, activeCardIds: cardIds });
    setMessage("");
  }

  return (
    <div className="inventory-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section className="inventory-modal" role="dialog" aria-modal="true" aria-labelledby="inventory-modal-title">
        <header className="inventory-modal-heading">
          <button className="room-modal-close" aria-label="Cerrar inventario" onClick={onClose}>×</button>
        </header>
        <div className="inventory-modal-content">
          <section
            className={`inventory-general inventory-drop-zone ${selection && selection.sourceId !== "inventory" ? "inventory-drop-ready" : ""}`}
            onClick={() => { if (selection && selection.sourceId !== "inventory") moveSelection("inventory"); }}
            onDragOver={(event) => { event.preventDefault(); event.dataTransfer.dropEffect = "move"; }}
            onDrop={(event) => acceptDrop(event, "inventory")}
          >
            <header><h3 id="inventory-modal-title">Inventario</h3><span>{run.inventory.length}/99</span></header>
            <div className="inventory-pile-row">
              {groupCards(run.inventory).map((pile) => <InventoryCardPile key={pile.definitionId} pile={pile} sourceId="inventory" ownerName="Inventario" selection={selection} onActivate={activatePile} onDragStart={prepareDrag} />)}
              {run.inventory.length === 0 && <p className="inventory-empty">No hay cartas guardadas.</p>}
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
              <header><h3>{character.name}{!character.alive && <small className="inventory-dead-label"> · Caído</small>}</h3><span>{character.deck.length}/15 cartas</span></header>
              {character.alive && <p className="inventory-help">{selection && selection.sourceId !== character.id ? "Pulsa esta fila o suelta aquí para recibir las cartas activas." : "Pulsa una pila para seleccionarla; las cartas traseras alternan su estado."}</p>}
              <div className="inventory-pile-row">
                {groupCards(character.deck).map((pile) => <InventoryCardPile key={pile.definitionId} pile={pile} sourceId={character.id} ownerName={character.name} selection={selection} onActivate={activatePile} onDragStart={prepareDrag} />)}
                {character.deck.length === 0 && <p className="inventory-empty">Mazo vacío.</p>}
              </div>
            </section>)}
            {Array.from({ length: Math.max(0, 4 - run.party.length) }, (_, index) => <section key={`empty-inventory-slot-${index}`} className="inventory-character-row inventory-character-empty"><header><h3>Espacio disponible</h3><span>0/15 cartas</span></header></section>)}
          </div>
        </div>
        <footer className="inventory-modal-footer">
          <span>{selection ? `${selection.activeCardIds.length} cartas activas para mover` : "Selecciona una pila o arrástrala a otra fila."}</span>
          {message && <strong role="status">{message}</strong>}
        </footer>
      </section>
    </div>
  );
}

function InventoryCardPile({ pile, sourceId, ownerName, selection, onActivate, onDragStart }: {
  pile: CardPile;
  sourceId: string;
  ownerName: string;
  selection: CardSelection | null;
  onActivate: (sourceId: string, pile: CardPile, cardId?: string) => void;
  onDragStart: (sourceId: string, pile: CardPile, cardIds: string[]) => void;
}) {
  const isSelected = selection?.sourceId === sourceId && selection.definitionId === pile.definitionId;
  const activeIds = isSelected ? new Set(selection.activeCardIds) : new Set(pile.cards.map((card) => card.instanceId));
  const width = 132 + Math.max(0, pile.cards.length - 1) * 20;

  function handleDragStart(event: DragEvent<HTMLButtonElement>, cardId: string) {
    const active = isSelected ? selection.activeCardIds : pile.cards.map((card) => card.instanceId);
    const selectedIds = active.includes(cardId) ? active : [cardId];
    onDragStart(sourceId, pile, selectedIds);
    event.dataTransfer.setData("text/plain", JSON.stringify(selectedIds));
    event.dataTransfer.effectAllowed = "move";
  }

  return (
    <div className={`inventory-card-pile ${isSelected ? "inventory-pile-selected" : ""}`} style={{ width }}>
      {pile.cards.map((card, index) => {
        const active = activeIds.has(card.instanceId);
        return <button
          key={card.instanceId}
          type="button"
          className={`card-preview playable-card inventory-pile-card ${sourceId === "inventory" ? "inventory-stored-card" : ""} ${active ? "" : "inventory-card-inactive"} ${index === 0 ? "inventory-pile-top" : "inventory-pile-back"}`}
          style={{ left: index * 20, zIndex: index === 0 ? pile.cards.length + 1 : pile.cards.length - index, transform: `rotate(${Math.min(index, 5) * 1.15 - 2}deg)` }}
          aria-label={`${getCardDefinition(card.definitionId).name}, copia ${index + 1} de ${pile.cards.length}${active ? " activa" : " desactivada"}`}
          aria-pressed={active}
          draggable={active}
          onClick={(event) => { event.stopPropagation(); onActivate(sourceId, pile, index === 0 ? undefined : card.instanceId); }}
          onDragStart={(event) => handleDragStart(event, card.instanceId)}
        >
          <GameCardFace card={card} ownerName={ownerName} />
          {index === 0 && <span className="inventory-pile-count">×{pile.cards.length}</span>}
        </button>;
      })}
    </div>
  );
}

function groupCards(cards: CardInstance[]): CardPile[] {
  const piles = new Map<string, CardPile>();
  for (const card of cards) {
    const pile = piles.get(card.definitionId);
    if (pile) pile.cards.push(card);
    else piles.set(card.definitionId, { definitionId: card.definitionId, cards: [card] });
  }
  return [...piles.values()];
}
