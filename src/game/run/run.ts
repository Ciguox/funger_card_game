import { CONTAINMENT_PILLAR_ID, getEnemyDefinition, PURSUER_BOSS_ID } from "../content/enemies";
import { getEventEffect } from "../content/events";
import { isCombatEvent } from "../content/rooms";
import { getCardDefinition } from "../content/cards";
import { CHARACTER_DEFINITIONS, DEFAULT_RECRUIT_REQUIREMENTS, getCharacterDefinition } from "../content/characters";
import { EQUIPMENT_COPY_LIMITS, getFoundCopies, isEquipment, isPermanent, MAX_ACCESSORIES, MAX_DECK_SIZE, MAX_INVENTORY_SIZE, MAX_PARTY_SIZE } from "../content/items";
import { TUNING } from "../content/tuning";
import { getDeckCards, getMemberCards, hasAccessoryEffect, isAccessory, withAccessories } from "../engine/accessories";
import { getWeaponConflict } from "../engine/deck";
import { nextRandom, pickWeighted, shuffleWithSeed } from "../engine/random";
import { applyRestoreCard, canRestoreCharacter, getUselessRestoreMessage, NO_DEFENSE } from "../engine/combat";
import { COMPANIONS, hasLivingMember } from "../content/companions";
import { cureEffect, isOutOfSanity, tickStatusEffects } from "../engine/statusEffects";
import { generateDungeon, getRoomTypeName } from "../generation/map";
import { t } from "../../i18n";
import type { CardInstance, CharacterDefinition, CharacterState, CombatSetupEnemy, ConsumableId, DialogueEffect, Difficulty, EventId, PendingRoomInteraction, RecruitRequirement, ResourceKind, RoomNode, RoomType, RunState } from "../model/types";
import { createStarterCharacter } from "./starterCharacter";

export function createInitialRun(seed = Date.now() >>> 0): RunState {
  const mapResult = generateDungeon(seed || 1);
  const starter = createStarterCharacter("explorer", t.app.explorer);
  const party = [createCharacterState(starter.id, starter.name, starter.deck.map((card) => card.definitionId))];

  return {
    seed: mapResult.nextSeed,
    dungeon: mapResult.dungeon,
    party,
    inventory: [],
    currentRoomId: null,
    visitedRoomIds: [],
    completedRoomIds: [],
    revealedRoomIds: [],
    pendingRoomInteraction: null,
    roomsEntered: 0,
    bossPursuitRounds: 0,
    difficulty: "medium",
    fledCount: 0,
    deathCount: 0,
    characterEncounters: {},
    recruitedCharacterIds: [],
    betrayedCharacterIds: [],
    status: "exploring",
  };
}

/** Integrante con su mazo, sus accesorios y las barras al máximo, salvo que se indique otro valor actual. */
export function createCharacterState(id: string, name: string, definitionIds: readonly string[], current: Partial<Record<ResourceKind, number>> = {}): CharacterState {
  const copies: Record<string, number> = {};
  const cards = definitionIds.map((definitionId) => {
    copies[definitionId] = (copies[definitionId] ?? -1) + 1;
    return { instanceId: `${id}-${definitionId}-${copies[definitionId]}`, definitionId, ownerId: id };
  });
  const deck = cards.filter((card) => !isAccessory(card));
  const { health, hunger, sanity } = TUNING.party.bars;
  return withAccessories({
    id,
    name,
    alive: true,
    health: { current: current.health ?? health, max: health },
    hunger: { current: current.hunger ?? hunger, max: hunger },
    sanity: { current: current.sanity ?? sanity, max: sanity },
    deck,
    drawPile: [...deck],
    discardPile: [],
    defense: NO_DEFENSE,
    bleed: 0,
    conditions: [],
    gangreneLoss: 0,
    nextHandReduction: 0,
    sanityZeroRooms: 0,
    deathCause: null,
  }, cards.filter(isAccessory));
}

export function getAvailableRoomIds(run: RunState): string[] {
  if (run.status !== "exploring") return [];
  if (!run.currentRoomId) return run.dungeon.entranceTargets;
  return run.dungeon.connections
    .filter((connection) => connection.from === run.currentRoomId)
    .map((connection) => connection.to);
}

export function getRoom(run: RunState, roomId: string | null): RoomNode | null {
  if (!roomId) return null;
  return [...run.dungeon.floors.flatMap((floor) => floor.layers.flat()), ...run.dungeon.transitionRooms].find((room) => room.id === roomId) ?? null;
}

export function enterRoom(run: RunState, roomId: string): RunState {
  if (!getAvailableRoomIds(run).includes(roomId)) return run;
  const room = getRoom(run, roomId);
  if (!room) return run;

  const roomsEntered = run.roomsEntered + 1;
  const { decay } = TUNING.party;
  // Una sola tirada con la semilla de la partida decide qué barra baja en esta sala, la misma para todo el grupo.
  const decayRoll = roomsEntered % decay.everyRooms === 0 ? nextRandom(run.seed) : null;
  const hungerLoss = decayRoll && decayRoll.value < decay.hungerChance ? decay.amount : 0;
  const sanityLoss = decayRoll ? decay.amount - hungerLoss : 0;
  let fledCount = run.fledCount;
  let deathCount = run.deathCount;
  const party = run.party.flatMap((member) => {
    // El sangrado actúa al entrar en cada sala, igual que al comenzar una fase del jugador; el veneno no.
    const character = member.alive ? tickStatusEffects(member, false).character : member;
    // Un muerto sale del grupo con sus cartas.
    if (!character.alive) {
      deathCount += 1;
      return [];
    }
    const hunger = Math.max(0, character.hunger.current - hungerLoss);
    const sanity = Math.max(0, character.sanity.current - (hasAccessoryEffect(character, "resistsDecay") ? 0 : sanityLoss));
    const sanityZeroRooms = sanity > 0 || hasAccessoryEffect(character, "neverFlees") || character.sanity.max === 0 ? 0 : character.sanity.current > 0 ? 0 : character.sanityZeroRooms + 1;
    if (isOutOfSanity(character) && sanityZeroRooms >= 3) {
      fledCount += 1;
      return [];
    }
    return [{ ...character, hunger: { ...character.hunger, current: hunger }, sanity: { ...character.sanity, current: sanity }, sanityZeroRooms }];
  });
  const entering = { ...run, seed: decayRoll?.seed ?? run.seed, bossPursuitRounds: run.bossPursuitRounds + TUNING.boss.stepsPerRoom };
  // Si el jefe alcanza al grupo, lo que hubiera en la sala ya no llega a ocurrir.
  const opened = isBossUponParty(entering)
    ? confrontBoss({ ...entering, currentRoomId: room.id, visitedRoomIds: [...run.visitedRoomIds, room.id] })
    : openRoom(entering, room);
  return {
    ...opened,
    party,
    fledCount,
    deathCount,
    roomsEntered,
    ...(hasLivingMember(party) ? {} : {
      status: "defeat",
      defeat: { cause: fledCount > run.fledCount ? "fled" : "combat", enemyIds: [] },
    }),
  };
}

