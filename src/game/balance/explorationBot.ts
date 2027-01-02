// Cómo explora el bot: qué sala elige, qué hace en ella y cómo reparte las cartas. Conoce los eventos posibles de cada sección,
// como un jugador con experiencia, pero no el de una sala que no se haya revelado.
import { getCardDefinition } from "../content/cards";
import { getEnemyDefinition } from "../content/enemies";
import { getEventEffect } from "../content/events";
import { EQUIPMENT_COPY_LIMITS, MAX_ACCESSORIES, MAX_DECK_SIZE, MAX_PARTY_SIZE } from "../content/items";
import { ROOM_DEFINITIONS } from "../content/rooms";
import { TUNING } from "../content/tuning";
import { scaleEnemyHealth } from "../engine/combat";
import { getDeckCards } from "../engine/accessories";
import { getWeaponConflict } from "../engine/deck";
import { hasCurableEffect } from "../engine/statusEffects";
import type { CardInstance, CharacterDefinition, EventId, RoomNode, RunState } from "../model/types";
import { getCharacterDefinition } from "../content/characters";
import {
  dismissRoomInteraction, equipInventoryCard, getAvailableRoomIds, getBossRoundLimit, getEnemyHealthMultiplier, getInventoryEquipError, getRecruitError, getRecruitPayment, getRoom,
  getSacrificeDelay, getSacrificesLeft, moveCards, resolveRoomInteraction, useExplorationConsumable, type RoomInteractionAction,
} from "../run/run";
import { getEquipOrder, isRestoreWorthIt } from "./combatBot";
import { getAttackPower, getEnemyThreat, getKillPlan } from "./threat";

/** Comida que lleva cada integrante en el mazo para los combates largos; el resto se queda en el inventario. */
const FOOD_PER_DECK = 2;
/** Cordura que debe tener alguien para gastar un punto en los Susurros. */
const WHISPER_MIN_SANITY = 7;

const average = (values: readonly number[]) => values.length > 0 ? values.reduce((sum, value) => sum + value, 0) / values.length : 0;

/** El jefe se acerca más deprisa de lo que el grupo avanza por la mazmorra. */
function isBossClosingIn(run: RunState): boolean {
  const layers = run.dungeon.floors.reduce((sum, floor) => sum + floor.layers.length, 0) + run.dungeon.transitionRooms.length;
  return run.bossPursuitRounds / getBossRoundLimit(run.difficulty) > run.roomsEntered / layers;
}

/** Cuánto le interesa al grupo una carta, de 0 a 10. */
export function getCardValue(run: RunState, definitionId: string): number {
  const definition = getCardDefinition(definitionId);
  if (definition.kind !== "restore") {
    if (definition.kind === "accessory") return run.party.some((member) => !member.companion && (member.accessories?.length ?? 0) < MAX_ACCESSORIES && !member.accessories?.some((card) => card.definitionId === definitionId)) ? 8 : 1;
    const copyLimit = EQUIPMENT_COPY_LIMITS[definitionId];
    if (copyLimit === undefined) return 5;
    const fits = run.party.some((member) => member.deck.length < MAX_DECK_SIZE && getDeckCards(member).filter((card) => card.definitionId === definitionId).length < copyLimit && getWeaponConflict(getDeckCards(member), [definitionId]) === null);
    if (!fits) return 1;
    return definition.kind === "attack" ? 10 : 7;
  }
  const { cures, resource, amount = 0 } = definition;
  if (!resource) return cures && run.party.some((member) => hasCurableEffect(member, cures.effect)) ? 8 : 1;
  // La vida solo se recupera con Vendas.
  if (resource === "health") return 8;
  const fullness = average(run.party.map((member) => member[resource].current / member[resource].max));
  return Math.min(9, amount * (1.5 - fullness));
}

/** Coste de un combate: lo que pegan los enemigos hasta caer, respecto a la vida del grupo. */
function getCombatCost(run: RunState, event: EventId, floor: number): number {
  const effect = getEventEffect(event);
  if (effect.kind !== "combat") return 0;
  const power = getAttackPower(run.party.flatMap((member) => member.deck));
  const health = run.party.reduce((sum, member) => sum + member.health.current, 0);
  const count = (1 + Math.min(TUNING.dungeon.maxEnemies, floor + 1)) / 2;
  const weight = effect.encounters.reduce((sum, encounter) => sum + encounter.weight, 0);
  const multiplier = getEnemyHealthMultiplier(run.difficulty);
  const attacksPerRound = 1.5 * run.party.length;
  const damage = effect.encounters.reduce((sum, { enemy, weight: share }) => {
    const { head, torso, legs } = getEnemyDefinition(enemy).parts;
    const parts = { head: scaleEnemyHealth(head, multiplier), torso: scaleEnemyHealth(torso, multiplier), legs: scaleEnemyHealth(legs, multiplier) };
    const rounds = Math.ceil(getKillPlan(parts, power).attacks / attacksPerRound);
    return sum + (share / weight) * rounds * getEnemyThreat(enemy) * (count * (count + 1)) / 2;
  }, 0);
  return Math.min(20, 10 * damage / Math.max(1, health));
}

function getEventValue(run: RunState, event: EventId, floor: number): number {
  const effect = getEventEffect(event);
  switch (effect.kind) {
    case "combat": return 1 - getCombatCost(run, event, floor) + (effect.reward ? 0.5 * getEventValue(run, effect.reward, floor) : 0);
    case "food": return average(effect.pool.map((id) => getCardValue(run, id))) * (1.5 * Math.min(TUNING.dungeon.maxFoodFloorMultiplier, floor + 1) + effect.extra);
    case "item": return average(effect.pool.map((id) => getCardValue(run, id)));
    case "recruit": return run.party.length < MAX_PARTY_SIZE ? 12 : isBossClosingIn(run) ? 4 : 0;
    case "altar": return isBossClosingIn(run) ? 4 : 0;
    default: return 0;
  }
}

