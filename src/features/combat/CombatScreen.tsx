import { useEffect, useMemo, useRef, useState, type DragEventHandler } from "react";
import { getCardDefinition } from "../../game/content/cards";
import { EmptyPartySlot, PartyCharacterCard } from "../../components/PartyCharacterCard";
import { GameCardFace } from "../../components/GameCardFace";
import { assignLootCard, canRestoreCharacter, discardUnassignedLoot, endPlayerPhase, getLootRecipientError, playCard, resolveEnemyPhase, startCombat, storeUnassignedLoot, UNASSIGNED_LOOT_OWNER_ID } from "../../game/engine/combat";
import { MAX_DECK_SIZE, MAX_INVENTORY_SIZE } from "../../game/content/items";
import type { BodyPartName, CardInstance, CharacterState, CombatSetupEnemy, CombatState, EnemyState } from "../../game/model/types";

const PART_LABELS: Record<BodyPartName, string> = { head: "Cabeza", torso: "Torso", legs: "Piernas" };
const PARTY_CAPACITY = 4;
type PileView = "draw" | "discard" | "consumed";

interface CombatScreenProps {
  roomTitle: string;
  roomsVisited: number;
  party: CharacterState[];
  enemies: CombatSetupEnemy[];
  seed: number;
  pursuitRounds: number;
  pursuitLimit: number;
  isBossFight?: boolean;
  inventoryCount: number;
  onLootToInventory: (card: CardInstance) => boolean;
  onFinish: (result: "victory" | "defeat", party: CharacterState[], seed: number, roundsCompleted: number, bossDefeated: boolean) => void;
}

interface EnemyToast {
  id: string;
  enemyId: string;
  message: string;
}

