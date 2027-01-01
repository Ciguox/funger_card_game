import { useEffect, useRef, useState, type DragEvent } from "react";
import { getEventArt } from "../../components/art";
import { GameCardFace } from "../../components/GameCardFace";
import { motionMs } from "../../components/motion";
import { EVENT_DEFINITIONS } from "../../game/content/events";
import type { CardInstance, RunState } from "../../game/model/types";
import { getBossRoundLimit, getSacrificeCandidates, getSacrificeDelay, getSacrificesLeft } from "../../game/run/run";
import { t } from "../../i18n";
import { CardPileView, groupCards, readDraggedCardIds, writeDraggedCardIds } from "../inventory/CardPileView";

/** Lo que tarda una carta en consumirse (.altar-burning-card). */
const BURN_MS = 1100;

interface AltarModalProps {
  run: RunState;
  description: string;
  /** Aviso de desgaste al entrar en la sala, si lo hay. */
  notice: string | null;
  onSacrifice: (cardIds: string[]) => void;
  onClose: () => void;
}

/**
 * El altar a la izquierda y, a la derecha, las cartas del inventario y de los integrantes vivos. Las cartas se arrastran
 * al altar, o se eligen y se pulsa el altar. El sacrificio se aplica al momento: las cartas que arden son solo la
 * despedida visual, así que cerrar a mitad no cambia el resultado.
 */
export function AltarModal({ run, description, notice, onSacrifice, onClose }: AltarModalProps) {
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [dragging, setDragging] = useState(false);
  const [over, setOver] = useState(false);
  const [burning, setBurning] = useState<CardInstance[]>([]);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  const candidates = getSacrificeCandidates(run);
  const left = getSacrificesLeft(run);
  // El jefe no retrocede más allá de 0: se promete solo lo que se retrasará de verdad.
  const delayOf = (cardIds: readonly string[]) => Math.min(run.bossPursuitRounds, candidates
    .filter((card) => cardIds.includes(card.instanceId))
    .reduce((sum, card) => sum + getSacrificeDelay(card.definitionId), 0));

  useEffect(() => {
    if (burning.length === 0) return;
    const timer = window.setTimeout(() => {
      setBurning([]);
      // Tras la última ofrenda no queda nada que hacer en el altar.
      if (left === 0) closeRef.current();
    }, motionMs(BURN_MS));
    return () => window.clearTimeout(timer);
  }, [burning, left]);

  function toggle(cardId: string) {
    // Al pasar del límite, la nueva sustituye a la elegida hace más tiempo.
    setSelectedIds((current) => current.includes(cardId) ? current.filter((id) => id !== cardId) : left > 0 ? [...current, cardId].slice(-left) : current);
  }

  function offer(cardIds: readonly string[]) {
    const cards = candidates.filter((card) => cardIds.includes(card.instanceId)).slice(0, left);
    if (cards.length === 0) return;
    setBurning((current) => [...current, ...cards]);
    setSelectedIds([]);
    onSacrifice(cards.map((card) => card.instanceId));
  }

  function startDrag(event: DragEvent<HTMLButtonElement>, card: CardInstance) {
    writeDraggedCardIds(event, selectedIds.includes(card.instanceId) ? selectedIds : [card.instanceId]);
    setDragging(true);
  }

  const rows = [
    { id: "inventory", name: t.common.inventory, cards: run.inventory },
    ...run.party.filter((member) => member.alive).map((member) => ({ id: member.id, name: member.name, cards: member.deck })),
  ].filter((row) => row.cards.length > 0);
  const art = getEventArt("altar");
  const texts = t.exploration.altar;
  const ready = selectedIds.length > 0 || dragging;

  return (
    <div className="inventory-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section className="inventory-modal altar-modal" role="dialog" aria-modal="true" aria-labelledby="altar-title">
        <button className="room-modal-close" aria-label={t.common.close} onClick={onClose}>×</button>
        <div className="altar-side">
          <h2 id="altar-title">{t.events.altar.name}</h2>
          <p>{description}</p>
          {notice && <p className="decay-note">{notice}</p>}
          <button
            type="button"
            className={`altar-target ${ready ? "ready" : ""} ${over ? "over" : ""}`}
            aria-disabled={selectedIds.length === 0}
            onClick={() => offer(selectedIds)}
            onDragOver={(event) => { event.preventDefault(); event.dataTransfer.dropEffect = "move"; setOver(true); }}
            onDragLeave={(event) => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setOver(false); }}
            onDrop={(event) => { event.preventDefault(); setOver(false); setDragging(false); offer(readDraggedCardIds(event)); }}
          >
            <span className="altar-art" aria-hidden="true">
              {art ? <img src={art} alt="" draggable={false} /> : EVENT_DEFINITIONS.altar.icon}
              {burning.map((card, index) => (
                <span key={card.instanceId} className="altar-burning-slot" style={{ transform: `translate(-50%, -50%) rotate(${(index - (burning.length - 1) / 2) * 9}deg)` }}>
                  <span className="card-preview inventory-pile-card altar-burning-card"><GameCardFace card={card} /></span>
                </span>
              ))}
            </span>
            <strong>{selectedIds.length > 0 ? texts.sacrifice(selectedIds.length, delayOf(selectedIds)) : texts.hint}</strong>
          </button>
          <p role="status">{texts.left(left)} {t.combat.pursuitStatus(run.bossPursuitRounds, getBossRoundLimit(run.difficulty))}</p>
          <button className="modal-continue-button" onClick={onClose}>{texts.leave}</button>
        </div>
        <div className="altar-cards">
          {rows.length === 0 && <p className="inventory-empty">{texts.noCards}</p>}
          {rows.map((row) => (
            <section key={row.id} className="inventory-character-row" aria-label={row.name}>
              <header><h3>{row.name}</h3></header>
              <div className="inventory-pile-row">
                {groupCards(row.cards).map((pile) => (
                  <CardPileView
                    key={pile.definitionId}
                    pile={pile}
                    activeIds={new Set(selectedIds)}
                    cardClassName={(active) => active ? "altar-chosen" : ""}
                    dragInactive
                    copyLabel={texts.copyLabel}
                    note={texts.delay(getSacrificeDelay(pile.definitionId))}
                    onCardClick={(card) => toggle(card.instanceId)}
                    onCardDragStart={startDrag}
                    onCardDragEnd={() => setDragging(false)}
                  />
                ))}
              </div>
            </section>
          ))}
        </div>
      </section>
    </div>
  );
}