function isBossUponParty(run: RunState): boolean {
  return run.bossPursuitRounds >= getBossRoundLimit(run.difficulty);
}

/** El jefe ataca en la sala actual si ya ha alcanzado al grupo y este no está en mitad de un evento. */
function confrontBoss(run: RunState): RunState {
  return run.status === "exploring" && run.currentRoomId && !run.pendingRoomInteraction && isBossUponParty(run) ? { ...run, status: "boss_ambush" } : run;
}

/** Sitúa al grupo en la sala y prepara su evento, sin el desgaste ni el sangrado de entrar en ella. */
export function openRoom(run: RunState, room: RoomNode): RunState {
  const isCombat = isCombatEvent(room.event);
  const pending = isCombat ? { interaction: null, seed: run.seed } : getEventInteraction(run, room, room.event);

  return {
    ...run,
    characterEncounters: countEncounter(run, pending.interaction),
    seed: pending.seed,
    pendingRoomInteraction: pending.interaction,
    currentRoomId: room.id,
    visitedRoomIds: [...run.visitedRoomIds, room.id],
    completedRoomIds: isCombat ? run.completedRoomIds : [...run.completedRoomIds, room.id],
    status: isCombat ? "combat" : "exploring",
  };
}

/** Suma un encuentro al personaje que presenta la interacción, si es un reclutamiento. */
function countEncounter(run: RunState, interaction: PendingRoomInteraction | null): Record<string, number> {
  if (interaction?.kind !== "recruitment") return run.characterEncounters;
  const id = interaction.characterId;
  return { ...run.characterEncounters, [id]: (run.characterEncounters[id] ?? 0) + 1 };
}

/** Prepara lo que ofrece un evento sin combate; también se usa para la recompensa tras vencer un combate. */
function getEventInteraction(run: RunState, room: RoomNode, event: EventId): { interaction: PendingRoomInteraction; seed: number } {
  const effect = getEventEffect(event);
  const roomId = room.id;
  if (effect.kind === "food") {
    let seed = run.seed;
    const quantityRoll = nextRandom(seed);
    seed = quantityRoll.seed;
    // Como los enemigos y el reclutamiento, la comida deja de crecer a partir del tercer piso.
    const quantity = (1 + Math.floor(quantityRoll.value * 2)) * Math.min(TUNING.dungeon.maxFoodFloorMultiplier, room.floor + 1) + effect.extra;
    const choices: ConsumableId[] = [];
    for (let index = 0; index < quantity; index += 1) {
      const itemRoll = nextRandom(seed);
      seed = itemRoll.seed;
      choices.push(effect.pool[Math.floor(itemRoll.value * effect.pool.length)]);
    }
    return { interaction: { roomId, kind: "food", event, choices }, seed };
  }
  if (effect.kind === "item" || effect.kind === "tome") {
    const roll = nextRandom(run.seed);
    return { interaction: { roomId, kind: effect.kind, event, itemId: effect.pool[Math.floor(roll.value * effect.pool.length)] }, seed: roll.seed };
  }
  if (effect.kind === "ritual") {
    const shuffled = shuffleWithSeed(effect.pool, run.seed);
    return { interaction: { roomId, kind: "ritual", event, choices: shuffled.items.slice(0, effect.offered) }, seed: shuffled.seed };
  }
  if (effect.kind === "recruit") {
    const picked = pickRecruitableCharacter(run, run.seed, effect.characters);
    if (!picked.characterId) return { interaction: { roomId, kind: "empty" }, seed: picked.seed };
    return { interaction: { roomId, kind: "recruitment", characterId: picked.characterId, nodeId: "start" }, seed: picked.seed };
  }
  if (effect.kind === "altar") return { interaction: { roomId, kind: "altar", sacrificed: 0 }, seed: run.seed };
  if (effect.kind === "whispers") {
    const nextLayer = run.dungeon.floors[room.floor]?.layers[room.layer + 1];
    const revealedRoomIds = nextLayer
      ? nextLayer.map((nextRoom) => nextRoom.id)
      : run.dungeon.transitionRooms.filter((nextRoom) => nextRoom.floor === room.floor && nextRoom.layer === room.layer + 1).map((nextRoom) => nextRoom.id);
    return { interaction: { roomId, kind: "whispers", revealedRoomIds }, seed: run.seed };
  }
  return { interaction: { roomId, kind: room.type === "stairs" ? "stairs" : "empty" }, seed: run.seed };
}

export type RoomInteractionAction =
  | { kind: "claim"; itemId: string }
  | { kind: "claim_food" }
  /** `paymentCardIds`: una carta por cada requisito de entrega, en el orden de la ficha. */
  | { kind: "dialogue"; optionIndex: number; paymentCardIds?: string[] }
  | { kind: "whisper"; characterId: string }
  /** `characterId` es quien paga la cordura. */
  | { kind: "ritual"; itemId: string; characterId: string }
  /** `characterId` aprende la habilidad y pierde la cordura. */
  | { kind: "read_tome"; characterId: string }
  | { kind: "sacrifice"; cardId: string }
  | { kind: "betray" }
  | { kind: "ignore" }
  | { kind: "dismiss" };

export interface RoomInteractionResult {
  run: RunState;
  message: string;
  succeeded: boolean;
}