function getRoomValue(run: RunState, room: RoomNode): number {
  if (run.revealedRoomIds.includes(room.id)) return getEventValue(run, room.event, room.floor);
  const { events } = ROOM_DEFINITIONS[room.type];
  const total = events.reduce((sum, event) => sum + event.weight, 0);
  return events.reduce((sum, { event, weight }) => sum + weight * getEventValue(run, event, room.floor), 0) / total;
}

export function chooseRoom(run: RunState): string {
  const rooms = getAvailableRoomIds(run).map((id) => getRoom(run, id)!);
  const values = rooms.map((room) => getRoomValue(run, room));
  return rooms[values.indexOf(Math.max(...values))].id;
}

/** Usa las provisiones que no se desperdicien, trae las de los mazos a quien ande mal y reparte el equipo y la comida. */
export function manageCards(initial: RunState): RunState {
  let run = initial;
  for (let next: RunState | null = run; next; next = useProvision(run)) run = next;
  for (const card of run.inventory) {
    const definition = getCardDefinition(card.definitionId);
    const isFood = definition.kind === "restore" && definition.resource === "hunger";
    if (definition.kind === "restore" && !isFood) continue;
    const recipient = getEquipOrder(run.party, card.definitionId).find((member) => getInventoryEquipError(run, card.instanceId, member.id) === null
      && (!isFood || member.deck.filter((item) => isFoodCard(item)).length < FOOD_PER_DECK));
    if (recipient) run = equipInventoryCard(run, card.instanceId, recipient.id);
  }
  return run;
}

function isFoodCard(card: CardInstance): boolean {
  const definition = getCardDefinition(card.definitionId);
  return definition.kind === "restore" && definition.resource === "hunger";
}

function useProvision(run: RunState): RunState | null {
  const decks = run.party.flatMap((member) => member.deck);
  for (const card of [...run.inventory, ...decks]) {
    const definition = getCardDefinition(card.definitionId);
    if (definition.kind !== "restore" || !definition.consumable) continue;
    const { resource } = definition;
    const level = (id: string) => resource ? run.party.find((member) => member.id === id)![resource].current : 0;
    const target = run.party.filter((member) => isRestoreWorthIt(member, definition)).sort((a, b) => level(a.id) - level(b.id))[0];
    if (!target) continue;
    const stocked = card.ownerId === "inventory" ? run : moveCards(run, [card.instanceId], "inventory");
    const used = useExplorationConsumable(stocked, card.instanceId, target.id);
    if (used.succeeded) return used.run;
  }
  return null;
}

/** Resuelve lo que ofrece la sala. Devuelve también las acciones aplicadas, para contarlas. */
export function resolveInteraction(initial: RunState): { run: RunState; actions: RoomInteractionAction[] } {
  let run = initial;
  const actions: RoomInteractionAction[] = [];
  while (run.pendingRoomInteraction) {
    const action = chooseInteraction(run);
    const result = resolveRoomInteraction(run, action);
    if (!result.succeeded) return { run: dismissRoomInteraction(run), actions };
    actions.push(action);
    run = result.run;
  }
  return { run, actions };
}

function chooseInteraction(run: RunState): RoomInteractionAction {
  const pending = run.pendingRoomInteraction;
  switch (pending?.kind) {
    case "food": return { kind: "claim_food" };
    case "item": return { kind: "claim", itemId: pending.itemId };
    case "recruitment": return pending.nodeId ? chooseDialogue(run, pending.characterId, pending.nodeId) : { kind: "dismiss" };
    case "whispers": {
      const sanest = [...run.party].sort((a, b) => b.sanity.current - a.sanity.current)[0];
      return sanest.sanity.current >= WHISPER_MIN_SANITY ? { kind: "whisper", characterId: sanest.id } : { kind: "ignore" };
    }
    case "altar": {
      const card = getSacrificesLeft(run) > 0 && isBossClosingIn(run) ? chooseSacrifice(run) : null;
      return card ? { kind: "sacrifice", cardId: card.instanceId } : { kind: "dismiss" };
    }
    default: return { kind: "dismiss" };
  }
}

/** Recluta si puede. Si no, lo entrega al jefe cuando este se acerca demasiado y nadie perdería la cordura por ello. */
function chooseDialogue(run: RunState, characterId: string, nodeId: string): RoomInteractionAction {
  const character: CharacterDefinition = getCharacterDefinition(characterId);
  const floor = getRoom(run, run.currentRoomId)?.floor ?? 0;
  const optionIndex = character.dialogue[nodeId].options.findIndex((option) => option.recruit);
  if (optionIndex >= 0 && getRecruitError(run, characterId, getRecruitPayment(run, characterId, floor)) === null) return { kind: "dialogue", optionIndex };
  const canBetray = run.bossPursuitRounds >= TUNING.betrayal.delay && run.party.every((member) => member.sanity.current > TUNING.betrayal.sanityCost);
  return isBossClosingIn(run) && canBetray ? { kind: "betray" } : { kind: "dismiss" };
}

/** La carta del inventario que menos interesa, si es prescindible y no se pierde parte de su retraso. */
function chooseSacrifice(run: RunState): CardInstance | null {
  const [card] = run.inventory
    .filter((item) => getCardValue(run, item.definitionId) < 5 && getSacrificeDelay(item.definitionId) <= run.bossPursuitRounds)
    .sort((a, b) => getCardValue(run, a.definitionId) - getCardValue(run, b.definitionId));
  return card ?? null;
}