export function CombatScreen({ roomTitle, roomsVisited, party, enemies, seed, pursuitRounds, pursuitLimit, isBossFight = false, inventoryCount, onLootToInventory, onFinish }: CombatScreenProps) {
  const [game, setGame] = useState<CombatState>(() => startCombat(
    party.map((character) => ({
      id: character.id,
      name: character.name,
      health: character.health.current,
      maxHealth: character.health.max,
      hunger: character.hunger.current,
      maxHunger: character.hunger.max,
      sanity: character.sanity.current,
      maxSanity: character.sanity.max,
      sanityZeroRooms: character.sanityZeroRooms,
      deathCause: character.deathCause,
      deck: [...character.deck],
    })),
    enemies,
    seed,
    isBossFight,
  ));
  const [selectedCardId, setSelectedCardId] = useState<string | null>(null);
  const [draggingCardId, setDraggingCardId] = useState<string | null>(null);
  const [draggingOverPartyId, setDraggingOverPartyId] = useState<string | null>(null);
  const [pileView, setPileView] = useState<PileView | null>(null);
  const [message, setMessage] = useState("");
  const [enemyToastQueue, setEnemyToastQueue] = useState<EnemyToast[]>([]);
  const [activeEnemyToast, setActiveEnemyToast] = useState<EnemyToast | null>(null);
  const handLaneRef = useRef<HTMLDivElement>(null);
  const [handLaneWidth, setHandLaneWidth] = useState(0);
  const [compactHand, setCompactHand] = useState(false);
  const selectedCard = game.hand.find((card) => card.instanceId === selectedCardId) ?? null;
  const draggingCard = game.hand.find((card) => card.instanceId === draggingCardId) ?? null;
  const isSelectedLoot = selectedCard?.ownerId === UNASSIGNED_LOOT_OWNER_ID;
  const hasLootRecipientAvailable = game.party.some((member) => getLootRecipientError(game, member.id) === null);
  const selectedDefinition = useMemo(
    () => selectedCard && selectedCard.ownerId !== UNASSIGNED_LOOT_OWNER_ID ? getCardDefinition(selectedCard.definitionId) : null,
    [selectedCard],
  );
  const isDraggingLoot = draggingCard?.ownerId === UNASSIGNED_LOOT_OWNER_ID;
  const draggingDefinition = draggingCard && !isDraggingLoot ? getCardDefinition(draggingCard.definitionId) : null;
  const pileCards = getPileCards(game, pileView);
  const drawCount = game.party.reduce((total, member) => total + member.drawPile.length, 0);
  const discardCount = game.party.reduce((total, member) => total + member.discardPile.length, 0);
  const consumedCount = game.consumedCards.length;
  const cardWidth = compactHand ? 140 : 180;
  const normalCardGap = 10;
  const naturalHandWidth = game.hand.length * cardWidth + Math.max(0, game.hand.length - 1) * normalCardGap;
  const shouldOverlapCards = game.hand.length > 1 && handLaneWidth > 0 && naturalHandWidth > handLaneWidth;
  const cardStep = shouldOverlapCards
    ? Math.max(12, (handLaneWidth - cardWidth) / (game.hand.length - 1))
    : cardWidth;
  const cardOverlap = Math.max(0, cardWidth - cardStep);

  useEffect(() => {
    const lane = handLaneRef.current;
    if (!lane) return;
    const updateWidth = () => {
      setHandLaneWidth(lane.clientWidth);
      setCompactHand(window.matchMedia("(max-width: 680px)").matches);
    };
    updateWidth();
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(updateWidth);
    observer?.observe(lane);
    window.addEventListener("resize", updateWidth);
    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", updateWidth);
    };
  }, []);

  useEffect(() => {
    if (!pileView) return;
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") setPileView(null);
    }
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [pileView]);

  useEffect(() => {
    const toast = enemyToastQueue[0];
    if (!toast) return;
    setActiveEnemyToast(toast);
    const timeout = window.setTimeout(() => {
      setActiveEnemyToast((current) => current?.id === toast.id ? null : current);
      setEnemyToastQueue((current) => current[0]?.id === toast.id ? current.slice(1) : current);
    }, 3200);
    return () => window.clearTimeout(timeout);
  }, [enemyToastQueue]);

  function useCard(cardId: string, targetId: string, part?: BodyPartName) {
    const result = playCard(game, cardId, targetId, part);
    setGame(result.state);
    setMessage(result.message);
    if (result.succeeded) {
      setSelectedCardId(null);
      setDraggingCardId(null);
    }
  }

  function giveLootToCharacter(cardId: string, characterId: string) {
    const result = assignLootCard(game, cardId, characterId);
    setGame(result.state);
    setMessage(result.succeeded ? "" : result.message);
    if (result.succeeded) {
      setSelectedCardId(null);
      setDraggingCardId(null);
    }
  }

  function leaveLootInRoom(cardId: string) {
    const result = discardUnassignedLoot(game, cardId);
    setGame(result.state);
    setSelectedCardId(null);
    setMessage(result.succeeded ? "" : result.message);
  }

  function storeLootInInventory(cardId: string) {
    if (inventoryCount >= MAX_INVENTORY_SIZE) {
      setMessage("El inventario está lleno.");
      return;
    }
    const stored = storeUnassignedLoot(game, cardId);
    if (!stored.result.succeeded || !stored.card) {
      setMessage(stored.result.message);
      return;
    }
    if (!onLootToInventory(stored.card)) {
      setMessage("El inventario está lleno.");
      return;
    }
    setGame(stored.result.state);
    setMessage("");
    setSelectedCardId(null);
  }

  function endTurn() {
    const ended = endPlayerPhase(game);
    if (!ended.succeeded) {
      setMessage(ended.message);
      return;
    }
    const resolved = resolveEnemyPhase(ended.state, { roundsElapsed: pursuitRounds, roundLimit: pursuitLimit, boss: { id: "pursuer-boss", definitionId: "guard", name: "Jefe perseguidor", parts: { head: 15, torso: 120, legs: 30 } } });
    setGame(resolved.state);
    setSelectedCardId(null);
    setMessage("");
    const enemyMessages = resolved.state.log.slice(ended.state.log.length);
    const toasts = mapEnemyMessagesToToasts(resolved.state.enemies, enemyMessages, game.round, ended.state.log.length);
    if (toasts.length > 0) setEnemyToastQueue((current) => [...current, ...toasts]);
  }

  function finishCombat() {
    if (game.phase === "victory" || game.phase === "defeat") {
      onFinish(game.phase, game.party, game.seed, game.roundsCompleted, game.bossArrived && game.phase === "victory");
    }
  }

  const finished = game.phase === "victory" || game.phase === "defeat";

  return (
    <main className="app-shell combat-screen">
      <header className="combat-meta-row">
        <div className="combat-round-chip">Ronda {game.round.toString().padStart(2, "0")}</div>
        <h1>{roomTitle}</h1>
        <span className="rooms-visited-count" title="Salas visitadas" aria-label={`Salas visitadas: ${roomsVisited}`}>{roomsVisited.toString().padStart(2, "0")}</span>
      </header>

      <div className="combat-layout">
        <section className="battlefield" aria-label="Campo de combate">
          <div className="section-label"><span className="eyebrow">Enemigos</span><span>{game.enemies.filter((enemy) => !enemy.defeated).length} en pie</span></div>
          <div className="enemy-list">
            {game.enemies.map((enemy) => (
              <EnemyPanel
                key={enemy.id}
                enemy={enemy}
                selectedDefinition={selectedDefinition}
                draggingDefinition={draggingDefinition}
                toast={activeEnemyToast?.enemyId === enemy.id ? activeEnemyToast : null}
                phase={game.phase}
                onTarget={(part) => selectedCard && useCard(selectedCard.instanceId, enemy.id, part)}
                onDropCard={(cardId, part) => useCard(cardId, enemy.id, part)}
              />
            ))}
          </div>
          <div className="section-label party-label"><span className="eyebrow">Party</span><span>{game.party.filter((member) => member.alive).length} con vida</span></div>
          <div className="party-list">
            {game.party.map((character) => (
                <PartyCharacterCard
                className={`${(isSelectedLoot || canUseNonAttackCardOnCharacter(selectedDefinition, character)) && game.phase === "player" && character.alive ? "aim-target" : ""} ${(isDraggingLoot || canUseNonAttackCardOnCharacter(draggingDefinition, character)) && character.alive ? "drop-ready" : ""} ${(isDraggingLoot || canUseNonAttackCardOnCharacter(draggingDefinition, character)) && character.id === draggingOverPartyId ? "drop-target" : ""}`}
                character={character}
                key={character.id}
                role={(isSelectedLoot || canUseNonAttackCardOnCharacter(selectedDefinition, character)) && game.phase === "player" && character.alive ? "button" : undefined}
                tabIndex={(isSelectedLoot || canUseNonAttackCardOnCharacter(selectedDefinition, character)) && game.phase === "player" && character.alive ? 0 : undefined}
                onClick={() => {
                  if (selectedCard && isSelectedLoot && game.phase === "player" && character.alive) giveLootToCharacter(selectedCard.instanceId, character.id);
                  else if (selectedCard && canUseNonAttackCardOnCharacter(selectedDefinition, character) && game.phase === "player" && character.alive) useCard(selectedCard.instanceId, character.id);
                }}
                onKeyDown={(event) => {
                  if ((event.key === "Enter" || event.key === " ") && selectedCard && (isSelectedLoot || canUseNonAttackCardOnCharacter(selectedDefinition, character)) && game.phase === "player" && character.alive) {
                    event.preventDefault();
                    if (isSelectedLoot) giveLootToCharacter(selectedCard.instanceId, character.id);
                    else useCard(selectedCard.instanceId, character.id);
                  }
                }}
                onDragOver={(event) => {
                  if (game.phase === "player" && (isDraggingLoot || canUseNonAttackCardOnCharacter(draggingDefinition, character)) && character.alive) {
                    event.preventDefault();
                    event.dataTransfer.dropEffect = "move";
                    setDraggingOverPartyId(character.id);
                  }
                }}
                onDragLeave={(event) => {
                  if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDraggingOverPartyId(null);
                }}
                onDrop={(event) => {
                  if ((!isDraggingLoot && !canUseNonAttackCardOnCharacter(draggingDefinition, character)) || !character.alive) return;
                  event.preventDefault();
                  const cardId = event.dataTransfer.getData("text/plain");
                  if (isDraggingLoot) giveLootToCharacter(cardId, character.id);
                  else useCard(cardId, character.id);
                  setDraggingOverPartyId(null);
                }}
              />
            ))}
            {Array.from({ length: Math.max(0, PARTY_CAPACITY - game.party.length) }, (_, index) => <EmptyPartySlot key={`party-slot-${index}`} />)}
          </div>
        </section>

      </div>

      <section className="panel hand-panel combat-hand">
        {(selectedDefinition || message || selectedCard) && <div className="hand-action-status">
          {isSelectedLoot && <p>{hasLootRecipientAvailable ? "Elige un integrante vivo para que reciba esta carta de botÃ­n." : "Todos los mazos estÃ¡n llenos. Puedes dejar este botÃ­n atrÃ¡s."}</p>}
          {isSelectedLoot && !hasLootRecipientAvailable && <button className="quiet-button" onClick={() => leaveLootInRoom(selectedCard.instanceId)}>Dejar botÃ­n en la sala</button>}
          {(selectedDefinition || message) && <p>{selectedDefinition ? `${selectedDefinition.description} ${selectedDefinition.kind === "attack" ? "Elige una parte del enemigo." : "Elige a quién aplicar el efecto."}` : message}</p>}
          {selectedCard && <button className="quiet-button" onClick={() => setSelectedCardId(null)}>Cancelar selección</button>}
        </div>}
        <div className="combat-hand-layout">
          <aside className="hand-left-controls"><PileHandButton label="Robo" count={drawCount} onClick={() => setPileView("draw")} /></aside>
          <div className="hand-card-lane" ref={handLaneRef}>
            <div className="cards-row playable-cards" style={{ gap: shouldOverlapCards ? 0 : normalCardGap }}>
              {game.hand.map((card, index) => <CardButton
                key={card.instanceId}
                card={card}
                game={game}
                selected={card.instanceId === selectedCardId}
                disabled={game.phase !== "player" || finished}
                overlap={index === 0 ? 0 : cardOverlap}
                onClick={() => setSelectedCardId(card.instanceId)}
                onDragStart={(event) => {
                  event.dataTransfer.setData("text/plain", card.instanceId);
                  event.dataTransfer.effectAllowed = "move";
                  setDraggingCardId(card.instanceId);
                  setSelectedCardId(card.instanceId);
                }}
                onDragEnd={() => {
                  setDraggingCardId(null);
                  setDraggingOverPartyId(null);
                }}
              />)}
              {game.hand.length === 0 && <p className="empty-hand">No quedan cartas en la mano. Termina la fase para continuar.</p>}
            </div>
          </div>
          <aside className="hand-right-controls">
            {!finished && <button className="end-turn-button" disabled={game.phase !== "player"} onClick={endTurn}>{game.phase === "enemy" ? "Resolviendo enemigos…" : "Terminar fase"}</button>}
            <PileHandButton label="Descarte" count={discardCount} onClick={() => setPileView("discard")} />
            {consumedCount > 0 && <PileHandButton label="Consumidas" count={consumedCount} onClick={() => setPileView("consumed")} />}
          </aside>
        </div>
      </section>
      <footer className="footer-note">{game.bossArrived ? "El jefe perseguidor ha irrumpido en el combate." : `El jefe se acerca: ${Math.min(pursuitRounds + game.roundsCompleted, pursuitLimit)}/${pursuitLimit} rondas.`} Los objetivos enemigos se revelan al actuar.</footer>
      {finished && (
        <div className="combat-result-backdrop">
          <section className="combat-result-modal" role="dialog" aria-modal="true" aria-labelledby="combat-result-title">
            <span className="eyebrow">Encuentro resuelto</span>
            <h2 id="combat-result-title">{game.phase === "victory" ? "Victoria" : "Has muerto"}</h2>
            <p>{game.phase === "victory" ? "La sala está despejada. Puedes continuar la exploración." : "La expedición termina aquí."}</p>
            <button className="modal-continue-button" onClick={finishCombat}>Volver a exploración</button>
          </section>
        </div>
      )}
      {game.pendingLoot.length > 0 && <LootChoiceModal
        game={game}
        inventoryCount={inventoryCount}
        onChooseCharacter={(cardId, characterId) => giveLootToCharacter(cardId, characterId)}
        onChooseInventory={storeLootInInventory}
        onLeaveLoot={leaveLootInRoom}
      />}
      {pileView && (
        <div className="pile-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setPileView(null); }}>
          <section className="pile-modal" role="dialog" aria-modal="true" aria-labelledby="pile-modal-title">
            <header className="pile-modal-heading">
              <div><span className="eyebrow">Estado del mazo</span><h2 id="pile-modal-title">{pileTitle(pileView)} <small>({pileCards.length})</small></h2></div>
              <button className="pile-modal-close" aria-label="Cerrar" onClick={() => setPileView(null)}>×</button>
            </header>
            {pileCards.length === 0
              ? <p className="pile-empty">No hay cartas en esta zona.</p>
              : <div className="pile-modal-cards">{pileCards.map((card) => <article className="card-preview modal-card-preview" key={card.instanceId}><GameCardFace card={card} ownerName={game.party.find((member) => member.id === card.ownerId)?.name ?? "Desconocido"} /></article>)}</div>}
          </section>
        </div>
      )}
    </main>
  );
}