/** Elige el personaje de un evento de reclutamiento entre los suyos; solo gasta tirada si hay más de un candidato. */
function pickRecruitableCharacter(run: RunState, seed: number, allowed: readonly string[]): { characterId: string | null; seed: number } {
  const pool = Object.values(CHARACTER_DEFINITIONS)
    .filter((character) => allowed.includes(character.id) && !run.betrayedCharacterIds.includes(character.id) && (character.repeatable || !run.recruitedCharacterIds.includes(character.id)))
    .map((character) => ({ id: character.id, weight: character.weight + (run.characterEncounters[character.id] ?? 0) * TUNING.recruitment.encounterWeightBonus }));
  if (pool.length <= 1) return { characterId: pool[0]?.id ?? null, seed };
  const roll = nextRandom(seed);
  return { characterId: pickWeighted(pool, roll.value).id, seed: roll.seed };
}

export function getRecruitRequirements(character: CharacterDefinition): readonly RecruitRequirement[] {
  return character.requirements ?? DEFAULT_RECRUIT_REQUIREMENTS;
}

export function isPaymentRequirement(requirement: RecruitRequirement): requirement is Extract<RecruitRequirement, { kind: "giveRestore" | "giveCard" }> {
  return requirement.kind === "giveRestore" || requirement.kind === "giveCard";
}

/** Cartas del inventario o de los mazos que sirven para pagar un requisito de entrega. */
export function getRequirementCandidates(run: RunState, requirement: RecruitRequirement, floor: number): CardInstance[] {
  if (!isPaymentRequirement(requirement)) return [];
  return [...run.inventory, ...run.party.flatMap((member) => member.deck)].filter((card) => {
    if (requirement.kind === "giveCard") return card.definitionId === requirement.definitionId;
    const definition = getCardDefinition(card.definitionId);
    const amount = requirement.amount ?? getRecruitmentCost(floor);
    return definition.kind === "restore" && definition.consumable && (definition.resource === "hunger" || definition.resource === "sanity") && (definition.amount ?? 0) >= amount;
  });
}

/** Motivo por el que no se puede reclutar con esas cartas, o null si se puede. */
export function getRecruitError(run: RunState, characterId: string, paymentCardIds: readonly string[]): string | null {
  const pending = run.pendingRoomInteraction;
  const room = getRoom(run, pending?.roomId ?? null);
  if (pending?.kind !== "recruitment" || pending.characterId !== characterId || !room) return t.runMessages.noDialogue;
  if (run.party.length >= MAX_PARTY_SIZE) return t.exploration.roomContents.noPartySpace;
  const requirements = getRecruitRequirements(getCharacterDefinition(characterId));
  const encounters = run.characterEncounters[characterId] ?? 0;
  if (requirements.some((requirement) => requirement.kind === "floor" ? requirement.floor !== room.floor : requirement.kind === "encounters" && encounters < requirement.count)) {
    return t.runMessages.recruitRequirementsUnmet;
  }
  const payments = requirements.filter(isPaymentRequirement);
  const valid = payments.length === paymentCardIds.length
    && new Set(paymentCardIds).size === paymentCardIds.length
    && payments.every((requirement, index) => getRequirementCandidates(run, requirement, room.floor).some((card) => card.instanceId === paymentCardIds[index]));
  return valid ? null : t.runMessages.cannotRecruitWithItem;
}

/** Cartas que se entregan al reclutar: por cada requisito de entrega, la candidata de menor valor (primero el inventario) aún no elegida. */
export function getRecruitPayment(run: RunState, characterId: string, floor: number): string[] {
  const value = (card: CardInstance) => {
    const definition = getCardDefinition(card.definitionId);
    return definition.kind === "restore" ? definition.amount ?? 0 : 0;
  };
  const chosen: string[] = [];
  for (const requirement of getRecruitRequirements(getCharacterDefinition(characterId)).filter(isPaymentRequirement)) {
    const [cheapest] = getRequirementCandidates(run, requirement, floor)
      .filter((card) => !chosen.includes(card.instanceId))
      .sort((a, b) => value(a) - value(b));
    if (cheapest) chosen.push(cheapest.instanceId);
  }
  return chosen;
}

/** Activa las copias desactivadas que quepan en el mazo. Si se pueden activar a mano, lo decide el jugador. */
function fillDeck(member: CharacterState): CharacterState {
  const space = MAX_DECK_SIZE - member.deck.length;
  if (TUNING.deck.toggleCopies || !member.inactive?.length || space <= 0) return member;
  const active = member.inactive.slice(0, space);
  return { ...member, deck: [...member.deck, ...active], drawPile: [...member.drawPile, ...active], inactive: member.inactive.slice(space) };
}

function removeCards(run: RunState, cardIds: readonly string[]): RunState {
  const keep = (card: CardInstance) => !cardIds.includes(card.instanceId);
  return {
    ...run,
    inventory: run.inventory.filter(keep),
    party: run.party.map((member) => fillDeck(withAccessories({ ...member, ...(member.inactive ? { inactive: member.inactive.filter(keep) } : {}), deck: member.deck.filter(keep), drawPile: member.drawPile.filter(keep), discardPile: member.discardPile.filter(keep) }, (member.accessories ?? []).filter(keep)))),
  };
}

function createRecruitedCharacter(character: CharacterDefinition, id: string): CharacterState {
  return createCharacterState(id, character.name, character.startingDeck);
}

/** Aplica los intercambios de una respuesta: el personaje da cartas al inventario o roba cartas al azar del grupo. */
export function applyDialogueEffects(run: RunState, character: CharacterDefinition, effects: readonly DialogueEffect[], cardKey: string): { run: RunState; messages: string[] } {
  let next = run;
  const messages: string[] = [];
  effects.forEach((effect, effectIndex) => {
    if (effect.kind === "give") {
      const card = getCardDefinition(effect.definitionId);
      const cards = makeFoundCards(cardKey, effect.definitionId, effectIndex);
      if (next.inventory.length + cards.length > MAX_INVENTORY_SIZE) {
        messages.push(t.runMessages.characterGivesNoSpace(character.name, card.name));
        return;
      }
      next = { ...next, inventory: [...next.inventory, ...cards] };
      messages.push(t.runMessages.characterGives(character.name, card.name));
      return;
    }
    for (let stolen = 0; stolen < effect.count; stolen += 1) {
      const pool = [...next.inventory, ...next.party.flatMap((member) => member.deck)];
      if (pool.length === 0) return;
      const roll = nextRandom(next.seed);
      const card = pool[Math.floor(roll.value * pool.length)];
      next = { ...removeCards(next, [card.instanceId]), seed: roll.seed };
      messages.push(t.runMessages.characterSteals(character.name, getCardDefinition(card.definitionId).name));
    }
  });
  return { run: next, messages };
}

