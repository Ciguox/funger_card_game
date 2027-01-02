import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type DragEventHandler, type Ref } from "react";
import { motionMs } from "../../components/motion";
import { ROLL_HOLD_MS, ROLL_SPIN_MS, RollTokens } from "../../components/RollTokens";
import { loseCombat, winCombat } from "../../game/debug/debug";
import { useSettings } from "../../persistence/settings";
import { getCardDefinition } from "../../game/content/cards";
import { hasCondition } from "../../game/engine/statusEffects";
import { TUNING } from "../../game/content/tuning";
import { getEnemyDefinition, getPartName } from "../../game/content/enemies";
import { EmptyPartySlot, PartyCharacterCard, type PartyVisualEffect } from "../../components/PartyCharacterCard";
import { STATUS_ICONS, useStatusTransitions } from "../../components/statusEffects";
import { GangreneFill } from "../../components/GangreneFill";
import { EnemyFigure } from "../../components/EnemyFigure";
import { GameCardFace } from "../../components/GameCardFace";
import { useEscape } from "../../components/useEscape";
import { useFlip } from "../../components/useFlip";
import { assignLootCard, canRaiseEnemy, canRestoreCharacter, canStealFrom, discardDeadHands, discardUnassignedLoot, endPlayerPhase, getCardLockMessage, getIllusionLayout, getLootRecipientError, getSkillError, ILLUSION_PREFIX, isLimbBehind, leavesCombatOnUse, playCard, resolveEnemyPhase, startCombat, storeUnassignedLoot, UNASSIGNED_LOOT_OWNER_ID } from "../../game/engine/combat";
import { MAX_DECK_SIZE, MAX_INVENTORY_SIZE, MAX_PARTY_SIZE } from "../../game/content/items";
import type { ActionResult, BodyPartName, CardInstance, CharacterState, CombatRoll, CombatSetupEnemy, CombatState, EnemyIntent, EnemyState, ResourceKind, StatusEffect } from "../../game/model/types";
import { getBossDistance } from "../../game/run/run";
import { t } from "../../i18n";
import { LookBack } from "../exploration/LookBack";
import { BossArrival } from "./BossArrival";

const BODY_PARTS: BodyPartName[] = ["head", "torso", "legs"];
/** Lo que tarda en desvanecerse un integrante muerto, con sus cartas de la mano, antes de retirarlo (.party-card-leaving, .dying-card). */
const DEATH_EXIT_MS = 520;
/** Lo que se ve el final de la ronda antes de que irrumpa el jefe; sin animaciones, lo justo para leer las barras. */
const ARRIVAL_DELAY_MS = 1500;
const MIN_ARRIVAL_DELAY_MS = 600;
type PileView = "draw" | "discard" | "consumed";

interface CombatScreenProps {
  roomTitle: string;
  party: CharacterState[];
  enemies: CombatSetupEnemy[];
  seed: number;
  pursuitRounds?: number;
  pursuitLimit?: number;
  /** Multiplicador de vida enemiga de la dificultad. */
  enemyHealthMultiplier?: number;
  /** Sin jefe (simulador), no irrumpe ni se puede mirar atrás. */
  pursuitBoss?: CombatSetupEnemy;
  isBossFight?: boolean;
  /** El jefe ha alcanzado al grupo fuera de un combate: se presenta antes de empezar. */
  ambushed?: boolean;
  /** Texto del botón que cierra el resultado; por defecto, volver a la exploración. */
  finishLabel?: string;
  inventoryCount: number;
  onLootToInventory: (card: CardInstance) => boolean;
  /** Tras cada cambio: el grupo, con el botín ya repartido aunque se gaste antes de terminar, y los enemigos, también los que se suman. */
  onChange?: (party: CharacterState[], enemies: EnemyState[]) => void;
  /** `enemies` es el estado final de los enemigos, para contar los derrotados en el bestiario. */
  onFinish: (result: "victory" | "defeat", party: CharacterState[], seed: number, roundsCompleted: number, bossDefeated: boolean, enemies: EnemyState[]) => void;
  /** Se ganó o perdió con las herramientas de depuración. */
  onDebugUsed?: () => void;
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
  delay: number;
}

interface ScreenPoint {
  x: number;
  y: number;
}

function getCenter(element: Element | null): ScreenPoint | null {
  const rect = element?.getBoundingClientRect();
  return rect ? { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 } : null;
}