function LootChoiceModal({ game, inventoryCount, onChooseCharacter, onChooseInventory, onLeaveLoot }: {
  game: CombatState;
  inventoryCount: number;
  onChooseCharacter: (cardId: string, characterId: string) => void;
  onChooseInventory: (cardId: string) => void;
  onLeaveLoot: (cardId: string) => void;
}) {
  const pending = game.pendingLoot[0];
  if (!pending) return null;
  const card = game.hand.find((item) => item.instanceId === pending.cardInstanceId);
  if (!card) return null;
  const cardName = getCardDefinition(card.definitionId).name;
  const recipients = game.party.filter((character) => character.alive);
  const noAvailableDestination = recipients.every((character) => getLootRecipientError(game, character.id) !== null) && inventoryCount >= MAX_INVENTORY_SIZE;
  return (
    <div className="loot-choice-backdrop">
      <section className="loot-choice-modal" role="dialog" aria-modal="true" aria-labelledby="loot-choice-title">
        <span className="eyebrow">Recompensa de combate</span>
        <h2 id="loot-choice-title">El {pending.enemyName} derrotado ha dejado caer {cardName}. ¿Quién lo toma?</h2>
        <article className="card-preview loot-choice-card"><GameCardFace card={card} ownerName="Botín" /></article>
        <div className="loot-recipient-options">
          {recipients.map((character) => { const error = getLootRecipientError(game, character.id); return <button key={character.id} disabled={error !== null} title={error ?? undefined} onClick={() => onChooseCharacter(card.instanceId, character.id)}><strong>{character.name}</strong><small>{character.deck.length}/{MAX_DECK_SIZE} cartas · se añade a su mano y mazo</small></button>; })}
          <button disabled={inventoryCount >= MAX_INVENTORY_SIZE} onClick={() => onChooseInventory(card.instanceId)}><strong>Inventario</strong><small>{inventoryCount}/{MAX_INVENTORY_SIZE} cartas · guardar para después</small></button>
        </div>
        {noAvailableDestination && <button className="loot-leave-button" onClick={() => onLeaveLoot(card.instanceId)}>Dejar el botín en la sala</button>}
      </section>
    </div>
  );
}

