import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type DragEventHandler, type Ref } from "react";
import { motionMs } from "../../components/motion";
import { ROLL_HOLD_MS, ROLL_SPIN_MS, RollTokens } from "../../components/RollTokens";
import { loseCombat, winCombat } from "../../game/debug/debug";
import { useSettings } from "../../persistence/settings";
import { getCardDefinition } from "../../game/content/cards";
import { getEnemyDefinition } from "../../game/content/enemies";
import { EmptyPartySlot, PartyCharacterCard, type PartyVisualEffect } from "../../components/PartyCharacterCard";
import { STATUS_ICONS, useStatusTransitions } from "../../components/statusEffects";
import { EnemyFigure } from "../../components/EnemyFigure";
import { GameCardFace } from "../../components/GameCardFace";
import { useFlip } from "../../components/useFlip";
import { assignLootCard, canRestoreCharacter, discardDeadHands, discardUnassignedLoot, endPlayerPhase, getIllusionLayout, getLootRecipientError, ILLUSION_PREFIX, playCard, resolveEnemyPhase, startCombat, storeUnassignedLoot, UNASSIGNED_LOOT_OWNER_ID } from "../../game/engine/combat";
import { MAX_DECK_SIZE, MAX_INVENTORY_SIZE } from "../../game/content/items";
import type { ActionResult, BodyPartName, CardInstance, CharacterState, CombatRoll, CombatSetupEnemy, CombatState, EnemyState, ResourceKind } from "../../game/model/types";
import { t } from "../../i18n";

const PART_LABELS: Record<BodyPartName, string> = t.bodyParts;
const BODY_PARTS: BodyPartName[] = ["head", "torso", "legs"];
const PARTY_CAPACITY = 4;
/** Lo que tarda en desvanecerse un integrante muerto, con sus cartas de la mano, antes de retirarlo (.party-card-leaving, .dying-card). */
const DEATH_EXIT_MS = 520;
type PileView = "draw" | "discard" | "consumed";

interface CombatScreenProps {
  roomTitle: string;
  roomsVisited: number;
  party: CharacterState[];
  enemies: CombatSetupEnemy[];
  seed: number;
  pursuitRounds?: number;
  pursuitLimit?: number;
  /** Sin jefe (simulador), el jefe no irrumpe y el pie no muestra su avance. */
  pursuitBoss?: CombatSetupEnemy;
  isBossFight?: boolean;
  /** Texto del botón que cierra el resultado; por defecto, volver a la exploración. */
  finishLabel?: string;
  inventoryCount: number;
  onLootToInventory: (card: CardInstance) => boolean;
  /** `enemies` es el estado final de los enemigos, para contar los derrotados en el bestiario. */
  onFinish: (result: "victory" | "defeat", party: CharacterState[], seed: number, roundsCompleted: number, bossDefeated: boolean, enemies: EnemyState[]) => void;
}

interface EnemyToast {
  id: string;
  enemyId: string;
  message: string;
  /** Tiradas del enemigo en esa acción: la moneda se lanza antes de mostrar el aviso. */
  rolls: CombatRoll[];
}

interface CombatVisualEvent {
  id: number;
  kind: "card" | "attack" | "block" | "restore" | "enemy-attack";
  actorId?: string;
  enemyId?: string;
  targetCharacterId?: string;
  part?: BodyPartName;
  resource?: ResourceKind;
}

interface DepartingCard {
  id: string;
  visualId: number;
  card: CardInstance;
  destination: "discard" | "consumed";
  ownerName: string;
  /** Salida (donde se soltó o su sitio en la mano) y llegada, relativas al centro de la mano. */
  startX: number;
  startY: number;
  x: number;
  y: number;
}