export function CombatScreen({ roomTitle, party, enemies, seed, pursuitRounds = 0, pursuitLimit = 0, pursuitBoss, enemyHealthMultiplier = 1, isBossFight = false, ambushed = false, finishLabel = t.combat.returnExploration, inventoryCount, onLootToInventory, onChange, onFinish, onDebugUsed }: CombatScreenProps) {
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
      gangreneLoss: character.gangreneLoss,
      companion: character.companion,
      deathCause: character.deathCause,
      deck: [...character.deck],
      inactive: character.inactive,
      accessories: character.accessories,
    })),
    enemies,
    seed,
    isBossFight,
    enemyHealthMultiplier,
  ));
  const statusTransitions = useStatusTransitions(game.party, { announceSanityOnMount: !isBossFight });
  const [selectedCardId, setSelectedCardId] = useState<string | null>(null);
  const [draggingCardId, setDraggingCardId] = useState<string | null>(null);
  /** El último integrante sin cordura que usó las ilusiones: siguen a la vista mientras a alguien sin cordura le queden ataques. */
  const [illusionHolderId, setIllusionHolderId] = useState<string | null>(null);
  const [draggingOverPartyId, setDraggingOverPartyId] = useState<string | null>(null);
  /** El jefe irrumpe: tras ver el final de la ronda (`state`, el combate ya con él) se presenta y ocupa su sitio. */
  const [arrival, setArrival] = useState<{ state: CombatState | null; shown: boolean } | null>(ambushed ? { state: null, shown: true } : null);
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
  /** La carta robada a un enemigo llega a la mano desde él, no desde el mazo de robo. */
  const [stolenArrival, setStolenArrival] = useState<{ cardId: string; origin: ScreenPoint } | null>(null);
  // Integrantes muertos: primero se desvanecen (leaving) y después se retiran con sus cartas de la mano (gone).
  const [leavingIds, setLeavingIds] = useState<string[]>([]);
  const [goneIds, setGoneIds] = useState<string[]>([]);
  const visualSequence = useRef(0);

  useEffect(() => {
    onChange?.(game.party, game.enemies);
  }, [game.party, game.enemies]);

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
  const nextLootId = game.hand.find((card) => card.ownerId === UNASSIGNED_LOOT_OWNER_ID)?.definitionId;
  const hasLootRecipientAvailable = game.party.some((member) => getLootRecipientError(game, member.id, nextLootId) === null);
  const selectedDefinition = useMemo(
    () => selectedCard && selectedCard.ownerId !== UNASSIGNED_LOOT_OWNER_ID ? getCardDefinition(selectedCard.definitionId) : null,
    [selectedCard],
  );
  const isDraggingLoot = draggingCard?.ownerId === UNASSIGNED_LOOT_OWNER_ID;
  const draggingDefinition = draggingCard && !isDraggingLoot ? getCardDefinition(draggingCard.definitionId) : null;
  // Un ataque de un integrante sin cordura muestra las ilusiones, que siguen ahí entre un ataque y el siguiente, también
  // del resto sin cordura. Al cancelar, pasar a alguien con cordura o quedarse sin ataques, los reales vuelven a su sitio.
  const isAttack = (card: CardInstance) => card.ownerId !== UNASSIGNED_LOOT_OWNER_ID && getCardDefinition(card.definitionId).kind === "attack";
  const aimingCard = selectedCard ?? draggingCard;
  const illusionOwnerId = aimingCard && isAttack(aimingCard) ? aimingCard.ownerId
    : illusionHolderId !== null ? game.hand.find((card) => isAttack(card) && getLockMessage(game, card) === null && getIllusionLayout(game, card.ownerId) !== null)?.ownerId ?? null : null;
  const illusionLayout = illusionOwnerId !== null && game.phase === "player" ? getIllusionLayout(game, illusionOwnerId) : null;
  // Las que ya se veían no repiten su aparición.
  const illusionsEntering = illusionLayout !== null && illusionHolderId === null;
  const enemySlots = (illusionLayout ?? game.enemies.filter((enemy) => !enemy.hostId).map((enemy) => enemy.id)).flatMap((slotId) => {
    const enemy = game.enemies.find((item) => item.id === slotId.replace(ILLUSION_PREFIX, ""));
    // Las extremidades se dibujan con su dueño.
    if (!enemy || enemy.hostId) return [];
    const limbs = game.enemies.filter((item) => item.hostId === enemy.id);
    const limbSlotIds = illusionLayout?.filter((id) => limbs.some((limb) => limb.id === id.replace(ILLUSION_PREFIX, ""))) ?? limbs.map((limb) => limb.id);
    // Una ilusión no recibe golpes ni actúa: los efectos se ven solo sobre el enemigo real.
    const memberIds = slotId === enemy.id ? [enemy.id, ...limbs.map((limb) => limb.id)] : [];
    return [{
      slotId,
      enemy,
      limbs: limbSlotIds.map((id): LimbSlot => {
        const index = limbs.findIndex((limb) => limb.id === id.replace(ILLUSION_PREFIX, ""));
        return { id, limb: limbs[index], index, behind: illusionLayout !== null && isLimbBehind(game, id) };
      }),
      // Solo se recolocan los enemigos que se copian enteros.
      mixed: illusionLayout !== null && limbs.length === 0 && !getEnemyDefinition(enemy.definitionId).structure,
      events: visualEvents.filter((event) => event.enemyId !== undefined && memberIds.includes(event.enemyId)),
      toast: activeEnemyToast && memberIds.includes(activeEnemyToast.enemyId) ? activeEnemyToast : null,
    }];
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

  useEscape(() => setPileView(null), pileView !== null);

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

  /** Al elegir una carta, las ilusiones a la vista siguen ahí si su dueño tampoco tiene cordura. */
  function keepIllusionsFor(card: CardInstance) {
    setIllusionHolderId(illusionLayout !== null && getIllusionLayout(game, card.ownerId) !== null ? card.ownerId : null);
  }

  function getHandCardElement(cardId: string): Element | null {
    return handLaneRef.current?.querySelector(`[data-flip-id="${CSS.escape(cardId)}"]`) ?? null;
  }

  /** Anima las cartas que viajan a una pila, una tras otra. */
  function departCards(cards: readonly { card: CardInstance; origin: ScreenPoint | null }[], destination: DepartingCard["destination"]) {
    if (cards.length === 0) return;
    const consumed = destination === "consumed";
    const lane = getCenter(handLaneRef.current);
    const target = consumed ? consumedButtonRef.current ?? discardButtonRef.current : discardButtonRef.current;
    const exit = getCenter(target);
    // El botón de consumidas aún no existe con la primera: aparecerá bajo el descarte.
    const missingButtonOffset = consumed && !consumedButtonRef.current && target ? target.getBoundingClientRect().height + 8 : 0;
    const departures = cards.map(({ card, origin }, index): DepartingCard => {
      const visualId = ++visualSequence.current;
      return {
        id: `${card.instanceId}-${visualId}`,
        visualId,
        card,
        destination,
        ownerName: game.party.find((member) => member.id === card.ownerId)?.name ?? t.combat.unknownCharacter,
        startX: lane && origin ? origin.x - lane.x : 0,
        startY: lane && origin ? origin.y - lane.y : 0,
        x: lane && exit ? exit.x - lane.x : 180,
        y: lane && exit ? exit.y + missingButtonOffset - lane.y : 70,
        delay: motionMs(index * 60),
      };
    });
    const ids = new Set(departures.map((departure) => departure.id));
    setDepartingCards((current) => [...current, ...departures]);
    window.setTimeout(() => setDepartingCards((current) => current.filter((item) => !ids.has(item.id))), motionMs(430 + cards.length * 60));
  }

  /** El botín robado sale del enemigo: una copia va a la mano y las demás, al descarte. */
  function showStolenCards(state: CombatState, enemyId: string) {
    const origin = getCenter(document.querySelector(`[data-enemy-slot="${CSS.escape(enemyId)}"]`));
    const known = new Set(game.party.flatMap((member) => member.deck.map((item) => item.instanceId)));
    const stolen = state.party.flatMap((member) => member.deck).filter((item) => !known.has(item.instanceId));
    const inHand = stolen.find((item) => state.hand.some((card) => card.instanceId === item.instanceId));
    setStolenArrival(inHand && origin ? { cardId: inHand.instanceId, origin } : null);
    departCards(stolen.filter((item) => item !== inHand).map((card) => ({ card, origin })), "discard");
  }

  function useCard(cardId: string, targetId: string, part?: BodyPartName) {
    const card = game.hand.find((item) => item.instanceId === cardId);
    const definition = card ? getCardDefinition(card.definitionId) : null;
    const result = playCard(game, cardId, targetId, part);
    const dropPoint = dropPointRef.current;
    dropPointRef.current = null;
    if (result.succeeded && card && definition) {
      if (definition.kind === "attack") setIllusionHolderId(getIllusionLayout(game, card.ownerId) ? card.ownerId : null);
      const origin = dropPoint ?? getCenter(getHandCardElement(cardId));
      const handIds = new Set(result.state.hand.map((item) => item.instanceId));
      // En guardia descarta también el resto de la mano.
      const discarded = game.hand.filter((item) => item.instanceId !== cardId && !handIds.has(item.instanceId)).map((item) => ({ card: item, origin: getCenter(getHandCardElement(item.instanceId)) }));
      departCards([{ card, origin }], leavesCombatOnUse(card) ? "consumed" : "discard");
      departCards(discarded, "discard");
      if (definition.kind === "steal") showStolenCards(result.state, targetId);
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
      const events = [event];
      if ((definition?.kind === "attack" || definition?.kind === "raise") && part) {
        const before = game.enemies.find((enemy) => enemy.id === targetId)?.parts[part].current ?? 0;
        const after = result.state.enemies.find((enemy) => enemy.id === targetId)?.parts[part].current ?? before;
        if (after < before) Object.assign(event, { kind: "attack" as const, enemyId: targetId, part });
        // Las armas que alcanzan otras partes muestran cada golpe.
        if (definition.kind === "attack" && (definition.extraTargets || definition.allEnemies)) {
          for (const enemy of result.state.enemies) {
            for (const other of BODY_PARTS) {
              const previous = game.enemies.find((item) => item.id === enemy.id)?.parts[other].current ?? 0;
              if (enemy.parts[other].current < previous && !(enemy.id === targetId && other === part)) events.push({ id: ++visualSequence.current, kind: "attack", enemyId: enemy.id, part: other });
            }
          }
        }
      } else if (definition?.kind === "block" || (definition?.kind === "skill" && definition.effect.kind === "doubleDefense")) {
        Object.assign(event, { kind: "block" as const, targetCharacterId: targetId });
      } else if (definition?.kind === "restore") {
        Object.assign(event, { kind: "restore" as const, targetCharacterId: targetId, resource: definition.resource });
        if (definition.wholeParty) {
          for (const member of game.party) {
            if (member.alive && member.id !== targetId && canRestoreCharacter(member, definition)) events.push({ id: ++visualSequence.current, kind: "restore", targetCharacterId: member.id, resource: definition.resource });
          }
        }
      }
      setVisualEvents(events);
      const handIds = new Set(game.hand.map((item) => item.instanceId));
      showDrawnCards(result.state.hand.filter((item) => !handIds.has(item.instanceId) && item.ownerId !== UNASSIGNED_LOOT_OWNER_ID).map((item) => item.instanceId));
      setSelectedCardId(null);
      setDraggingCardId(null);
    }
  }

  /** Anima las cartas que acaban de llegar del mazo de robo. */
  function showDrawnCards(cardIds: string[]) {
    setDrawnCardIds(cardIds);
    if (cardIds.length > 0) window.setTimeout(() => setDrawnCardIds((current) => current.filter((id) => !cardIds.includes(id))), motionMs(390));
  }

  /** Da al integrante todas las copias que admita; las demás siguen pendientes de repartir. */
  function giveLootToCharacter(cardId: string, characterId: string) {
    const first = assignLootCard(game, cardId, characterId);
    let state = first.state;
    if (first.succeeded) {
      for (const id of getLootCopies(game, cardId).filter((id) => id !== cardId)) {
        const next = assignLootCard(state, id, characterId);
        if (!next.succeeded) break;
        state = next.state;
      }
    }
    setGame(state);
    setMessage(first.succeeded ? "" : first.message);
    if (first.succeeded) {
      setSelectedCardId(null);
      setDraggingCardId(null);
    }
  }

  function leaveLootInRoom(cardId: string) {
    setGame(getLootCopies(game, cardId).reduce((state, id) => discardUnassignedLoot(state, id).state, game));
    setSelectedCardId(null);
    setMessage("");
  }

  function storeLootInInventory(cardId: string) {
    if (inventoryCount >= MAX_INVENTORY_SIZE) {
      setMessage(t.runMessages.inventoryFull);
      return;
    }
    let state = game;
    let error = "";
    // Las copias que no quepan siguen pendientes de repartir.
    for (const id of getLootCopies(game, cardId).slice(0, MAX_INVENTORY_SIZE - inventoryCount)) {
      const stored = storeUnassignedLoot(state, id);
      if (!stored.result.succeeded || !stored.card || !onLootToInventory(stored.card)) {
        error = stored.result.succeeded ? t.runMessages.inventoryFull : stored.result.message;
        break;
      }
      state = stored.result.state;
    }
    setGame(state);
    setMessage(error);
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
    const arrives = resolved.state.bossArrived && !game.bossArrived && resolved.state.phase === "player";
    // Hasta que el jefe se presente siguen a la vista los enemigos de esta ronda, con lo que han hecho.
    const shown: CombatState = arrives ? { ...resolved.state, phase: "enemy", bossArrived: false, enemies: ended.state.enemies, pendingLoot: [], illusions: [], displacedLimbs: [] } : resolved.state;
    setGame(shown);
    if (arrives) setArrival({ state: resolved.state, shown: false });
    const previousHandIds = new Set(ended.state.hand.map((card) => card.instanceId));
    const arrivingCardIds = resolved.state.hand.filter((card) => !previousHandIds.has(card.instanceId)).map((card) => card.instanceId);
    showDrawnCards(arrivingCardIds);
    const enemyVisuals = preparedIntents.flatMap(({ enemyId, intent }) => {
      const before = ended.state.party.find((member) => member.id === intent.targetCharacterId)?.health.current;
      const after = resolved.state.party.find((member) => member.id === intent.targetCharacterId)?.health.current;
      if (before === undefined || after === undefined || after >= before) return [];
      return [{ id: ++visualSequence.current, kind: "enemy-attack" as const, enemyId, targetCharacterId: intent.targetCharacterId }];
    });
    setVisualEvents(enemyVisuals);
    setSelectedCardId(null);
    setIllusionHolderId(null);
    setMessage("");
    const enemyMessages = resolved.state.log.slice(ended.state.log.length);
    const toasts = mapEnemyMessagesToToasts(shown.enemies, enemyMessages, game.round, ended.state.log.length, resolved.state.rolls.slice(ended.state.rolls.length));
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

  useEffect(() => {
    if (!arrival || arrival.shown) return;
    const timer = window.setTimeout(() => setArrival({ ...arrival, shown: true }), Math.max(MIN_ARRIVAL_DELAY_MS, motionMs(ARRIVAL_DELAY_MS)));
    return () => window.clearTimeout(timer);
  }, [arrival]);

  /** El jefe ocupa el sitio de los enemigos mientras su presentación aún tapa la pantalla. */
  function bringBoss() {
    setEnemyToastQueue([]);
    setActiveEnemyToast(null);
    setVisualEvents([]);
    if (arrival?.state) setGame(discardDeadHands(arrival.state));
  }

  function finishCombat() {
    if (game.phase === "victory" || game.phase === "defeat") {
      onFinish(game.phase, game.party, game.seed, game.roundsCompleted, game.bossArrived && game.phase === "victory", game.enemies);
    }
  }

  const finished = game.phase === "victory" || game.phase === "defeat";
  /** El jefe que aún persigue al grupo; null si ya está delante o no lo hay. */
  const pursuer = pursuitBoss && !game.bossArrived ? pursuitBoss : null;
  /** Las extremidades del jefe que tiene delante, que impiden darle la espalda. */
  const blockers = game.bossArrived ? game.enemies.filter((enemy) => enemy.hostId).map((enemy) => enemy.definitionId) : [];
  const hasPillars = game.enemies.some((enemy) => getEnemyDefinition(enemy.definitionId).structure);
  const pursuitSteps = pursuitRounds + game.roundsCompleted;

  return (
    <main className="app-shell combat-screen" onDropCapture={(event) => { dropPointRef.current = { x: event.clientX, y: event.clientY }; }}>
      {playerRolls && <div className="roll-blocker" aria-hidden="true" />}
      {devMode && !arrival && (game.phase === "player" || game.phase === "enemy") && (
        <div className="debug-combat-bar">
          <button onClick={() => { setGame(winCombat); onDebugUsed?.(); }}>🛠 {t.debug.winCombat}</button>
          <button onClick={() => { setGame(loseCombat); onDebugUsed?.(); }}>🛠 {t.debug.loseCombat}</button>
          {pursuer && <span>{t.debug.boss(getBossDistance(pursuitSteps, pursuitLimit))}</span>}
        </div>
      )}
      <header className="combat-meta-row">
        <div className="combat-round-chip">{t.combat.round(game.round.toString().padStart(2, "0"))}</div>
        <h1>{roomTitle}</h1>
      </header>

      <div className="combat-layout">
        <section className="battlefield" aria-label={t.combat.battlefield}>
          <div className="enemy-stage">
          <div className="enemy-list">
            {enemySlots.map(({ slotId, enemy, limbs, mixed, events, toast }) => (
              <EnemyPanel
                // Una figura con extremidades no se vuelve a montar: cada una repite sus animaciones por separado.
                key={limbs.length > 0 ? slotId : `${slotId}-${mixed ? "illusions" : "real"}-${events[0]?.id ?? "idle"}`}
                slotId={slotId}
                enemy={enemy}
                limbs={limbs}
                revealing={mixed && illusionsEntering}
                limbsEntering={illusionsEntering}
                visualEvents={events}
                selectedDefinition={selectedDefinition}
                draggingDefinition={draggingDefinition}
                toast={toast}
                phase={game.phase}
                onTarget={(limbId, part) => selectedCard && useCard(selectedCard.instanceId, limbId ?? slotId, part)}
                onDropCard={(cardId, limbId, part) => useCard(cardId, limbId ?? slotId, part)}
              />
            ))}
          </div>
          </div>
          <div className="party-list" ref={partyListRef}>
            {visibleParty.map((character) => {
              const characterEvents = visualEvents.filter((event) => event.actorId === character.id || event.targetCharacterId === character.id);
              const partyEffects = characterEvents.flatMap((event): PartyVisualEffect[] => {
                if (event.kind === "restore" && event.targetCharacterId === character.id && event.resource) return [{ id: event.id, kind: "resource", resource: event.resource }];
                if (event.kind === "enemy-attack" && event.targetCharacterId === character.id) return [{ id: event.id, kind: "physical" }];
                return [];
              });
              return <PartyCharacterCard
                className={`${(isSelectedLoot || canUseCardOnCharacter(selectedDefinition, character, selectedCard?.ownerId)) && game.phase === "player" && character.alive ? "aim-target" : ""} ${(isDraggingLoot || canUseCardOnCharacter(draggingDefinition, character, draggingCard?.ownerId)) && character.alive ? "drop-ready" : ""} ${(isDraggingLoot || canUseCardOnCharacter(draggingDefinition, character, draggingCard?.ownerId)) && character.id === draggingOverPartyId ? "drop-target" : ""} ${draggingCard && draggingCard.ownerId === character.id && !isDraggingLoot ? "card-owner-lift" : ""} ${visualEvents.some((event) => event.actorId === character.id) ? "card-user-bump" : ""} ${visualEvents.some((event) => event.kind === "block" && event.targetCharacterId === character.id) ? "block-sheen" : ""} ${visualEvents.some((event) => event.kind === "enemy-attack" && event.targetCharacterId === character.id) ? "physical-hit" : ""} ${leavingIds.includes(character.id) ? "party-card-leaving" : ""}`}
                data-flip-id={character.id}
                character={character}
                statusTransitions={statusTransitions[character.id]}
                key={`${character.id}-${characterEvents[characterEvents.length - 1]?.id ?? "idle"}`}
                visualEffect={partyEffects}
                role={(isSelectedLoot || canUseCardOnCharacter(selectedDefinition, character, selectedCard?.ownerId)) && game.phase === "player" && character.alive ? "button" : undefined}
                tabIndex={(isSelectedLoot || canUseCardOnCharacter(selectedDefinition, character, selectedCard?.ownerId)) && game.phase === "player" && character.alive ? 0 : undefined}
                onClick={() => {
                  if (selectedCard && isSelectedLoot && game.phase === "player" && character.alive) giveLootToCharacter(selectedCard.instanceId, character.id);
                  else if (selectedCard && canUseCardOnCharacter(selectedDefinition, character, selectedCard?.ownerId) && game.phase === "player" && character.alive) useCard(selectedCard.instanceId, character.id);
                }}
                onKeyDown={(event) => {
                  if ((event.key === "Enter" || event.key === " ") && selectedCard && (isSelectedLoot || canUseCardOnCharacter(selectedDefinition, character, selectedCard?.ownerId)) && game.phase === "player" && character.alive) {
                    event.preventDefault();
                    if (isSelectedLoot) giveLootToCharacter(selectedCard.instanceId, character.id);
                    else useCard(selectedCard.instanceId, character.id);
                  }
                }}
                onDragOver={(event) => {
                  if (game.phase === "player" && (isDraggingLoot || canUseCardOnCharacter(draggingDefinition, character, draggingCard?.ownerId)) && character.alive) {
                    event.preventDefault();
                    event.dataTransfer.dropEffect = "move";
                    setDraggingOverPartyId(character.id);
                  }
                }}
                onDragLeave={(event) => {
                  if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDraggingOverPartyId(null);
                }}
                onDrop={(event) => {
                  if ((!isDraggingLoot && !canUseCardOnCharacter(draggingDefinition, character, draggingCard?.ownerId)) || !character.alive) return;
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
            {Array.from({ length: Math.max(0, MAX_PARTY_SIZE - visibleParty.length) }, (_, index) => <EmptyPartySlot key={`party-slot-${index}`} />)}
          </div>
        </section>

      </div>

      {(pursuer || blockers.length > 0) && !finished && <LookBack
        bossId={pursuer?.definitionId ?? ""}
        steps={pursuitSteps}
        limit={pursuitLimit}
        previousSteps={pursuitRounds - TUNING.boss.stepsPerRoom}
        blockers={blockers}
        disabled={game.phase !== "player" || playerRolls !== null || arrival !== null}
      />}

      <section className="panel hand-panel combat-hand">
        {(selectedDefinition || message || selectedCard) && <div className="hand-action-status">
          {isSelectedLoot && <p>{hasLootRecipientAvailable ? t.combat.lootNeedsRecipient : t.combat.lootNoRecipient}</p>}
          {isSelectedLoot && !hasLootRecipientAvailable && <button className="quiet-button" onClick={() => leaveLootInRoom(selectedCard.instanceId)}>{t.combat.leaveLoot}</button>}
          {(selectedDefinition || message) && <p>{message || (selectedDefinition ? getTargetHint(selectedDefinition) : "")}</p>}
          {selectedCard && <button className="quiet-button" onClick={() => { setSelectedCardId(null); setIllusionHolderId(null); }}>{t.combat.cancelSelection}</button>}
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
                arrivalOrigin={stolenArrival?.cardId === card.instanceId ? stolenArrival.origin : null}
                drawButtonRef={drawButtonRef}
                lockMessage={getLockMessage(game, card)}
                onClick={() => {
                  // Una carta bloqueada no se elige: se explica por qué.
                  const lockMessage = getLockMessage(game, card);
                  setSelectedCardId(lockMessage ? null : card.instanceId);
                  keepIllusionsFor(card);
                  setMessage(lockMessage ?? "");
                }}
                onDragStart={(event) => {
                  event.dataTransfer.setData("text/plain", card.instanceId);
                  event.dataTransfer.effectAllowed = "move";
                  setMessage("");
                  keepIllusionsFor(card);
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
                style={{ "--start-x": `${departure.startX}px`, "--start-y": `${departure.startY}px`, "--exit-x": `${departure.x}px`, "--exit-y": `${departure.y}px`, "--exit-mid-x": `${departure.startX + (departure.x - departure.startX) * 0.55}px`, "--exit-mid-y": `${departure.startY + (departure.y - departure.startY) * 0.55}px`, animationDelay: `${departure.delay}ms` } as CSSProperties}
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
      <footer className="footer-note">{!game.bossArrived ? "" : hasPillars ? t.combat.bossRoom : t.combat.bossArrived} {t.combat.targetsReveal}</footer>
      {arrival?.shown && pursuitBoss && <BossArrival
        bossId={pursuitBoss.definitionId}
        text={arrival.state ? t.bossArrival.combat : t.bossArrival.exploration}
        onConfront={bringBoss}
        onClosed={() => setArrival(null)}
      />}
      {finished && (
        <div className="combat-result-backdrop">
          <section className="combat-result-modal" role="dialog" aria-modal="true" aria-labelledby="combat-result-title">
            <h2 id="combat-result-title">{game.phase === "victory" ? t.combat.victory : t.combat.defeat}</h2>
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
              <h2 id="pile-modal-title">{pileTitle(pileView)} <small>({pileCards.length})</small></h2>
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

/** Cartas pendientes del mismo botín: todas las copias de una pieza de equipo. */
function getLootCopies(game: CombatState, cardId: string): string[] {
  const enemyId = game.pendingLoot.find((loot) => loot.cardInstanceId === cardId)?.enemyId;
  return game.pendingLoot.filter((loot) => loot.enemyId === enemyId).map((loot) => loot.cardInstanceId);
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
        <h2 id="loot-choice-title">{t.combat.lootQuestion(pending.enemyName, cardName, getLootCopies(game, card.instanceId).length)}</h2>
        <article className="card-preview loot-choice-card"><GameCardFace card={card} /></article>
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

function CardButton({ card, game, lockMessage, selected, disabled, overlap, arrival, arrivalOrigin, drawButtonRef, onClick, onDragStart, onDragEnd }: { card: CardInstance; game: CombatState; lockMessage: string | null; selected: boolean; disabled: boolean; overlap: number; arrival: boolean; arrivalOrigin: ScreenPoint | null; drawButtonRef: { current: HTMLButtonElement | null }; onClick: () => void; onDragStart: DragEventHandler<HTMLButtonElement>; onDragEnd: DragEventHandler<HTMLButtonElement> }) {
  const cardButtonRef = useRef<HTMLButtonElement>(null);
  const owner = game.party.find((member) => member.id === card.ownerId);
  const isLoot = card.ownerId === UNASSIGNED_LOOT_OWNER_ID;
  useLayoutEffect(() => {
    const position = getCenter(cardButtonRef.current);
    const origin = arrivalOrigin ?? getCenter(drawButtonRef.current);
    if (!arrival || !position || !origin) return;
    cardButtonRef.current!.style.setProperty("--draw-x", `${origin.x - position.x}px`);
    cardButtonRef.current!.style.setProperty("--draw-y", `${origin.y - position.y}px`);
  }, [arrival, arrivalOrigin, card.instanceId, drawButtonRef]);
  return (
    <button ref={cardButtonRef} data-flip-id={card.instanceId} className={`card-preview playable-card ${selected ? "selected" : ""} ${isLoot ? "unassigned-loot-card" : ""} ${arrival ? "card-draw-arrive" : ""} ${!isLoot && owner && !owner.alive ? "dying-card" : ""} ${lockMessage ? "locked-card" : ""}`} aria-disabled={lockMessage ? true : undefined} title={lockMessage ?? undefined} style={{ marginLeft: overlap > 0 ? -overlap : 0 }} disabled={disabled || (!isLoot && !owner?.alive)} draggable={!disabled && !lockMessage && (isLoot || Boolean(owner?.alive))} onDragStart={onDragStart} onDragEnd={onDragEnd} onClick={onClick}>
      <GameCardFace card={card} ownerName={isLoot ? t.combat.rewardInventory : owner?.name ?? t.combat.unknownCharacter} />
    </button>
  );
}

function getLockMessage(game: CombatState, card: CardInstance): string | null {
  const owner = game.party.find((member) => member.id === card.ownerId);
  return owner?.alive ? getCardLockMessage(owner, getCardDefinition(card.definitionId)) : null;
}

function canUseCardOnCharacter(definition: ReturnType<typeof getCardDefinition> | null, character: CharacterState, ownerId: string | undefined): boolean {
  if (!definition || definition.kind === "attack" || definition.kind === "raise" || definition.kind === "steal") return false;
  // Un compañero se invoca sobre quien lanza el hechizo.
  if (definition.kind === "summon") return character.id === ownerId;
  if (definition.kind === "lure") return !hasCondition(character, "lure") && (!definition.selfOnly || character.id === ownerId);
  if (definition.kind === "skill") return getSkillError(definition, character, ownerId) === null;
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

function getTargetHint(definition: ReturnType<typeof getCardDefinition>): string {
  if (definition.kind === "raise") return t.combat.chooseUndead;
  if (definition.kind === "steal") return t.combat.messages.nothingToSteal;
  if (definition.kind === "summon") return t.combat.messages.chooseSummoner;
  if (definition.kind === "restore" && definition.wholeParty) return t.combat.chooseWholePartyTarget;
  if ((definition.kind === "lure" && definition.selfOnly) || (definition.kind === "skill" && (["draw", "redraw", "dodge", "stallBoss"].includes(definition.effect.kind) || (definition.effect.kind === "condition" && definition.effect.selfOnly)))) return t.combat.messages.chooseCardOwner;
  if (definition.kind === "skill" && definition.effect.kind === "doubleDefense") return t.combat.chooseDefendedTarget;
  if (definition.kind === "attack" && definition.destroys) return t.combat.messages.onlyPart(t.bodyParts[definition.destroys]);
  return definition.kind === "attack" ? t.combat.chooseEnemyPart : t.combat.chooseCharacterTarget;
}

function canAimAt(definition: AttackableDefinition, enemy: EnemyState): boolean {
  if (enemy.defeated) return false;
  if (definition?.kind === "steal") return canStealFrom(enemy);
  return definition?.kind === "attack" || (definition?.kind === "raise" && canRaiseEnemy(definition, enemy));
}

/** Algunas cartas solo apuntan a una parte. */
function canAimAtPart(definition: AttackableDefinition, part: BodyPartName): boolean {
  return definition?.kind !== "attack" || !definition.destroys || definition.destroys === part;
}

type AttackableDefinition = ReturnType<typeof getCardDefinition> | null;

/** Zona a la que se puede apuntar: una parte del cuerpo de un enemigo o una de sus extremidades. */
interface AimZone {
  key: string;
  enemy: EnemyState;
  part: BodyPartName;
  slot: LimbSlot | null;
}

/** Extremidad que se ve en una figura: la real o, sin cordura, también su copia (`illusion:<id>`). */
interface LimbSlot {
  id: string;
  limb: EnemyState;
  index: number;
  behind: boolean;
}

function EnemyPanel({ slotId, enemy, limbs, revealing, limbsEntering, visualEvents, selectedDefinition, draggingDefinition, toast, phase, onTarget, onDropCard }: {
  slotId: string;
  enemy: EnemyState;
  /** Sus extremidades y las copias que se vean, que se apuntan aparte. */
  limbs: LimbSlot[];
  revealing: boolean;
  /** Las copias de sus extremidades acaban de aparecer. */
  limbsEntering: boolean;
  /** Los del enemigo y los de sus extremidades, con el id real de cada uno. */
  visualEvents: CombatVisualEvent[];
  selectedDefinition: AttackableDefinition;
  draggingDefinition: AttackableDefinition;
  toast: EnemyToast | null;
  phase: CombatState["phase"];
  /** Sin extremidad, el objetivo es el propio enemigo. */
  onTarget: (limbId: string | null, part: BodyPartName) => void;
  onDropCard: (cardId: string, limbId: string | null, part: BodyPartName) => void;
}) {
  const targetable = canAimAt(selectedDefinition, enemy);
  const canDropAttack = canAimAt(draggingDefinition, enemy) && phase === "player";
  const [dragOverZone, setDragOverZone] = useState<string | null>(null);
  const [hoveredZone, setHoveredZone] = useState<string | null>(null);
  const definition = getEnemyDefinition(enemy.definitionId);
  const parts = BODY_PARTS.filter((part) => enemy.parts[part].max > 0);
  const zones: AimZone[] = [...parts.map((part) => ({ key: part, enemy, part, slot: null })), ...limbs.map((slot) => ({ key: slot.id, enemy: slot.limb, part: "torso" as const, slot }))];
  const aimedZone = dragOverZone ?? (targetable && zones.some((zone) => zone.key === hoveredZone && canAimAtPart(selectedDefinition, zone.part)) ? hoveredZone : null);
  const findEvent = (enemyId: string, kind: CombatVisualEvent["kind"]) => visualEvents.find((event) => event.enemyId === enemyId && event.kind === kind) ?? null;
  const strike = findEvent(enemy.id, "enemy-attack");
  const bodyHit = findEvent(enemy.id, "attack");
  const hitPart = bodyHit?.part ?? null;
  return (
    <article data-enemy-slot={slotId} className={`enemy-panel ${limbs.length > 0 ? "has-limbs" : ""} ${limbs.some((slot) => slot.behind) ? "has-copies" : ""} ${revealing ? "illusion-reveal" : ""} ${enemy.rage ? "is-raging" : ""} ${enemy.defeated ? "defeated" : ""} ${strike ? "enemy-strike" : ""}`}>
      {strike && <ParticleBurst className="enemy-attack-burst" turn={(strike.id * 53) % 360} />}
      {toast && toast.rolls.length > 0 && <RollTokens key={`rolls-${toast.id}`} rolls={toast.rolls} />}
      {toast && <div key={toast.id} className="enemy-toast" role="status" style={toast.rolls.length > 0 ? { animationDelay: `${motionMs(ROLL_SPIN_MS)}ms` } : undefined}>{toast.message}</div>}
      <div className="enemy-panel-top">
        <h2>{enemy.name}</h2>
        <div className="enemy-right">
          {!enemy.defeated && enemy.intent && <IntentIcon intent={enemy.intent} />}
          {enemy.rage && <span className="rage-label">{t.combat.rage}</span>}
          {!enemy.defeated && <StatusBadges effects={enemy.conditions.map((id) => ({ id, value: 1 }))} />}
          {enemy.defeated && <span className="defeated-label">{t.combat.defeated}</span>}
        </div>
      </div>
      <div className="enemy-body">
      <EnemyFigure
        enemyId={enemy.definitionId}
        icon={definition.icon}
        label={t.common.illustration(enemy.name)}
        destroyedParts={parts.filter((part) => enemy.parts[part].current === 0)}
        aimedPart={parts.find((part) => part === aimedZone) ?? null}
        hitPart={hitPart}
        hitId={bodyHit?.id ?? null}
        limbs={limbs.map(({ id, limb, index, behind }) => ({
          // Por sitio: lo que ya estaba delante no cambia al aparecer las ilusiones.
          key: `${index}-${behind ? "behind" : "front"}`,
          definitionId: limb.definitionId,
          index,
          behind,
          entering: behind && limbsEntering,
          lost: limb.defeated,
          aimed: aimedZone === id,
          hitId: findEvent(limb.id, "attack")?.id ?? null,
          strikeId: findEvent(limb.id, "enemy-attack")?.id ?? null,
        }))}
      />
      <div className="enemy-parts">
        {zones.map(({ key, enemy: owner, part, slot }) => {
          const value = owner.parts[part];
          const alive = value.current > 0;
          const aimable = targetable && alive && canAimAtPart(selectedDefinition, part);
          const droppable = canDropAttack && alive && canAimAtPart(draggingDefinition, part);
          const { bleed, conditions, gangreneLoss } = owner.afflictions[part];
          const total = value.max + gangreneLoss;
          const effects: StatusEffect[] = !alive || owner.defeated ? [] : [...(bleed > 0 ? [{ id: "bleed" as const, value: bleed }] : []), ...[...conditions, ...(slot ? owner.conditions : [])].map((id) => ({ id, value: 1 }))];
          const hitEvent = visualEvents.find((event) => event.enemyId === owner.id && event.kind === "attack" && event.part === part) ?? null;
          const limbStrike = slot ? findEvent(owner.id, "enemy-attack") : null;
          return (
            <div
              className={`enemy-part ${slot ? `enemy-limb enemy-limb-${slot.index + 1} ${slot.behind ? "behind" : ""}` : `enemy-part-${part}`} ${alive ? "" : "destroyed"} ${aimable ? "aim-target" : ""} ${droppable ? "drop-ready" : ""} ${dragOverZone === key ? "drop-target" : ""} ${hitEvent ? "physical-impact" : ""}`}
              key={`${key}-${hitEvent?.id ?? "idle"}`}
              role={aimable ? "button" : undefined}
              tabIndex={aimable ? 0 : undefined}
              onMouseEnter={() => setHoveredZone(key)}
              onMouseLeave={() => setHoveredZone(null)}
              onFocus={() => setHoveredZone(key)}
              onBlur={() => setHoveredZone(null)}
              onClick={() => { if (aimable) onTarget(slot?.id ?? null, part); }}
              onKeyDown={(event) => {
                if ((event.key === "Enter" || event.key === " ") && aimable) {
                  event.preventDefault();
                  onTarget(slot?.id ?? null, part);
                }
              }}
              onDragOver={(event) => {
                if (!droppable) return;
                event.preventDefault();
                event.dataTransfer.dropEffect = "move";
                setDragOverZone(key);
              }}
              onDragLeave={(event) => {
                if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDragOverZone(null);
              }}
              onDrop={(event) => {
                if (!droppable) return;
                event.preventDefault();
                const cardId = event.dataTransfer.getData("text/plain");
                if (cardId) onDropCard(cardId, slot?.id ?? null, part);
                setDragOverZone(null);
              }}
            >
              {hitEvent && <ParticleBurst className="enemy-part-burst" turn={(hitEvent.id * 53) % 360} />}
              {limbStrike && <ParticleBurst key={limbStrike.id} className="enemy-attack-burst" turn={(limbStrike.id * 53) % 360} />}
              {slot && phase === "player" && <LimbStatus limb={owner} />}
              {effects.length > 0 && <span className="part-status"><StatusBadges effects={effects} /></span>}
              <div className="part-tag">
              <div className="part-line"><span>{getPartName(getEnemyDefinition(owner.definitionId), part)}</span><strong>{value.current}/{value.max}</strong></div>
              <div className="part-meter"><span style={{ width: `${total > 0 ? (value.current / total) * 100 : 0}%` }} /><GangreneFill lost={gangreneLoss} total={total} /></div>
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

/** Estados de un enemigo o de una de sus partes. */
function StatusBadges({ effects }: { effects: readonly StatusEffect[] }) {
  return <>{effects.map(({ id, value }) => {
    const description = t.enemyStatusEffects[id]?.(value) ?? t.statusEffects[id].description(value, 0);
    return <b key={id} className={`status-badge status-${id}`} role="img" aria-label={t.statusEffects[id].name} title={`${t.statusEffects[id].name}: ${description}`}>{STATUS_ICONS[id]}{id === "bleed" ? value : ""}</b>;
  })}</>;
}

function IntentIcon({ intent }: { intent: EnemyIntent }) {
  const description = t.combat.intentAriaLabel(intent.label, intent.description);
  return <button className="intent-icon" type="button" aria-label={description} data-tooltip={description}><span className="intent-emoji" aria-hidden="true">{intent.icon}</span><span className="intent-label">{intent.label}</span></button>;
}

/** Sobre cada extremidad: el ataque que prepara o los turnos que le faltan para atacar o para regenerarse. */
function LimbStatus({ limb }: { limb: EnemyState }) {
  const [icon, label, description] = limb.intent
    ? [limb.intent.icon, limb.intent.label, t.combat.intentAriaLabel(limb.intent.label, limb.intent.description)]
    : limb.defeated ? ["♻️", String(limb.regeneration), t.combat.limbRegenerating(limb.regeneration)]
    : ["⏳", String(limb.recharge), t.combat.limbRecharging(limb.recharge)];
  // No es un botón: está dentro de la zona donde se apunta, que ya lo es.
  return <span className={`intent-icon limb-status ${limb.intent ? "" : "waiting"}`} role="img" aria-label={`${limb.name}. ${description}`} data-tooltip={description}><span className="intent-emoji" aria-hidden="true">{icon}</span><span className="intent-label">{label}</span></span>;
}

function ParticleBurst({ className, turn }: { className: string; turn: number }) {
  return <span className={`combat-particle-burst ${className}`} style={{ "--burst-turn": `${turn}deg` } as CSSProperties} aria-hidden="true">{Array.from({ length: 9 }, (_, index) => <i key={index} />)}</span>;
}