function mapEnemyMessagesToToasts(enemies: EnemyState[], messages: string[], round: number, logOffset: number): EnemyToast[] {
  const usedEnemyIds = new Set<string>();
  const toasts: EnemyToast[] = [];
  for (const [index, message] of messages.entries()) {
    const enemy = enemies.find((candidate) => !usedEnemyIds.has(candidate.id) && message.startsWith(`${candidate.name} `));
    if (!enemy) continue;
    usedEnemyIds.add(enemy.id);
    toasts.push({ id: `${round}-${logOffset}-${index}-${enemy.id}`, enemyId: enemy.id, message });
  }
  return toasts;
}

function PileHandButton({ label, count, onClick }: { label: string; count: number; onClick: () => void }) {
  return <button className="pile-hand-button" aria-label={`${label}: ${count} cartas`} onClick={onClick}><span>{label}</span><strong>{count}</strong></button>;
}

function CardButton({ card, game, selected, disabled, overlap, onClick, onDragStart, onDragEnd }: { card: CardInstance; game: CombatState; selected: boolean; disabled: boolean; overlap: number; onClick: () => void; onDragStart: DragEventHandler<HTMLButtonElement>; onDragEnd: DragEventHandler<HTMLButtonElement> }) {
  const owner = game.party.find((member) => member.id === card.ownerId);
  const isLoot = card.ownerId === UNASSIGNED_LOOT_OWNER_ID;
  return (
    <button className={`card-preview playable-card ${selected ? "selected" : ""} ${isLoot ? "unassigned-loot-card" : ""}`} style={{ marginLeft: overlap > 0 ? -overlap : 0 }} disabled={disabled || (!isLoot && !owner?.alive)} draggable={!disabled && (isLoot || Boolean(owner?.alive))} onDragStart={onDragStart} onDragEnd={onDragEnd} onClick={onClick}>
      <GameCardFace card={card} ownerName={isLoot ? "BotÃ­n" : owner?.name ?? "Desconocido"} />
    </button>
  );
}