export function CombatScreen({ roomTitle, roomsVisited, party, enemies, seed, pursuitRounds = 0, pursuitLimit = 0, pursuitBoss, isBossFight = false, finishLabel = t.combat.returnExploration, inventoryCount, onLootToInventory, onFinish }: CombatScreenProps) {
  const { devMode } = useSettings();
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
      bleed: character.bleed,
      conditions: character.conditions,
      deathCause: character.deathCause,
      deck: [...character.deck],
    })),
    enemies,
    seed,
    isBossFight,
  ));
  const statusTransitions = useStatusTransitions(game.party, { announceSanityOnMount: !isBossFight });
  const [selectedCardId, setSelectedCardId] = useState<string | null>(null);
  const [draggingCardId, setDraggingCardId] = useState<string | null>(null);
  const [draggingOverPartyId, setDraggingOverPartyId] = useState<string | null>(null);
  const [pileView, setPileView] = useState<PileView | null>(null);
  const [message, setMessage] = useState("");
  const [enemyToastQueue, setEnemyToastQueue] = useState<EnemyToast[]>([]);
  const [activeEnemyToast, setActiveEnemyToast] = useState<EnemyToast | null>(null);
  /** Tiradas del integrante que acaba de jugar: mientras se ven no se puede jugar y el resultado aún no se aplica. */
  const [playerRolls, setPlayerRolls] = useState<{ cardId: string; rolls: CombatRoll[] } | null>(null);
  /** Punto donde se soltó la última carta arrastrada, para que salga desde ahí. */
  const dropPointRef = useRef<{ x: number; y: number } | null>(null);
  const [visualEvents, setVisualEvents] = useState<CombatVisualEvent[]>([]);
  const [departingCards, setDepartingCards] = useState<DepartingCard[]>([]);
  const [drawnCardIds, setDrawnCardIds] = useState<string[]>([]);
  // Integrantes muertos: primero se desvanecen (leaving) y después se retiran con sus cartas de la mano (gone).
  const [leavingIds, setLeavingIds] = useState<string[]>([]);
  const [goneIds, setGoneIds] = useState<string[]>([]);
  const visualSequence = useRef(0);
  const handLaneRef = useRef<HTMLDivElement>(null);
  const partyListRef = useRef<HTMLDivElement>(null);
  useFlip(partyListRef);
  useFlip(handLaneRef);
  const drawButtonRef = useRef<HTMLButtonElement>(null);
  const discardButtonRef = useRef<HTMLButtonElement>(null);
  const consumedButtonRef = useRef<HTMLButtonElement>(null);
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
  // Un ataque de un integrante sin cordura muestra sus ilusiones; al soltarlo o cambiar de carta, los enemigos reales vuelven a su sitio.
  const aimingCard = selectedCard ?? draggingCard;
  const illusionLayout = aimingCard && (selectedDefinition ?? draggingDefinition)?.kind === "attack" && game.phase === "player" ? getIllusionLayout(game, aimingCard.ownerId) : null;
  const enemySlots = (illusionLayout ?? game.enemies.map((enemy) => enemy.id)).flatMap((slotId) => {
    const enemy = game.enemies.find((item) => item.id === slotId.replace(ILLUSION_PREFIX, ""));
    return enemy ? [{ slotId, enemy }] : [];
  });
  const visibleParty = game.party.filter((member) => !goneIds.includes(member.id));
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
    }, 3200 + (toast.rolls.length > 0 ? motionMs(ROLL_SPIN_MS) : 0));
    return () => window.clearTimeout(timeout);
  }, [enemyToastQueue]);

  function useCard(cardId: string, targetId: string, part?: BodyPartName) {
    const card = game.hand.find((item) => item.instanceId === cardId);
    const definition = card ? getCardDefinition(card.definitionId) : null;
    const result = playCard(game, cardId, targetId, part);
    const dropPoint = dropPointRef.current;
    dropPointRef.current = null;
    if (result.succeeded && card && definition) {
      const departureVisualId = ++visualSequence.current;
      const lane = handLaneRef.current?.getBoundingClientRect();
      const cardRect = handLaneRef.current?.querySelector(`[data-flip-id="${CSS.escape(cardId)}"]`)?.getBoundingClientRect();
      const origin = dropPoint ?? (cardRect ? { x: cardRect.left + cardRect.width / 2, y: cardRect.top + cardRect.height / 2 } : null);
      const destinationElement = definition.consumable
        ? consumedButtonRef.current ?? discardButtonRef.current
        : discardButtonRef.current;
      const destinationRect = destinationElement?.getBoundingClientRect();
      const missingConsumedButtonOffset = definition.consumable && !consumedButtonRef.current && destinationRect ? destinationRect.height + 8 : 0;
      const x = lane && destinationRect ? destinationRect.left + destinationRect.width / 2 - (lane.left + lane.width / 2) : 180;
      const y = lane && destinationRect ? destinationRect.top + destinationRect.height / 2 + missingConsumedButtonOffset - (lane.top + lane.height / 2) : 70;
      const departure: DepartingCard = {
        id: `${card.instanceId}-${departureVisualId}`,
        visualId: departureVisualId,
        card,
        destination: definition.consumable ? "consumed" : "discard",
        ownerName: game.party.find((member) => member.id === card.ownerId)?.name ?? t.combat.unknownCharacter,
        startX: lane && origin ? origin.x - (lane.left + lane.width / 2) : 0,
        startY: lane && origin ? origin.y - (lane.top + lane.height / 2) : 0,
        x,
        y,
      };
      setDepartingCards((current) => [...current, departure]);
      window.setTimeout(() => setDepartingCards((current) => current.filter((item) => item.id !== departure.id)), motionMs(430));
    }
    const rolls = result.state.rolls.slice(game.rolls.length);
    if (!result.succeeded || rolls.length === 0) {
      showPlayedCard(result, card, definition, targetId, part);
      return;
    }
    // La carta se descarta a la vez que gira la tirada, que se ve entera (no se puede saltar) antes de aplicar el resultado.
    setPlayerRolls({ cardId, rolls });
    setSelectedCardId(null);
    setDraggingCardId(null);
    window.setTimeout(() => {
      setPlayerRolls(null);
      showPlayedCard(result, card, definition, targetId, part);
    }, motionMs(ROLL_SPIN_MS) + ROLL_HOLD_MS);
  }

  function showPlayedCard(result: ActionResult, card: CardInstance | undefined, definition: ReturnType<typeof getCardDefinition> | null, targetId: string, part?: BodyPartName) {
    setGame(result.state);
    setMessage(result.message);
    if (result.succeeded) {
      const event: CombatVisualEvent = { id: ++visualSequence.current, kind: "card", actorId: card?.ownerId };
      if (definition?.kind === "attack" && part) {
        const before = game.enemies.find((enemy) => enemy.id === targetId)?.parts[part].current ?? 0;
        const after = result.state.enemies.find((enemy) => enemy.id === targetId)?.parts[part].current ?? before;
        if (after < before) Object.assign(event, { kind: "attack" as const, enemyId: targetId, part });
      } else if (definition?.kind === "block") {
        Object.assign(event, { kind: "block" as const, targetCharacterId: targetId });
      } else if (definition?.kind === "restore") {
        Object.assign(event, { kind: "restore" as const, targetCharacterId: targetId, resource: definition.resource });
      }
      setVisualEvents([event]);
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
    const preparedIntents = ended.state.enemies.flatMap((enemy) => enemy.intent ? [{ enemyId: enemy.id, intent: enemy.intent }] : []);
    const resolved = resolveEnemyPhase(ended.state, pursuitBoss && { roundsElapsed: pursuitRounds, roundLimit: pursuitLimit, boss: pursuitBoss });
    setGame(resolved.state);
    const previousHandIds = new Set(ended.state.hand.map((card) => card.instanceId));
    const arrivingCardIds = resolved.state.hand.filter((card) => !previousHandIds.has(card.instanceId)).map((card) => card.instanceId);
    setDrawnCardIds(arrivingCardIds);
    if (arrivingCardIds.length > 0) window.setTimeout(() => setDrawnCardIds((current) => current.filter((id) => !arrivingCardIds.includes(id))), motionMs(390));
    const enemyVisuals = preparedIntents.flatMap(({ enemyId, intent }) => {
      const before = ended.state.party.find((member) => member.id === intent.targetCharacterId)?.health.current;
      const after = resolved.state.party.find((member) => member.id === intent.targetCharacterId)?.health.current;
      if (before === undefined || after === undefined || after >= before) return [];
      return [{ id: ++visualSequence.current, kind: "enemy-attack" as const, enemyId, targetCharacterId: intent.targetCharacterId }];
    });
    setVisualEvents(enemyVisuals);
    setSelectedCardId(null);
    setMessage("");
    const enemyMessages = resolved.state.log.slice(ended.state.log.length);
    const toasts = mapEnemyMessagesToToasts(resolved.state.enemies, enemyMessages, game.round, ended.state.log.length, resolved.state.rolls.slice(ended.state.rolls.length));
    if (toasts.length > 0) setEnemyToastQueue((current) => [...current, ...toasts]);
  }

  useEffect(() => {
    const newlyDead = game.party.filter((member) => !member.alive && !leavingIds.includes(member.id) && !goneIds.includes(member.id)).map((member) => member.id);
    if (newlyDead.length === 0) return;
    setLeavingIds((current) => [...current, ...newlyDead]);
    window.setTimeout(() => {
      setGoneIds((current) => [...current, ...newlyDead]);
      setLeavingIds((current) => current.filter((id) => !newlyDead.includes(id)));
      setGame((current) => discardDeadHands(current));
    }, motionMs(DEATH_EXIT_MS));
  }, [game.party, leavingIds, goneIds]);

  function finishCombat() {
    if (game.phase === "victory" || game.phase === "defeat") {
      onFinish(game.phase, game.party, game.seed, game.roundsCompleted, game.bossArrived && game.phase === "victory", game.enemies);
    }
  }

  const finished = game.phase === "victory" || game.phase === "defeat";

  return (
    <main className="app-shell combat-screen" onDropCapture={(event) => { dropPointRef.current = { x: event.clientX, y: event.clientY }; }}>
      {playerRolls && <div className="roll-blocker" aria-hidden="true" />}
      {devMode && (game.phase === "player" || game.phase === "enemy") && (
        <div className="debug-combat-bar">
          <button onClick={() => setGame(winCombat)}>🛠 {t.debug.winCombat}</button>
          <button onClick={() => setGame(loseCombat)}>🛠 {t.debug.loseCombat}</button>
        </div>
      )}
      <header className="combat-meta-row">
        <div className="combat-round-chip">{t.combat.round(game.round.toString().padStart(2, "0"))}</div>
        <h1>{roomTitle}</h1>
        <span className="rooms-visited-count" title={t.combat.visitedRooms(roomsVisited)} aria-label={t.combat.visitedRooms(roomsVisited)}>{roomsVisited.toString().padStart(2, "0")}</span>
      </header>

      <div className="combat-layout">
        <section className="battlefield" aria-label={t.combat.battlefield}>
          <div className="enemy-stage">
          <div className="section-label"><span className="eyebrow">{t.combat.enemies}</span><span>{t.combat.standingEnemies(game.enemies.filter((enemy) => !enemy.defeated && !getEnemyDefinition(enemy.definitionId).structure).length)}</span></div>
          <div className="enemy-list">
            {enemySlots.map(({ slotId, enemy }) => (
              <EnemyPanel
                key={`${slotId}-${illusionLayout ? "illusions" : "real"}-${visualEvents.find((event) => event.enemyId === slotId)?.id ?? "idle"}`}
                enemy={enemy}
                revealing={illusionLayout !== null}
                visualEvent={visualEvents.find((event) => event.enemyId === slotId) ?? null}
                selectedDefinition={selectedDefinition}
                draggingDefinition={draggingDefinition}
                toast={activeEnemyToast?.enemyId === slotId ? activeEnemyToast : null}
                phase={game.phase}
                onTarget={(part) => selectedCard && useCard(selectedCard.instanceId, slotId, part)}
                onDropCard={(cardId, part) => useCard(cardId, slotId, part)}
              />
            ))}
          </div>
          </div>
          <div className="section-label party-label"><span className="eyebrow">{t.common.party}</span><span>{t.combat.living(game.party.filter((member) => member.alive).length)}</span></div>
          <div className="party-list" ref={partyListRef}>
            {visibleParty.map((character) => {
              const characterEvents = visualEvents.filter((event) => event.actorId === character.id || event.targetCharacterId === character.id);
              const partyEffects = characterEvents.flatMap((event): PartyVisualEffect[] => {
                if (event.kind === "restore" && event.targetCharacterId === character.id && event.resource) return [{ id: event.id, kind: "resource", resource: event.resource }];
                if (event.kind === "enemy-attack" && event.targetCharacterId === character.id) return [{ id: event.id, kind: "physical" }];
                return [];
              });
              return <PartyCharacterCard
                className={`${(isSelectedLoot || canUseNonAttackCardOnCharacter(selectedDefinition, character)) && game.phase === "player" && character.alive ? "aim-target" : ""} ${(isDraggingLoot || canUseNonAttackCardOnCharacter(draggingDefinition, character)) && character.alive ? "drop-ready" : ""} ${(isDraggingLoot || canUseNonAttackCardOnCharacter(draggingDefinition, character)) && character.id === draggingOverPartyId ? "drop-target" : ""} ${draggingCard && draggingCard.ownerId === character.id && !isDraggingLoot ? "card-owner-lift" : ""} ${visualEvents.some((event) => event.actorId === character.id) ? "card-user-bump" : ""} ${visualEvents.some((event) => event.kind === "block" && event.targetCharacterId === character.id) ? "block-sheen" : ""} ${visualEvents.some((event) => event.kind === "enemy-attack" && event.targetCharacterId === character.id) ? "physical-hit" : ""} ${leavingIds.includes(character.id) ? "party-card-leaving" : ""}`}
                data-flip-id={character.id}
                character={character}
                statusTransitions={statusTransitions[character.id]}
                key={`${character.id}-${characterEvents[characterEvents.length - 1]?.id ?? "idle"}`}
                visualEffect={partyEffects}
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
              >
                {playerRolls?.rolls.some((roll) => roll.ownerId === character.id) && <RollTokens rolls={playerRolls.rolls.filter((roll) => roll.ownerId === character.id)} />}
              </PartyCharacterCard>;
            })}
            {Array.from({ length: Math.max(0, PARTY_CAPACITY - visibleParty.length) }, (_, index) => <EmptyPartySlot key={`party-slot-${index}`} />)}
          </div>
        </section>

      </div>

      <section className="panel hand-panel combat-hand">
        {(selectedDefinition || message || selectedCard) && <div className="hand-action-status">
          {isSelectedLoot && <p>{hasLootRecipientAvailable ? t.combat.lootNeedsRecipient : t.combat.lootNoRecipient}</p>}
          {isSelectedLoot && !hasLootRecipientAvailable && <button className="quiet-button" onClick={() => leaveLootInRoom(selectedCard.instanceId)}>{t.combat.leaveLoot}</button>}
          {(selectedDefinition || message) && <p>{selectedDefinition ? `${selectedDefinition.description} ${selectedDefinition.kind === "attack" ? t.combat.chooseEnemyPart : t.combat.chooseCharacterTarget}` : message}</p>}
          {selectedCard && <button className="quiet-button" onClick={() => setSelectedCardId(null)}>{t.combat.cancelSelection}</button>}
        </div>}
        <div className="combat-hand-layout">
          <aside className="hand-left-controls"><PileHandButton buttonRef={drawButtonRef} label={t.combat.pileButtons.draw} count={drawCount} onClick={() => setPileView("draw")} /></aside>
          <div className="hand-card-lane" ref={handLaneRef}>
            <div className="cards-row playable-cards" style={{ gap: shouldOverlapCards ? 0 : normalCardGap }}>
              {game.hand.filter((card) => card.instanceId !== playerRolls?.cardId).map((card, index) => <CardButton
                key={card.instanceId}
                card={card}
                game={game}
                selected={card.instanceId === selectedCardId}
                disabled={game.phase !== "player" || finished}
                overlap={index === 0 ? 0 : cardOverlap}
                arrival={drawnCardIds.includes(card.instanceId)}
                drawButtonRef={drawButtonRef}
                onClick={() => setSelectedCardId(card.instanceId)}
                onDragStart={(event) => {
                  event.dataTransfer.setData("text/plain", card.instanceId);
                  event.dataTransfer.effectAllowed = "move";
                  setDraggingCardId(card.instanceId);
                  setSelectedCardId(card.instanceId);
                }}
                onDragEnd={() => {
                  dropPointRef.current = null;
                  setDraggingCardId(null);
                  setDraggingOverPartyId(null);
                }}
              />)}
              {departingCards.map((departure) => <article
                aria-hidden="true"
                className={`card-preview playable-card departing-card departing-card-${departure.destination}`}
                key={departure.id}
                style={{ "--start-x": `${departure.startX}px`, "--start-y": `${departure.startY}px`, "--exit-x": `${departure.x}px`, "--exit-y": `${departure.y}px`, "--exit-mid-x": `${departure.startX + (departure.x - departure.startX) * 0.55}px`, "--exit-mid-y": `${departure.startY + (departure.y - departure.startY) * 0.55}px` } as CSSProperties}
              ><GameCardFace card={departure.card} ownerName={departure.ownerName} />{departure.destination === "consumed" && <ParticleBurst className="consumable-trail-burst" turn={(departure.visualId * 53) % 360} />}</article>)}
              {game.hand.length === 0 && <p className="empty-hand">{t.combat.emptyHand}</p>}
            </div>
          </div>
          <aside className="hand-right-controls">
            {!finished && <button className="end-turn-button" disabled={game.phase !== "player"} onClick={endTurn}>{game.phase === "enemy" ? t.combat.resolvingEnemies : t.combat.playerPhase}</button>}
            <PileHandButton buttonRef={discardButtonRef} label={t.combat.pileButtons.discard} count={discardCount} onClick={() => setPileView("discard")} />
            {consumedCount > 0 && <PileHandButton buttonRef={consumedButtonRef} label={t.combat.pileButtons.consumed} count={consumedCount} onClick={() => setPileView("consumed")} />}
          </aside>
        </div>
      </section>
      <footer className="footer-note">{isBossFight ? t.combat.bossRoom : game.bossArrived ? t.combat.bossArrived : pursuitBoss ? t.combat.pursuitStatus(Math.min(pursuitRounds + game.roundsCompleted, pursuitLimit), pursuitLimit) : ""} {t.combat.targetsReveal}</footer>
      {finished && (
        <div className="combat-result-backdrop">
          <section className="combat-result-modal" role="dialog" aria-modal="true" aria-labelledby="combat-result-title">
            <span className="eyebrow">{t.combat.resultEyebrow}</span>
            <h2 id="combat-result-title">{game.phase === "victory" ? t.combat.victory : t.combat.defeat}</h2>
            <p>{game.phase === "victory" ? t.combat.roomClear : t.combat.runOver}</p>
            <button className="modal-continue-button" onClick={finishCombat}>{finishLabel}</button>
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
              <div><span className="eyebrow">{t.combat.pileState}</span><h2 id="pile-modal-title">{pileTitle(pileView)} <small>({pileCards.length})</small></h2></div>
              <button className="pile-modal-close" aria-label={t.common.close} onClick={() => setPileView(null)}>×</button>
            </header>
            {pileCards.length === 0
              ? <p className="pile-empty">{t.combat.noCardsInPile}</p>
              : <div className="pile-modal-cards">{pileCards.map((card) => <article className="card-preview modal-card-preview" key={card.instanceId}><GameCardFace card={card} ownerName={game.party.find((member) => member.id === card.ownerId)?.name ?? t.combat.unknownCharacter} /></article>)}</div>}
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
  const noAvailableDestination = recipients.every((character) => getLootRecipientError(game, character.id, card.definitionId) !== null) && inventoryCount >= MAX_INVENTORY_SIZE;
  return (
    <div className="loot-choice-backdrop">
      <section className="loot-choice-modal" role="dialog" aria-modal="true" aria-labelledby="loot-choice-title">
        <span className="eyebrow">{t.combat.lootEyebrow}</span>
        <h2 id="loot-choice-title">{t.combat.lootQuestion(pending.enemyName, cardName)}</h2>
        <article className="card-preview loot-choice-card"><GameCardFace card={card} ownerName={t.combat.rewardInventory} /></article>
        <div className="loot-recipient-options">
          {recipients.map((character) => { const error = getLootRecipientError(game, character.id, card.definitionId); return <button key={character.id} disabled={error !== null} title={error ?? undefined} onClick={() => onChooseCharacter(card.instanceId, character.id)}><strong>{character.name}</strong><small>{t.combat.deckCards(character.deck.length)}</small></button>; })}
          <button disabled={inventoryCount >= MAX_INVENTORY_SIZE} onClick={() => onChooseInventory(card.instanceId)}><strong>{t.combat.inventoryLabel}</strong><small>{t.combat.inventoryCount(inventoryCount)}</small></button>
        </div>
        {noAvailableDestination && <button className="loot-leave-button" onClick={() => onLeaveLoot(card.instanceId)}>{t.combat.leaveLootRoom}</button>}
      </section>
    </div>
  );
}

function mapEnemyMessagesToToasts(enemies: EnemyState[], messages: string[], round: number, logOffset: number, rolls: CombatRoll[]): EnemyToast[] {
  const usedEnemyIds = new Set<string>();
  const toasts: EnemyToast[] = [];
  for (const [index, message] of messages.entries()) {
    const enemy = enemies.find((candidate) => !usedEnemyIds.has(candidate.id) && message.startsWith(`${candidate.name} `));
    if (!enemy) continue;
    usedEnemyIds.add(enemy.id);
    toasts.push({ id: `${round}-${logOffset}-${index}-${enemy.id}`, enemyId: enemy.id, message, rolls: rolls.filter((roll) => roll.ownerId === enemy.id) });
  }
  return toasts;
}

function PileHandButton({ label, count, onClick, buttonRef }: { label: string; count: number; onClick: () => void; buttonRef?: Ref<HTMLButtonElement> }) {
  return <button ref={buttonRef} className="pile-hand-button" aria-label={t.combat.turnTooltip(label, count)} onClick={onClick}><span>{label}</span><strong>{count}</strong></button>;
}

function CardButton({ card, game, selected, disabled, overlap, arrival, drawButtonRef, onClick, onDragStart, onDragEnd }: { card: CardInstance; game: CombatState; selected: boolean; disabled: boolean; overlap: number; arrival: boolean; drawButtonRef: { current: HTMLButtonElement | null }; onClick: () => void; onDragStart: DragEventHandler<HTMLButtonElement>; onDragEnd: DragEventHandler<HTMLButtonElement> }) {
  const cardButtonRef = useRef<HTMLButtonElement>(null);
  const owner = game.party.find((member) => member.id === card.ownerId);
  const isLoot = card.ownerId === UNASSIGNED_LOOT_OWNER_ID;
  useLayoutEffect(() => {
    if (!arrival || !cardButtonRef.current || !drawButtonRef.current) return;
    const cardRect = cardButtonRef.current.getBoundingClientRect();
    const drawRect = drawButtonRef.current.getBoundingClientRect();
    cardButtonRef.current.style.setProperty("--draw-x", `${drawRect.left + drawRect.width / 2 - cardRect.left - cardRect.width / 2}px`);
    cardButtonRef.current.style.setProperty("--draw-y", `${drawRect.top + drawRect.height / 2 - cardRect.top - cardRect.height / 2}px`);
  }, [arrival, card.instanceId, drawButtonRef]);
  return (
    <button ref={cardButtonRef} data-flip-id={card.instanceId} className={`card-preview playable-card ${selected ? "selected" : ""} ${isLoot ? "unassigned-loot-card" : ""} ${arrival ? "card-draw-arrive" : ""} ${!isLoot && owner && !owner.alive ? "dying-card" : ""}`} style={{ marginLeft: overlap > 0 ? -overlap : 0 }} disabled={disabled || (!isLoot && !owner?.alive)} draggable={!disabled && (isLoot || Boolean(owner?.alive))} onDragStart={onDragStart} onDragEnd={onDragEnd} onClick={onClick}>
      <GameCardFace card={card} ownerName={isLoot ? t.combat.rewardInventory : owner?.name ?? t.combat.unknownCharacter} />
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
  return t.combat.pile[pile];
}

function EnemyPanel({ enemy, revealing, visualEvent, selectedDefinition, draggingDefinition, toast, phase, onTarget, onDropCard }: { enemy: EnemyState; revealing: boolean; visualEvent: CombatVisualEvent | null; selectedDefinition: ReturnType<typeof getCardDefinition> | null; draggingDefinition: ReturnType<typeof getCardDefinition> | null; toast: EnemyToast | null; phase: CombatState["phase"]; onTarget: (part: BodyPartName) => void; onDropCard: (cardId: string, part: BodyPartName) => void }) {
  const targetable = selectedDefinition?.kind === "attack" && !enemy.defeated;
  const canDropAttack = draggingDefinition?.kind === "attack" && !enemy.defeated && phase === "player";
  const intent = enemy.intent;
  const [dragOverPart, setDragOverPart] = useState<BodyPartName | null>(null);
  const [hoveredPart, setHoveredPart] = useState<BodyPartName | null>(null);
  const definition = getEnemyDefinition(enemy.definitionId);
  const parts = BODY_PARTS.filter((part) => enemy.parts[part].max > 0);
  return (
    <article className={`enemy-panel ${revealing ? "illusion-reveal" : ""} ${enemy.rage ? "is-raging" : ""} ${enemy.defeated ? "defeated" : ""} ${visualEvent?.kind === "enemy-attack" ? "enemy-strike" : ""}`}>
      {visualEvent?.kind === "enemy-attack" && <ParticleBurst className="enemy-attack-burst" turn={(visualEvent.id * 53) % 360} />}
      {toast && toast.rolls.length > 0 && <RollTokens key={`rolls-${toast.id}`} rolls={toast.rolls} />}
      {toast && <div key={toast.id} className="enemy-toast" role="status" style={toast.rolls.length > 0 ? { animationDelay: `${motionMs(ROLL_SPIN_MS)}ms` } : undefined}>{toast.message}</div>}
      <div className="enemy-panel-top">
        <h2>{enemy.name}</h2>
        <div className="enemy-right">
          {intent && !enemy.defeated && <button className="intent-icon" type="button" aria-label={t.combat.intentAriaLabel(intent.label, intent.description)} data-tooltip={t.combat.intentAriaLabel(intent.label, intent.description)}><span className="intent-emoji" aria-hidden="true">{intent.icon}</span><span className="intent-label">{intent.label}</span></button>}
          {enemy.rage && <span className="rage-label">{t.combat.rage}</span>}
          {enemy.conditions.map((id) => <span key={id} className={`status-badge status-${id}`} role="img" aria-label={t.statusEffects[id].name} title={`${t.statusEffects[id].name}: ${t.statusEffects[id].description(1, 0)}`}>{STATUS_ICONS[id]}</span>)}
          {enemy.defeated && <span className="defeated-label">{t.combat.defeated}</span>}
        </div>
      </div>
      <div className="enemy-body">
      <EnemyFigure
        enemyId={enemy.definitionId}
        icon={definition.icon}
        label={t.bestiary.illustration(enemy.name)}
        destroyedParts={parts.filter((part) => enemy.parts[part].current === 0)}
        aimedPart={dragOverPart ?? (targetable ? hoveredPart : null)}
        hitPart={visualEvent?.kind === "attack" ? visualEvent.part : null}
      />
      <div className="enemy-parts">
        {parts.map((part) => {
          const value = enemy.parts[part];
          return (
            <div
              className={`enemy-part enemy-part-${part} ${value.current === 0 ? "destroyed" : ""} ${targetable && value.current > 0 ? "aim-target" : ""} ${canDropAttack && value.current > 0 ? "drop-ready" : ""} ${dragOverPart === part ? "drop-target" : ""} ${visualEvent?.kind === "attack" && visualEvent.part === part ? "physical-impact" : ""}`}
              key={`${part}-${visualEvent?.kind === "attack" && visualEvent.part === part ? visualEvent.id : "idle"}`}
              role={targetable && value.current > 0 ? "button" : undefined}
              tabIndex={targetable && value.current > 0 ? 0 : undefined}
              onMouseEnter={() => setHoveredPart(part)}
              onMouseLeave={() => setHoveredPart(null)}
              onFocus={() => setHoveredPart(part)}
              onBlur={() => setHoveredPart(null)}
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
              {visualEvent?.kind === "attack" && visualEvent.part === part && <ParticleBurst className="enemy-part-burst" turn={(visualEvent.id * 53) % 360} />}
              <div className="part-tag">
              <div className="part-line"><span>{definition.structure ? t.enemies.structurePart : PART_LABELS[part]}</span><strong>{value.current}/{value.max}</strong></div>
              <div className="part-meter"><span style={{ width: `${(value.current / value.max) * 100}%` }} /></div>
              </div>
            </div>
          );
        })}
      </div>
      </div>
      {enemy.stealCount > 0 && <p className="stolen-note">{t.combat.stolenCards(enemy.stealCount)}</p>}
    </article>
  );
}

function ParticleBurst({ className, turn }: { className: string; turn: number }) {
  return <span className={`combat-particle-burst ${className}`} style={{ "--burst-turn": `${turn}deg` } as CSSProperties} aria-hidden="true">{Array.from({ length: 9 }, (_, index) => <i key={index} />)}</span>;
}

