import { useEffect, useRef, useState, type DragEvent } from "react";
import { getEventArt } from "../../components/art";
import { GameCardFace } from "../../components/GameCardFace";
import { motionMs } from "../../components/motion";
import { EVENT_DEFINITIONS } from "../../game/content/events";
import type { CardInstance, RunState } from "../../game/model/types";
import { getOffering, getOfferings, getSacrificeCandidates, getSacrificeDelay, getSacrificesLeft, getSacrificeTotal, toMeters } from "../../game/run/run";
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

/** Lo que se ve al arrastrar: todas las cartas que arderían, apiladas. Por defecto el navegador solo enseña la que se agarra. */
function showDraggedCards(event: DragEvent<HTMLButtonElement>, cardIds: readonly string[]) {
  const sources = [...event.currentTarget.closest(".altar-cards")?.querySelectorAll<HTMLElement>("[data-card-id]") ?? []].filter((item) => cardIds.includes(item.dataset.cardId ?? ""));
  if (sources.length < 2 || !event.dataTransfer.setDragImage) return;
  const ghost = document.createElement("div");
  ghost.className = "altar-drag-ghost";
  ghost.setAttribute("aria-hidden", "true");
  ghost.append(...sources.map((source, index) => {
    const copy = source.cloneNode(true) as HTMLElement;
    copy.classList.add("altar-chosen");
    Object.assign(copy.style, { left: `${10 + index * 20}px`, zIndex: String(sources.length - index) });
    return copy;
  }));
  ghost.style.width = `${160 + (sources.length - 1) * 20}px`;
  document.body.append(ghost);
  event.dataTransfer.setDragImage(ghost, 80, 110);
  // El navegador copia la imagen al empezar a arrastrar; después ya no hace falta.
  window.setTimeout(() => ghost.remove());
}

/**
 * El altar a la izquierda y, a la derecha, las cartas del inventario y de los integrantes vivos. Las cartas se arrastran
 * al altar, o se eligen y se pulsa el altar; las copias de un equipo van siempre juntas. El sacrificio se aplica al momento: las cartas que arden son solo la
 * despedida visual, así que cerrar a mitad no cambia el resultado.
 */
export function AltarModal({ run, description, notice, onSacrifice, onClose }: AltarModalProps) {
  /** La primera carta de cada ofrenda elegida o arrastrada. */
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [draggedIds, setDraggedIds] = useState<string[]>([]);
  const [over, setOver] = useState(false);
  const [burning, setBurning] = useState<CardInstance[]>([]);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  const left = getSacrificesLeft(run);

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
    const [{ instanceId }] = getOffering(run, cardId);
    // Al pasar del límite, la nueva sustituye a la elegida hace más tiempo.
    setSelectedIds((current) => current.includes(instanceId) ? current.filter((id) => id !== instanceId) : left > 0 ? [...current, instanceId].slice(-left) : current);
  }

  function offer(cardIds: readonly string[]) {
    const offerings = getOfferings(run, cardIds).slice(0, left);
    if (offerings.length === 0) return;
    setBurning((current) => [...current, ...offerings.flat()]);
    setSelectedIds([]);
    onSacrifice(offerings.map(([card]) => card.instanceId));
  }

  function startDrag(event: DragEvent<HTMLButtonElement>, card: CardInstance) {
    const [{ instanceId }] = getOffering(run, card.instanceId);
    const ids = selectedIds.includes(instanceId) ? selectedIds : [instanceId];
    writeDraggedCardIds(event, ids);
    showDraggedCards(event, getOfferings(run, ids).flat().map((item) => item.instanceId));
    setDraggedIds(ids);
  }

  const rows = [
    { id: "inventory", name: t.common.inventory, cards: run.inventory },
    ...run.party.filter((member) => member.alive).map((member) => ({ id: member.id, name: member.name, cards: getSacrificeCandidates(run).filter((card) => card.ownerId === member.id) })),
  ].filter((row) => row.cards.length > 0);
  const art = getEventArt("altar");
  const texts = t.exploration.altar;
  const ready = selectedIds.length > 0 || draggedIds.length > 0;
  const selectedCards = getOfferings(run, selectedIds).flat();
  // El borde dorado marca todo lo que arderá, también mientras se arrastra.
  const chosenIds = new Set([...selectedCards, ...getOfferings(run, draggedIds).flat()].map((card) => card.instanceId));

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
            onDrop={(event) => { event.preventDefault(); setOver(false); setDraggedIds([]); offer(readDraggedCardIds(event)); }}
          >
            <span className="altar-art" aria-hidden="true">
              {art ? <img src={art} alt="" draggable={false} /> : EVENT_DEFINITIONS.altar.icon}
              {burning.map((card, index) => (
                <span key={card.instanceId} className="altar-burning-slot" style={{ transform: `translate(-50%, -50%) rotate(${(index - (burning.length - 1) / 2) * Math.min(9, 54 / burning.length)}deg)` }}>
                  <span className="card-preview inventory-pile-card altar-burning-card"><GameCardFace card={card} /></span>
                </span>
              ))}
            </span>
            <strong>{selectedIds.length > 0 ? texts.sacrifice(selectedCards.length, toMeters(getSacrificeTotal(run, selectedIds))) : texts.hint}</strong>
          </button>
          <p role="status">{texts.left(left)}</p>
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
                    activeIds={chosenIds}
                    cardClassName={(active) => active ? "altar-chosen" : ""}
                    dragInactive
                    copyLabel={texts.copyLabel}
                    note={texts.delay(toMeters(getSacrificeDelay(pile.definitionId)), getOffering(run, pile.cards[0].instanceId).length)}
                    onCardClick={(card) => toggle(card.instanceId)}
                    onCardDragStart={startDrag}
                    onCardDragEnd={() => setDraggedIds([])}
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