function canUseNonAttackCardOnCharacter(definition: ReturnType<typeof getCardDefinition> | null, character: CharacterState): boolean {
  if (!definition || definition.kind === "attack") return false;
  return definition.kind === "restore" ? canRestoreCharacter(character, definition) : true;
}

function getPileCards(game: CombatState, pile: PileView | null): CardInstance[] {
  if (!pile) return [];
  if (pile === "draw") return game.party.flatMap((member) => [...member.drawPile].reverse());
  if (pile === "discard") return game.party.flatMap((member) => [...member.discardPile].reverse());
  return [...game.consumedCards].reverse();
}

function pileTitle(pile: PileView): string {
  if (pile === "draw") return "Mazo de robo";
  if (pile === "discard") return "Pila de descartes";
  return "Cartas consumidas";
}

function EnemyPanel({ enemy, selectedDefinition, draggingDefinition, toast, phase, onTarget, onDropCard }: { enemy: EnemyState; selectedDefinition: ReturnType<typeof getCardDefinition> | null; draggingDefinition: ReturnType<typeof getCardDefinition> | null; toast: EnemyToast | null; phase: CombatState["phase"]; onTarget: (part: BodyPartName) => void; onDropCard: (cardId: string, part: BodyPartName) => void }) {
  const targetable = selectedDefinition?.kind === "attack" && !enemy.defeated;
  const canDropAttack = draggingDefinition?.kind === "attack" && !enemy.defeated && phase === "player";
  const intent = enemy.intent;
  const [dragOverPart, setDragOverPart] = useState<BodyPartName | null>(null);
  return (
    <article className={`panel enemy-panel ${enemy.rage ? "is-raging" : ""} ${enemy.defeated ? "defeated" : ""}`}>
      {toast && <div key={toast.id} className="enemy-toast" role="status">{toast.message}</div>}
      <div className="enemy-panel-top">
        <div><span className="eyebrow">{enemy.definitionId === "zombie" ? "No muerto" : "Humano"}</span><h2>{enemy.name}</h2></div>
        <div className="enemy-right">
          {intent && !enemy.defeated && <button className="intent-icon" type="button" aria-label={`${intent.label}: ${intent.description}`} data-tooltip={`${intent.label}: ${intent.description}`}><span className="intent-emoji" aria-hidden="true">{intent.icon}</span><span className="intent-label">{intent.label}</span></button>}
          {enemy.rage && <span className="rage-label">IRA</span>}
          {enemy.defeated && <span className="defeated-label">Derrotado</span>}
        </div>
      </div>
      <div className="enemy-parts">
        {(["head", "torso", "legs"] as BodyPartName[]).map((part) => {
          const value = enemy.parts[part];
          return (
            <div
              className={`enemy-part ${value.current === 0 ? "destroyed" : ""} ${targetable && value.current > 0 ? "aim-target" : ""} ${canDropAttack && value.current > 0 ? "drop-ready" : ""} ${dragOverPart === part ? "drop-target" : ""}`}
              key={part}
              role={targetable && value.current > 0 ? "button" : undefined}
              tabIndex={targetable && value.current > 0 ? 0 : undefined}
              onClick={() => { if (targetable && value.current > 0) onTarget(part); }}
              onKeyDown={(event) => {
                if ((event.key === "Enter" || event.key === " ") && targetable && value.current > 0) {
                  event.preventDefault();
                  onTarget(part);
                }
              }}
              onDragOver={(event) => {
                if (!canDropAttack || value.current <= 0) return;
                event.preventDefault();
                event.dataTransfer.dropEffect = "move";
                setDragOverPart(part);
              }}
              onDragLeave={(event) => {
                if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDragOverPart(null);
              }}
              onDrop={(event) => {
                if (!canDropAttack || value.current <= 0) return;
                event.preventDefault();
                const cardId = event.dataTransfer.getData("text/plain");
                if (cardId) onDropCard(cardId, part);
                setDragOverPart(null);
              }}
            >
              <div className="part-line"><span>{PART_LABELS[part]}</span><strong>{value.current}/{value.max}</strong></div>
              <div className="part-meter"><span style={{ width: `${(value.current / value.max) * 100}%` }} /></div>
            </div>
          );
        })}
      </div>
      {enemy.stealCount > 0 && <p className="stolen-note">Cartas retenidas por Soborno: {enemy.stealCount}/3</p>}
    </article>
  );
}