function chooseDialogueOption(run: RunState, optionIndex: number, paymentCardIds: readonly string[]): RoomInteractionResult {
  const pending = run.pendingRoomInteraction;
  if (pending?.kind !== "recruitment" || !pending.nodeId) return { run, message: t.runMessages.noDialogue, succeeded: false };
  const character = getCharacterDefinition(pending.characterId);
  const option = character.dialogue[pending.nodeId]?.options[optionIndex];
  if (!option) return { run, message: t.runMessages.interactionFailed, succeeded: false };

  let next = run;
  const messages: string[] = [];
  if (option.recruit) {
    const payment = paymentCardIds.length > 0 ? paymentCardIds : getRecruitPayment(run, character.id, getRoom(run, pending.roomId)?.floor ?? 0);
    const error = getRecruitError(run, character.id, payment);
    if (error) return { run, message: error, succeeded: false };
    const recruited = createRecruitedCharacter(character, `${character.id}-${pending.roomId}`);
    next = removeCards(next, payment);
    const { [character.id]: _met, ...characterEncounters } = next.characterEncounters;
    next = { ...next, party: [...next.party, recruited], characterEncounters, recruitedCharacterIds: [...next.recruitedCharacterIds, character.id] };
    messages.push(character.recruitedText, t.runMessages.allyJoined(recruited.name));
  }
  const exchange = applyDialogueEffects(next, character, option.effects ?? [], `${pending.roomId}-${pending.nodeId}-${optionIndex}`);
  next = exchange.run;
  messages.push(...exchange.messages);
  if (!option.recruit && !option.next) messages.push(character.rejectedText);
  return {
    run: { ...next, pendingRoomInteraction: { ...pending, nodeId: option.recruit ? null : option.next ?? null } },
    message: messages.join(" "),
    succeeded: true,
  };
}

export function getExplorationConsumables(run: RunState): CardInstance[] {
  return run.inventory.filter((card) => {
    const definition = getCardDefinition(card.definitionId);
    return definition.kind === "restore" && definition.consumable;
  });
}

export function useExplorationConsumable(run: RunState, cardInstanceId: string, characterId: string): RoomInteractionResult {
  if (run.status !== "exploring" || run.pendingRoomInteraction) {
    return { run, message: t.runMessages.provisionsOnlyWhenFree, succeeded: false };
  }
  const card = getExplorationConsumables(run).find((item) => item.instanceId === cardInstanceId);
  const target = run.party.find((member) => member.id === characterId && member.alive);
  if (!card || !target) return { run, message: t.runMessages.cannotUseProvision, succeeded: false };
  const definition = getCardDefinition(card.definitionId);
  if (definition.kind !== "restore") return { run, message: t.runMessages.itemCannotRestore, succeeded: false };
  if (!canRestoreCharacter(target, definition)) {
    return { run, message: getUselessRestoreMessage(target, definition), succeeded: false };
  }
  const party = run.party.map((member) => member.id === target.id ? applyRestoreCard(member, definition) : member);
  return {
    run: { ...run, party, inventory: run.inventory.filter((item) => item.instanceId !== card.instanceId) },
    message: t.runMessages.provisionUsed(target.name, definition.name),
    succeeded: true,
  };
}

/** Elegir una opción de un evento acerca al jefe; marcharse, no. */
export function resolveRoomInteraction(run: RunState, action: RoomInteractionAction): RoomInteractionResult {
  const steps = getChoiceSteps(run, action);
  // El jefe avanza antes de aplicar la opción, para que un retraso cuente entero al principio de la partida.
  const result = applyRoomInteraction(steps > 0 ? { ...run, bossPursuitRounds: run.bossPursuitRounds + steps } : run, action);
  return result.succeeded ? { ...result, run: confrontBoss(result.run) } : { ...result, run };
}

/** Pasos que avanza el jefe al elegir esa opción. Las cartas de un mismo altar cuentan como una sola. */
export function getChoiceSteps(run: RunState, action: RoomInteractionAction): number {
  const pending = run.pendingRoomInteraction;
  if (action.kind === "dismiss" || action.kind === "ignore") return 0;
  if (action.kind === "sacrifice" && pending?.kind === "altar" && pending.sacrificed > 0) return 0;
  if (action.kind === "dialogue" && pending?.kind === "recruitment" && pending.nodeId) {
    const option = getCharacterDefinition(pending.characterId).dialogue[pending.nodeId]?.options[action.optionIndex];
    // Una respuesta sin consecuencias solo termina la conversación.
    if (option && !option.recruit && !option.next && !option.effects) return 0;
  }
  return TUNING.boss.stepsPerChoice;
}

function applyRoomInteraction(run: RunState, action: RoomInteractionAction): RoomInteractionResult {
  const pending = run.pendingRoomInteraction;
  if (!pending) return { run, message: t.runMessages.noPendingInteraction, succeeded: false };
  if (action.kind === "dismiss" || action.kind === "ignore") {
    return { run: { ...run, pendingRoomInteraction: null }, message: t.runMessages.continueExploration, succeeded: true };
  }

  if (action.kind === "claim") {
    if (pending.kind !== "item" || pending.itemId !== action.itemId) return { run, message: t.runMessages.itemUnavailable, succeeded: false };
    const cards = makeFoundCards(pending.roomId, action.itemId);
    if (run.inventory.length + cards.length > MAX_INVENTORY_SIZE) return { run, message: t.runMessages.insufficientInventorySpace, succeeded: false };
    return {
      run: { ...run, inventory: [...run.inventory, ...cards], pendingRoomInteraction: null },
      message: t.runMessages.storedItem(getCardDefinition(action.itemId).name, cards.length),
      succeeded: true,
    };
  }

  if (action.kind === "claim_food") {
    if (pending.kind !== "food") return { run, message: t.runMessages.noPendingFood, succeeded: false };
    if (run.inventory.length + pending.choices.length > MAX_INVENTORY_SIZE) return { run, message: t.runMessages.insufficientInventorySpace, succeeded: false };
    const cards = pending.choices.map((itemId, index) => makeInventoryCard(pending.roomId, itemId, index));
    return { run: { ...run, inventory: [...run.inventory, ...cards], pendingRoomInteraction: null }, message: t.runMessages.storedProvisions(cards.length), succeeded: true };
  }

  if (action.kind === "dialogue") return chooseDialogueOption(run, action.optionIndex, action.paymentCardIds ?? []);
  if (action.kind === "sacrifice") return sacrificeCard(run, action.cardId);
  if (action.kind === "betray") return betrayCharacter(run);

  if (action.kind === "ritual") {
    if (pending.kind !== "ritual" || !pending.choices.includes(action.itemId)) return { run, message: t.runMessages.itemUnavailable, succeeded: false };
    const payer = getRitualPayers(run).find((member) => member.id === action.characterId);
    if (!payer) return { run, message: t.runMessages.ritualNeedsSanity(TUNING.ritual.sanityCost), succeeded: false };
    const cards = makeFoundCards(pending.roomId, action.itemId);
    if (run.inventory.length + cards.length > MAX_INVENTORY_SIZE) return { run, message: t.runMessages.insufficientInventorySpace, succeeded: false };
    const party = run.party.map((member) => member.id === payer.id
      ? { ...member, sanity: { ...member.sanity, current: member.sanity.current - TUNING.ritual.sanityCost } }
      : member);
    return {
      run: { ...run, party, inventory: [...run.inventory, ...cards], pendingRoomInteraction: null },
      message: t.runMessages.storedItem(getCardDefinition(action.itemId).name, cards.length),
      succeeded: true,
    };
  }

  if (action.kind === "read_tome") {
    if (pending.kind !== "tome") return { run, message: t.runMessages.itemUnavailable, succeeded: false };
    const reader = getTomeReaders(run).find((member) => member.id === action.characterId);
    if (!reader) return { run, message: t.runMessages.tomeNeedsSanity, succeeded: false };
    const cards = makeFoundCards(pending.roomId, pending.itemId);
    if (run.inventory.length + cards.length > MAX_INVENTORY_SIZE) return { run, message: t.runMessages.insufficientInventorySpace, succeeded: false };
    const party = run.party.map((member) => member.id === reader.id
      ? { ...member, sanity: { ...member.sanity, current: Math.max(0, member.sanity.current - TUNING.tome.sanityCost) } }
      : member);
    const learned: RunState = { ...run, party, inventory: [...run.inventory, ...cards], pendingRoomInteraction: null };
    return {
      // Van a su mazo con las que no quepan desactivadas. Si ya la sabía, se quedan en el inventario para otro.
      run: cards.reduce((current, card) => equipInventoryCard(current, card.instanceId, reader.id), learned),
      message: t.runMessages.skillLearned(reader.name, getCardDefinition(pending.itemId).name),
      succeeded: true,
    };
  }

  if (action.kind === "whisper") {
    if (pending.kind !== "whispers") return { run, message: t.runMessages.noWhispers, succeeded: false };
    const character = run.party.find((member) => member.id === action.characterId && member.alive && member.sanity.current > 0);
    if (!character) return { run, message: t.runMessages.chooseSaneMember, succeeded: false };
    const party = run.party.map((member) => member.id === character.id
      ? { ...member, sanity: { ...member.sanity, current: member.sanity.current - 1 } }
      : member);
    return {
      run: { ...run, party, revealedRoomIds: [...new Set([...run.revealedRoomIds, ...pending.revealedRoomIds])], pendingRoomInteraction: null },
      message: t.runMessages.whispersReveal,
      succeeded: true,
    };
  }

  return { run, message: t.runMessages.interactionFailed, succeeded: false };
}

/** Integrantes con cordura suficiente para pagar un círculo ritual. */
export function getRitualPayers(run: RunState): CharacterState[] {
  return run.party.filter((member) => member.alive && member.sanity.current >= TUNING.ritual.sanityCost && !hasAccessoryEffect(member, "refusesRituals"));
}

/** Integrantes con cordura que perder leyendo un Tomo olvidado. */
export function getTomeReaders(run: RunState): CharacterState[] {
  return run.party.filter((member) => member.alive && member.sanity.current > 0);
}

/** Cartas que se pueden sacrificar en un altar: las del inventario y las que llevan los integrantes vivos, accesorios incluidos, salvo las que no se pueden quitar. */
export function getSacrificeCandidates(run: RunState): CardInstance[] {
  return [...run.inventory, ...run.party.filter((member) => member.alive).flatMap(getMemberCards).filter((card) => !isPermanent(card.definitionId))];
}

/** Lo que arde al ofrecer esa carta: ella sola o, si es equipo, todas las copias de su misma pila (el inventario o un mazo). */
export function getOffering(run: RunState, cardId: string): CardInstance[] {
  const candidates = getSacrificeCandidates(run);
  const card = candidates.find((candidate) => candidate.instanceId === cardId);
  if (!card) return [];
  if (!(card.definitionId in EQUIPMENT_COPY_LIMITS)) return [card];
  return candidates.filter((candidate) => candidate.ownerId === card.ownerId && candidate.definitionId === card.definitionId);
}

/** Ofrendas que forman esas cartas, sin repetir: las copias de un mismo equipo son una sola. */
export function getOfferings(run: RunState, cardIds: readonly string[]): CardInstance[][] {
  const offerings = new Map(cardIds.map((id) => getOffering(run, id)).filter((cards) => cards.length > 0).map((cards) => [cards[0].instanceId, cards]));
  return [...offerings.values()];
}

/** Ofrendas que aún admite el altar abierto. */
export function getSacrificesLeft(run: RunState): number {
  return run.pendingRoomInteraction?.kind === "altar" ? TUNING.altar.maxOfferings - run.pendingRoomInteraction.sacrificed : 0;
}

/** Pasos que retrasa al jefe una ofrenda de esa carta; las copias de un equipo no suman. */
export function getSacrificeDelay(definitionId: string): number {
  return definitionId in EQUIPMENT_COPY_LIMITS ? TUNING.altar.equipmentDelay : TUNING.altar.cardDelay;
}

/** Pasos que retrocederá de verdad el jefe al ofrecer esas cartas juntas: descuenta el de usar el altar y no baja de 0. */
export function getSacrificeTotal(run: RunState, cardIds: readonly string[]): number {
  const offerings = getOfferings(run, cardIds);
  if (offerings.length === 0) return 0;
  const steps = getChoiceSteps(run, { kind: "sacrifice", cardId: offerings[0][0].instanceId });
  const delay = offerings.reduce((sum, [card]) => sum + getSacrificeDelay(card.definitionId), 0);
  return run.bossPursuitRounds - Math.max(0, run.bossPursuitRounds + steps - delay);
}

/** Pasos que retrocede el jefe con una traición, descontado el de elegirla. */
export function getBetrayalDelay(): number {
  return TUNING.betrayal.delay - TUNING.boss.stepsPerChoice;
}

/** El jefe retrocede esos pasos; el contador no baja de 0. */
function delayBoss(run: RunState, rounds: number): RunState {
  return { ...run, bossPursuitRounds: Math.max(0, run.bossPursuitRounds - rounds) };
}

function sacrificeCard(run: RunState, cardId: string): RoomInteractionResult {
  const pending = run.pendingRoomInteraction;
  if (pending?.kind !== "altar") return { run, message: t.runMessages.interactionFailed, succeeded: false };
  const offering = getOffering(run, cardId);
  const card = offering[0];
  if (!card) return { run, message: t.runMessages.itemUnavailable, succeeded: false };
  const delay = getSacrificeDelay(card.definitionId);
  const sacrificed = pending.sacrificed + 1;
  const next = delayBoss(removeCards(run, offering.map((item) => item.instanceId)), delay);
  return {
    run: { ...next, pendingRoomInteraction: sacrificed >= TUNING.altar.maxOfferings ? null : { ...pending, sacrificed } },
    message: t.runMessages.sacrificed(getCardDefinition(card.definitionId).name, offering.length, toMeters(delay)),
    succeeded: true,
  };
}

/** Deja al personaje del diálogo abierto para el jefe: lo retrasa a cambio de cordura, y el personaje no vuelve a aparecer. */
function betrayCharacter(run: RunState): RoomInteractionResult {
  const pending = run.pendingRoomInteraction;
  if (pending?.kind !== "recruitment" || !pending.nodeId) return { run, message: t.runMessages.noDialogue, succeeded: false };
  const character = getCharacterDefinition(pending.characterId);
  const { [character.id]: _met, ...characterEncounters } = run.characterEncounters;
  const party = run.party.map((member) => member.alive
    ? { ...member, sanity: { ...member.sanity, current: Math.max(0, member.sanity.current - TUNING.betrayal.sanityCost) } }
    : member);
  const reward = character.betrayalReward ? makeFoundCards(pending.roomId, character.betrayalReward) : [];
  const fits = run.inventory.length + reward.length <= MAX_INVENTORY_SIZE;
  const messages = [t.runMessages.betrayed(character.name, toMeters(getBetrayalDelay()))];
  if (reward.length > 0) {
    const { name } = getCardDefinition(reward[0].definitionId);
    messages.push(fits ? t.runMessages.betrayalReward(name, reward.length) : t.runMessages.betrayalRewardNoSpace(name));
  }
  return {
    run: { ...delayBoss(run, TUNING.betrayal.delay), party, inventory: fits ? [...run.inventory, ...reward] : run.inventory, characterEncounters, betrayedCharacterIds: [...run.betrayedCharacterIds, character.id], pendingRoomInteraction: { ...pending, nodeId: null } },
    message: messages.join(" "),
    succeeded: true,
  };
}

function makeInventoryCard(roomId: string, definitionId: string, index = 0): CardInstance {
  return { instanceId: `room-${roomId}-${definitionId}-${index}`, definitionId, ownerId: "inventory" };
}

/** Una carta encontrada, con todas las copias que admite un mazo si es equipo. `slot` distingue hallazgos con la misma clave. */
function makeFoundCards(roomId: string, definitionId: string, slot = 0): CardInstance[] {
  const copies = getFoundCopies(definitionId);
  return Array.from({ length: copies }, (_, copy) => makeInventoryCard(roomId, definitionId, slot * copies + copy));
}

export function dismissRoomInteraction(run: RunState): RunState {
  return run.pendingRoomInteraction ? confrontBoss({ ...run, pendingRoomInteraction: null }) : run;
}

/** Da a un integrante una carta del inventario; si es equipo, con todas sus copias. */
export function equipInventoryCard(run: RunState, inventoryCardId: string, characterId: string): RunState {
  return getInventoryEquipError(run, inventoryCardId, characterId) ? run : moveCards(run, [inventoryCardId], characterId);
}

export function getInventoryEquipError(run: RunState, inventoryCardId: string, characterId: string): string | null {
  if (run.status !== "exploring") return t.runMessages.outsideCombatOnly;
  if (characterId === "inventory" || !run.inventory.some((item) => item.instanceId === inventoryCardId)) return t.runMessages.cardOrCharacterUnavailable;
  return getCardMoveError(run, [inventoryCardId], characterId);
}

/**
 * Cartas que se mueven al pedir mover esas. Una pieza de equipo va siempre con todas sus copias de la misma pila, sin
 * pasar de las que admite el destino: en el inventario puede haber varios juegos iguales.
 */
function getMovingCards(run: RunState, cardIds: readonly string[], destinationId: string): CardInstance[] {
  const held = [...run.inventory, ...run.party.flatMap(getMemberCards)];
  const destination = run.party.find((member) => member.id === destinationId);
  const moving = new Map<string, CardInstance>();
  for (const card of held.filter((item) => cardIds.includes(item.instanceId) && item.ownerId !== destinationId)) {
    if (!isEquipment(card.definitionId)) {
      moving.set(card.instanceId, card);
      continue;
    }
    const isSame = (item: CardInstance) => item.definitionId === card.definitionId;
    const space = destination ? EQUIPMENT_COPY_LIMITS[card.definitionId] - getMemberCards(destination).filter(isSame).length : Infinity;
    const copies = held.filter((item) => isSame(item) && item.ownerId === card.ownerId);
    for (const copy of copies) {
      if ([...moving.values()].filter(isSame).length < space) moving.set(copy.instanceId, copy);
    }
  }
  return [...moving.values()];
}

export function getCardMoveError(run: RunState, cardInstanceIds: string[], destinationId: string): string | null {
  if (run.status !== "exploring") return t.runMessages.outsideCombatOnly;
  const ids = [...new Set(cardInstanceIds)];
  if (ids.length === 0) return t.runMessages.selectAtLeastOne;
  const held = [...run.inventory, ...run.party.flatMap(getMemberCards)];
  const requested = held.filter((card) => ids.includes(card.instanceId));
  if (requested.length < ids.length) return t.runMessages.cardsUnavailable;
  const leaving = requested.filter((card) => card.ownerId !== destinationId);
  const permanent = leaving.find((card) => card.ownerId !== "inventory" && isPermanent(card.definitionId));
  if (permanent) return t.runMessages.cardPermanent(getCardDefinition(permanent.definitionId).name);
  const moving = getMovingCards(run, ids, destinationId);
  if (destinationId === "inventory") return run.inventory.length + moving.length > MAX_INVENTORY_SIZE ? t.runMessages.inventoryLimit : null;
  const destination = run.party.find((member) => member.id === destinationId && member.alive);
  if (!destination) return t.runMessages.destinationUnavailable;
  if (destination.companion) return t.runMessages.companionNoDeck(destination.name);
  // Un equipo sin sitio en su límite de copias no mueve ninguna.
  const repeated = leaving.find((card) => !moving.some((item) => item.definitionId === card.definitionId));
  if (repeated) return t.runMessages.equipmentCopyLimit(getCardDefinition(repeated.definitionId).name, EQUIPMENT_COPY_LIMITS[repeated.definitionId]);
  const accessories = moving.filter(isAccessory).length;
  if (accessories > 0 && (destination.accessories?.length ?? 0) + accessories > MAX_ACCESSORIES) return t.runMessages.accessoryLimit;
  // El equipo que no quepa llega desactivado; los consumibles necesitan sitio.
  const consumables = moving.filter((card) => !isEquipment(card.definitionId)).length;
  if (consumables > 0 && destination.deck.length + consumables > MAX_DECK_SIZE) return t.runMessages.deckLimit;
  const exclusive = getWeaponConflict(getDeckCards(destination), moving.map((card) => card.definitionId));
  return exclusive ? t.runMessages.exclusiveWeapon(exclusive) : null;
}

/** Mueve cartas entre el inventario y los integrantes. Las copias de equipo que no quepan en el mazo llegan desactivadas. */
export function moveCards(run: RunState, cardInstanceIds: string[], destinationId: string): RunState {
  if (getCardMoveError(run, cardInstanceIds, destinationId)) return run;
  const moved = getMovingCards(run, cardInstanceIds, destinationId);
  if (moved.length === 0) return run;
  const cleared = removeCards(run, moved.map((card) => card.instanceId));
  const received = moved.map((card) => ({ ...card, ownerId: destinationId }));
  if (destinationId === "inventory") return { ...cleared, inventory: [...cleared.inventory, ...received] };
  return {
    ...cleared,
    party: cleared.party.map((member) => {
      if (member.id !== destinationId) return member;
      // Los consumibles entran primero: no se pueden desactivar.
      const cards = received.filter((card) => !isAccessory(card)).sort((a, b) => Number(isEquipment(a.definitionId)) - Number(isEquipment(b.definitionId)));
      const active = cards.slice(0, Math.max(0, MAX_DECK_SIZE - member.deck.length));
      const inactive = [...(member.inactive ?? []), ...cards.slice(active.length)];
      const next = { ...member, deck: [...member.deck, ...active], drawPile: [...member.drawPile, ...active], ...(inactive.length > 0 ? { inactive } : {}) };
      const worn = received.filter(isAccessory);
      const cures = worn.flatMap((card) => {
        const definition = getCardDefinition(card.definitionId);
        return definition.kind === "accessory" ? definition.effects.cures ?? [] : [];
      });
      return cures.reduce((cured, effect) => cureEffect(cured, effect), withAccessories(next, [...(member.accessories ?? []), ...worn]));
    }),
  };
}

/** Por qué no se puede activar o desactivar esa copia, o null si se puede. */
export function getCardToggleError(run: RunState, characterId: string, cardInstanceId: string): string | null {
  if (!TUNING.deck.toggleCopies) return t.runMessages.toggleDisabled;
  if (run.status !== "exploring") return t.runMessages.outsideCombatOnly;
  const member = run.party.find((item) => item.id === characterId && item.alive);
  const card = member && getDeckCards(member).find((item) => item.instanceId === cardInstanceId);
  if (!card || !isEquipment(card.definitionId)) return t.runMessages.cardsUnavailable;
  return !member.deck.includes(card) && member.deck.length >= MAX_DECK_SIZE ? t.runMessages.deckLimit : null;
}

/** Activa o desactiva una copia de equipo. Desactivada, no se roba ni ocupa sitio en el mazo. */
export function toggleCard(run: RunState, characterId: string, cardInstanceId: string): RunState {
  if (getCardToggleError(run, characterId, cardInstanceId)) return run;
  return {
    ...run,
    party: run.party.map((member) => {
      if (member.id !== characterId) return member;
      const others = (cards: CardInstance[]) => cards.filter((card) => card.instanceId !== cardInstanceId);
      const card = member.deck.find((item) => item.instanceId === cardInstanceId);
      if (card) return { ...member, deck: others(member.deck), drawPile: others(member.drawPile), discardPile: others(member.discardPile), inactive: [...(member.inactive ?? []), card] };
      const stored = member.inactive!.find((item) => item.instanceId === cardInstanceId)!;
      return { ...member, deck: [...member.deck, stored], drawPile: [...member.drawPile, stored], inactive: others(member.inactive!) };
    }),
  };
}

/** Abandona la expedición: cuenta como la derrota de todo el grupo, tenga la vida que tenga. */
export function abandonRun(run: RunState): RunState {
  if (run.status === "victory" || run.status === "defeat") return run;
  return { ...run, party: [], deathCount: run.deathCount + run.party.length, pendingRoomInteraction: null, status: "defeat", defeat: { cause: "abandoned", enemyIds: [] } };
}

/** Partida guardada lista para seguir. Una conversación ya terminada no se vuelve a abrir. */
export function resumeRun(run: RunState): RunState {
  const pending = run.pendingRoomInteraction;
  return pending?.kind === "recruitment" && pending.nodeId === null ? dismissRoomInteraction(run) : run;
}

export function setRunDifficulty(run: RunState, difficulty: Difficulty): RunState {
  if (run.roomsEntered > 0) return run;
  return { ...run, difficulty };
}

/** Lo que avanza el jefe con cada paso. El motor cuenta pasos; al jugador se le habla siempre en metros. */
const METERS_PER_STEP = 10;

export function toMeters(steps: number): number {
  return steps * METERS_PER_STEP;
}

/** Metros que separan al jefe del grupo. No se muestran al jugar: solo los da la depuración o un evento que los revele. */
export function getBossDistance(steps: number, limit: number): number {
  return toMeters(Math.max(0, limit - steps));
}

/** Pasos del contador con los que irrumpe el jefe. */
export function getBossRoundLimit(difficulty: Difficulty): number {
  return TUNING.boss.pursuitLimits[difficulty];
}

export function getEnemyHealthMultiplier(difficulty: Difficulty): number {
  return TUNING.enemies.healthMultipliers[difficulty];
}

export function finishRoomCombat(
  run: RunState,
  result: "victory" | "defeat",
  party: CharacterState[],
  seed: number,
  roundsCompleted = 0,
  bossDefeated = false,
  /** Enemigos en pie al perder, por id de ficha. */
  remainingEnemyIds: readonly string[] = [],
): RunState {
  const completedRoomIds = result === "victory" && run.currentRoomId
    ? [...run.completedRoomIds, run.currentRoomId]
    : run.completedRoomIds;
  // Un combate puede dejar otro evento en la sala al vencer (equipo garantizado, un personaje que se une…).
  const room = getRoom(run, run.currentRoomId);
  const effect = room ? getEventEffect(room.event) : null;
  const reward = room && effect?.kind === "combat" && effect.reward && result === "victory" && !bossDefeated
    ? getEventInteraction({ ...run, seed }, room, effect.reward)
    : null;
  // Los compañeros temporales se van con el combate y no cuentan como bajas.
  const lasting = party.filter((member) => !member.companion || !COMPANIONS[member.companion].temporary);
  const members = party.filter((member) => !member.companion);
  return confrontBoss({
    ...run,
    seed: reward?.seed ?? seed,
    // Los muertos en combate salen del grupo con sus cartas.
    party: lasting.filter((member) => member.alive).map(fillDeck),
    deathCount: run.deathCount + lasting.filter((member) => !member.alive).length,
    pendingRoomInteraction: reward?.interaction ?? run.pendingRoomInteraction,
    characterEncounters: countEncounter(run, reward?.interaction ?? null),
    bossPursuitRounds: run.bossPursuitRounds + roundsCompleted,
    completedRoomIds,
    status: result === "defeat" ? "defeat" : bossDefeated ? "victory" : "exploring",
    ...(result === "defeat" ? {
      defeat: {
        cause: members.length > 0 && members.every((member) => member.deathCause === "starvation") ? "starvation" : "combat",
        // Una extremidad no se nombra aparte: va con su dueño.
        enemyIds: [...new Set(remainingEnemyIds)].filter((id) => !getEnemyDefinition(id).limb),
      },
    } : {}),
  });
}

export function reachBoss(run: RunState): RunState {
  const currentRoom = getRoom(run, run.currentRoomId);
  if (
    run.status !== "exploring" ||
    !currentRoom ||
    currentRoom.floor !== run.dungeon.floors.length - 1 ||
    currentRoom.layer !== run.dungeon.floors[currentRoom.floor].layers.length - 1 ||
    !run.completedRoomIds.includes(currentRoom.id)
  ) return run;
  return { ...run, status: "boss_combat" };
}

export function getBossEncounter(): CombatSetupEnemy[] {
  const boss = getEnemyDefinition(PURSUER_BOSS_ID);
  return [{ id: "pursuer-boss", definitionId: boss.id, name: boss.name, parts: { ...boss.parts } }];
}

/** En su sala, el jefe lucha entre dos pilares de contención; cuando alcanza al grupo llega solo. */
export function getBossRoomEncounter(): CombatSetupEnemy[] {
  const pillar = getEnemyDefinition(CONTAINMENT_PILLAR_ID);
  const pillars = [1, 2].map((index) => ({ id: `containment-pillar-${index}`, definitionId: pillar.id, name: pillar.name, parts: { ...pillar.parts } }));
  return [pillars[0], ...getBossEncounter(), pillars[1]];
}

export function getRoomEncounter(event: EventId, floor: number, initialSeed: number): { enemies: CombatSetupEnemy[]; nextSeed: number } {
  const effect = getEventEffect(event);
  const pool = effect.kind === "combat" ? effect.encounters : [];
  if (pool.length === 0) return { enemies: [], nextSeed: initialSeed >>> 0 };
  let seed = initialSeed >>> 0;
  let picked = pool[0];
  // Solo se tira para elegir el enemigo si el evento admite varios, para no alterar las semillas existentes.
  if (pool.length > 1) {
    const enemyRoll = nextRandom(seed);
    seed = enemyRoll.seed;
    picked = pickWeighted(pool, enemyRoll.value);
  }
  const encounterType = getEnemyDefinition(picked.enemy);
  const random = nextRandom(seed);
  const enemyCount = 1 + Math.floor(random.value * Math.min(TUNING.dungeon.maxEnemies, floor + 1));
  const enemies = Array.from({ length: enemyCount }, (_, index) => ({
    id: `floor-${floor + 1}-${encounterType.id}-${index + 1}`,
    definitionId: encounterType.id,
    name: encounterType.name,
    parts: { ...encounterType.parts },
  }));
  return { enemies, nextSeed: random.seed };
}

export function getRecruitmentCost(floor: number): number {
  return Math.min(3, Math.max(1, floor + 1));
}

/** Descripción de lo que hay en la sala: la de su evento. */
export function getRoomDescription(room: RoomNode): string {
  return t.events[room.event].description;
}

export function getRoomLabel(type: RoomType): string {
  return getRoomTypeName(type);
}
