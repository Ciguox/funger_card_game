import { getEnemyDefinition, PURSUER_BOSS_ID } from "../content/enemies";
import { isCombatRoom, ROOM_DEFINITIONS } from "../content/rooms";
import { getCardDefinition } from "../content/cards";
import { CHARACTER_DEFINITIONS, DEFAULT_RECRUIT_REQUIREMENTS, ENCOUNTER_WEIGHT_BONUS, getCharacterDefinition } from "../content/characters";
import { CONSUMABLE_IDS, EQUIPMENT_COPY_LIMITS, MAX_DECK_SIZE, MAX_INVENTORY_SIZE, PANTRY_CHOICES, PANTRY_DRINK_CHOICES, PANTRY_EXTRA_ITEMS, PANTRY_REMEDY_CHOICES } from "../content/items";
import { nextRandom, pickWeighted } from "../engine/random";
import { applyRestoreCard, canRestoreCharacter, getUselessRestoreMessage, NO_DEFENSE } from "../engine/combat";
import { tickBleedAndPoison } from "../engine/statusEffects";
import { generateDungeon, getRoomTypeName } from "../generation/map";
import { t } from "../../i18n";
import type { CardInstance, CharacterDefinition, CharacterState, CombatSetupEnemy, ConsumableId, DialogueEffect, Difficulty, PendingRoomInteraction, RecruitRequirement, RegionId, RoomNode, RoomType, RunState } from "../model/types";
import { createStarterCharacter } from "./createDemoCombat";

export function createInitialRun(seed = Date.now() >>> 0): RunState {
  const mapResult = generateDungeon(seed || 1);
  const starter = createStarterCharacter("explorer", t.app.explorer);
  const party: CharacterState[] = [{
    id: starter.id,
    name: starter.name,
    alive: true,
    health: { current: 10, max: 10 },
    hunger: { current: 10, max: 10 },
    sanity: { current: 10, max: 10 },
    deck: [...starter.deck],
    drawPile: [...starter.deck],
    discardPile: [],
    defense: NO_DEFENSE,
    bleed: 0,
    conditions: [],
    nextHandReduction: 0,
    sanityZeroRooms: 0,
    deathCause: null,
  }];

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
    characterEncounters: {},
    recruitedCharacterIds: [],
    status: "exploring",
  };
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
  const decayNow = roomsEntered % 2 === 0;
  let fledCount = run.fledCount;
  const party = run.party.flatMap((member) => {
    if (!member.alive) return [member];
    // El sangrado actúa al entrar en cada sala, igual que al comenzar una fase del jugador; el veneno no.
    const character = tickBleedAndPoison(member, false).character;
    if (!character.alive) return [character];
    const hunger = decayNow ? Math.max(0, character.hunger.current - 1) : character.hunger.current;
    const sanity = decayNow ? Math.max(0, character.sanity.current - 1) : character.sanity.current;
    const sanityZeroRooms = sanity > 0 ? 0 : character.sanity.current > 0 ? 0 : character.sanityZeroRooms + 1;
    if (sanity === 0 && sanityZeroRooms >= 3) {
      fledCount += 1;
      return [];
    }
    return [{ ...character, hunger: { ...character.hunger, current: hunger }, sanity: { ...character.sanity, current: sanity }, sanityZeroRooms }];
  });
  const isCombat = isCombatRoom(room.type);
  const pending = isCombat ? { interaction: null, seed: run.seed } : getRoomInteraction(run, room);
  const met = pending.interaction?.kind === "recruitment" ? pending.interaction.characterId : null;

  return {
    ...run,
    party,
    fledCount,
    characterEncounters: met ? { ...run.characterEncounters, [met]: (run.characterEncounters[met] ?? 0) + 1 } : run.characterEncounters,
    seed: pending.seed,
    pendingRoomInteraction: pending.interaction,
    currentRoomId: roomId,
    visitedRoomIds: [...run.visitedRoomIds, roomId],
    completedRoomIds: isCombat ? run.completedRoomIds : [...run.completedRoomIds, roomId],
    roomsEntered,
    status: party.some((character) => character.alive) ? (isCombat ? "combat" : "exploring") : "defeat",
  };
}

function getRoomInteraction(run: RunState, room: RoomNode): { interaction: PendingRoomInteraction; seed: number } {
  if (room.type === "pantry") {
    let seed = run.seed;
    const quantityRoll = nextRandom(seed);
    seed = quantityRoll.seed;
    const floorMultiplier = room.floor + 1;
    const quantity = (1 + Math.floor(quantityRoll.value * 2)) * floorMultiplier + PANTRY_EXTRA_ITEMS;
    const pantryPool = [...PANTRY_CHOICES, ...PANTRY_DRINK_CHOICES, ...PANTRY_REMEDY_CHOICES];
    const choices: ConsumableId[] = [];
    for (let index = 0; index < quantity; index += 1) {
      const itemRoll = nextRandom(seed);
      seed = itemRoll.seed;
      choices.push(pantryPool[Math.floor(itemRoll.value * pantryPool.length)]);
    }
    return { interaction: { roomId: room.id, kind: "pantry", choices }, seed };
  }
  if (room.type === "cell_dagger") return { interaction: { roomId: room.id, kind: "dagger" }, seed: run.seed };
  if (room.type === "recruitment") {
    const picked = pickRecruitableCharacter(run, run.seed);
    if (!picked.characterId) return { interaction: { roomId: room.id, kind: "empty" }, seed: picked.seed };
    return { interaction: { roomId: room.id, kind: "recruitment", characterId: picked.characterId, nodeId: "start" }, seed: picked.seed };
  }
  if (room.type === "stairs") return { interaction: { roomId: room.id, kind: "stairs" }, seed: run.seed };
  if (room.type !== "hall_empty") return { interaction: { roomId: room.id, kind: "empty" }, seed: run.seed };

  const eventRoll = nextRandom(run.seed);
  if (eventRoll.value < 0.5) return { interaction: { roomId: room.id, kind: "empty" }, seed: eventRoll.seed };
  const typeRoll = nextRandom(eventRoll.seed);
  if (typeRoll.value < 0.5) {
    const floor = run.dungeon.floors[room.floor];
    const nextLayer = floor?.layers[room.layer + 1];
    const revealedRoomIds = nextLayer
      ? nextLayer.map((nextRoom) => nextRoom.id)
      : run.dungeon.transitionRooms.filter((nextRoom) => nextRoom.floor === room.floor && nextRoom.layer === room.layer + 1).map((nextRoom) => nextRoom.id);
    return { interaction: { roomId: room.id, kind: "whispers", revealedRoomIds }, seed: typeRoll.seed };
  }

  const firstRoll = nextRandom(typeRoll.seed);
  const secondRoll = nextRandom(firstRoll.seed);
  const firstIndex = Math.floor(firstRoll.value * CONSUMABLE_IDS.length);
  let secondIndex = Math.floor(secondRoll.value * (CONSUMABLE_IDS.length - 1));
  if (secondIndex >= firstIndex) secondIndex += 1;
  return {
    interaction: { roomId: room.id, kind: "stash", choices: [CONSUMABLE_IDS[firstIndex], CONSUMABLE_IDS[secondIndex]] },
    seed: secondRoll.seed,
  };
}

export type RoomInteractionAction =
  | { kind: "claim"; itemId: ConsumableId }
  | { kind: "claim_pantry" }
  /** `paymentCardIds`: una carta por cada requisito de entrega, en el orden de la ficha. */
  | { kind: "dialogue"; optionIndex: number; paymentCardIds?: string[] }
  | { kind: "whisper"; characterId: string }
  | { kind: "ignore" }
  | { kind: "dismiss" };

export interface RoomInteractionResult {
  run: RunState;
  message: string;
  succeeded: boolean;
}

/** Elige el personaje de la sala de reclutamiento; solo gasta tirada si hay más de un candidato. */
function pickRecruitableCharacter(run: RunState, seed: number): { characterId: string | null; seed: number } {
  const pool = Object.values(CHARACTER_DEFINITIONS)
    .filter((character) => character.repeatable || !run.recruitedCharacterIds.includes(character.id))
    .map((character) => ({ id: character.id, weight: character.weight + (run.characterEncounters[character.id] ?? 0) * ENCOUNTER_WEIGHT_BONUS }));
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
  if (run.party.length >= 4) return t.exploration.roomContents.noPartySpace;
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

function removeCards(run: RunState, cardIds: readonly string[]): RunState {
  const keep = (card: CardInstance) => !cardIds.includes(card.instanceId);
  return {
    ...run,
    inventory: run.inventory.filter(keep),
    party: run.party.map((member) => ({ ...member, deck: member.deck.filter(keep), drawPile: member.drawPile.filter(keep), discardPile: member.discardPile.filter(keep) })),
  };
}

function createRecruitedCharacter(character: CharacterDefinition, id: string): CharacterState {
  const copies: Record<string, number> = {};
  const deck = character.startingDeck.map((definitionId) => {
    copies[definitionId] = (copies[definitionId] ?? -1) + 1;
    return { instanceId: `${id}-${definitionId}-${copies[definitionId]}`, definitionId, ownerId: id };
  });
  return {
    id,
    name: character.name,
    alive: true,
    health: { current: 10, max: 10 },
    hunger: { current: 10, max: 10 },
    sanity: { current: 10, max: 10 },
    deck,
    drawPile: [...deck],
    discardPile: [],
    defense: NO_DEFENSE,
    bleed: 0,
    conditions: [],
    nextHandReduction: 0,
    sanityZeroRooms: 0,
    deathCause: null,
  };
}

/** Aplica los intercambios de una respuesta: el personaje da cartas al inventario o roba cartas al azar del grupo. */
export function applyDialogueEffects(run: RunState, character: CharacterDefinition, effects: readonly DialogueEffect[], cardKey: string): { run: RunState; messages: string[] } {
  let next = run;
  const messages: string[] = [];
  effects.forEach((effect, effectIndex) => {
    if (effect.kind === "give") {
      const card = getCardDefinition(effect.definitionId);
      if (next.inventory.length >= MAX_INVENTORY_SIZE) {
        messages.push(t.runMessages.characterGivesNoSpace(character.name, card.name));
        return;
      }
      next = { ...next, inventory: [...next.inventory, makeInventoryCard(cardKey, effect.definitionId, effectIndex)] };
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
    const error = getRecruitError(run, character.id, paymentCardIds);
    if (error) return { run, message: error, succeeded: false };
    const recruited = createRecruitedCharacter(character, `${character.id}-${pending.roomId}`);
    next = removeCards(next, paymentCardIds);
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

export function resolveRoomInteraction(run: RunState, action: RoomInteractionAction): RoomInteractionResult {
  const pending = run.pendingRoomInteraction;
  if (!pending) return { run, message: t.runMessages.noPendingInteraction, succeeded: false };
  if (action.kind === "dismiss" || action.kind === "ignore") {
    return { run: { ...run, pendingRoomInteraction: null }, message: t.runMessages.continueExploration, succeeded: true };
  }

  if (action.kind === "claim") {
    const allowedItems: readonly ConsumableId[] = pending.kind === "pantry"
      ? []
      : pending.kind === "dagger" ? ["dagger"]
      : pending.kind === "stash" ? pending.choices : [];
    if (!allowedItems.includes(action.itemId)) return { run, message: t.runMessages.itemUnavailable, succeeded: false };
    if (run.inventory.length >= MAX_INVENTORY_SIZE) return { run, message: t.runMessages.inventoryFull, succeeded: false };
    const card = makeInventoryCard(pending.roomId, action.itemId);
    return {
      run: { ...run, inventory: [...run.inventory, card], pendingRoomInteraction: null },
      message: t.runMessages.storedItem(getCardDefinition(action.itemId).name),
      succeeded: true,
    };
  }

  if (action.kind === "claim_pantry") {
    if (pending.kind !== "pantry") return { run, message: t.runMessages.noPendingFood, succeeded: false };
    if (run.inventory.length + pending.choices.length > MAX_INVENTORY_SIZE) return { run, message: t.runMessages.insufficientInventorySpace, succeeded: false };
    const cards = pending.choices.map((itemId, index) => makeInventoryCard(pending.roomId, itemId, index));
    return { run: { ...run, inventory: [...run.inventory, ...cards], pendingRoomInteraction: null }, message: t.runMessages.storedProvisions(cards.length), succeeded: true };
  }

  if (action.kind === "dialogue") return chooseDialogueOption(run, action.optionIndex, action.paymentCardIds ?? []);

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

function makeInventoryCard(roomId: string, definitionId: string, index = 0): CardInstance {
  return { instanceId: `room-${roomId}-${definitionId}-${index}`, definitionId, ownerId: "inventory" };
}

export function dismissRoomInteraction(run: RunState): RunState {
  return run.pendingRoomInteraction ? { ...run, pendingRoomInteraction: null } : run;
}

export function equipInventoryCard(run: RunState, inventoryCardId: string, characterId: string): RunState {
  if (getInventoryEquipError(run, inventoryCardId, characterId)) return run;
  const character = run.party.find((member) => member.id === characterId)!;
  const card = run.inventory.find((item) => item.instanceId === inventoryCardId)!;
  const equippedCard = { ...card, ownerId: character.id };
  return {
    ...run,
    inventory: run.inventory.filter((item) => item.instanceId !== inventoryCardId),
    party: run.party.map((member) => member.id === character.id
      ? { ...member, deck: [...member.deck, equippedCard], drawPile: [...member.drawPile, equippedCard] }
      : member),
  };
}

export function getInventoryEquipError(run: RunState, inventoryCardId: string, characterId: string): string | null {
  if (run.status !== "exploring") return t.runMessages.outsideCombatOnly;
  const character = run.party.find((member) => member.id === characterId && member.alive);
  const card = run.inventory.find((item) => item.instanceId === inventoryCardId);
  if (!character || !card) return t.runMessages.cardOrCharacterUnavailable;
  if (character.deck.length >= MAX_DECK_SIZE) return t.runMessages.deckFull;
  const copyLimit = EQUIPMENT_COPY_LIMITS[card.definitionId];
  if (copyLimit !== undefined && character.deck.filter((item) => item.definitionId === card.definitionId).length >= copyLimit) {
    return t.runMessages.copyLimit(copyLimit);
  }
  return null;
}

export function unequipCard(run: RunState, characterId: string, cardInstanceId: string): RunState {
  if (run.status !== "exploring" || run.inventory.length >= MAX_INVENTORY_SIZE) return run;
  const character = run.party.find((member) => member.id === characterId);
  const card = character?.deck.find((item) => item.instanceId === cardInstanceId);
  if (!character || !card) return run;
  const inventoryCard = { ...card, ownerId: "inventory" };
  return {
    ...run,
    inventory: [...run.inventory, inventoryCard],
    party: run.party.map((member) => member.id === character.id
      ? {
          ...member,
          deck: member.deck.filter((item) => item.instanceId !== cardInstanceId),
          drawPile: member.drawPile.filter((item) => item.instanceId !== cardInstanceId),
          discardPile: member.discardPile.filter((item) => item.instanceId !== cardInstanceId),
        }
      : member),
  };
}

export function getCardMoveError(run: RunState, cardInstanceIds: string[], destinationId: string): string | null {
  if (run.status !== "exploring") return t.runMessages.outsideCombatOnly;
  const ids = [...new Set(cardInstanceIds)];
  if (ids.length === 0) return t.runMessages.selectAtLeastOne;
  const cards = ids.map((id) => run.inventory.find((card) => card.instanceId === id) ?? run.party.flatMap((member) => member.deck).find((card) => card.instanceId === id));
  if (cards.some((card) => !card)) return t.runMessages.cardsUnavailable;
  const movingCards = cards.filter((card): card is CardInstance => card !== undefined);
  if (destinationId === "inventory") {
    const incomingCount = movingCards.filter((card) => card.ownerId !== "inventory").length;
    return run.inventory.length + incomingCount > MAX_INVENTORY_SIZE ? t.runMessages.inventoryLimit : null;
  }
  const destination = run.party.find((member) => member.id === destinationId && member.alive);
  if (!destination) return t.runMessages.destinationUnavailable;
  const incomingCards = movingCards.filter((card) => card.ownerId !== destinationId);
  if (destination.deck.length + incomingCards.length > MAX_DECK_SIZE) return t.runMessages.deckLimit;
  for (const [definitionId, copyLimit] of Object.entries(EQUIPMENT_COPY_LIMITS)) {
    const incomingCount = incomingCards.filter((card) => card.definitionId === definitionId).length;
    const currentCount = destination.deck.filter((card) => card.definitionId === definitionId).length;
    if (currentCount + incomingCount > copyLimit) return t.runMessages.equipmentCopyLimit(getCardDefinition(definitionId).name, copyLimit);
  }
  return null;
}

export function moveCards(run: RunState, cardInstanceIds: string[], destinationId: string): RunState {
  const error = getCardMoveError(run, cardInstanceIds, destinationId);
  if (error) return run;
  const ids = new Set(cardInstanceIds);
  const sourceCards = [...run.inventory, ...run.party.flatMap((member) => member.deck)].filter((card) => ids.has(card.instanceId));
  if (sourceCards.every((card) => card.ownerId === destinationId)) return run;
  const movedCards = sourceCards.map((card) => ({ ...card, ownerId: destinationId }));
  const inventory = [...run.inventory.filter((card) => !ids.has(card.instanceId)), ...movedCards.filter((card) => destinationId === "inventory")];
  const party = run.party.map((member) => {
    const removed = member.deck.some((card) => ids.has(card.instanceId));
    const incoming = destinationId === member.id ? movedCards.filter((card) => card.ownerId === member.id) : [];
    if (!removed && incoming.length === 0) return member;
    return {
      ...member,
      deck: [...member.deck.filter((card) => !ids.has(card.instanceId)), ...incoming],
      drawPile: [...member.drawPile.filter((card) => !ids.has(card.instanceId)), ...incoming],
      discardPile: member.discardPile.filter((card) => !ids.has(card.instanceId)),
    };
  });
  return { ...run, inventory, party };
}

export function setRunDifficulty(run: RunState, difficulty: Difficulty): RunState {
  if (run.roomsEntered > 0) return run;
  return { ...run, difficulty };
}

export function getBossRoundLimit(difficulty: Difficulty): number {
  if (difficulty === "easy") return 120;
  if (difficulty === "hard") return 40;
  return 60;
}

export function finishRoomCombat(
  run: RunState,
  result: "victory" | "defeat",
  party: CharacterState[],
  seed: number,
  roundsCompleted = 0,
  bossDefeated = false,
): RunState {
  const completedRoomIds = result === "victory" && run.currentRoomId
    ? [...run.completedRoomIds, run.currentRoomId]
    : run.completedRoomIds;
  return {
    ...run,
    seed,
    party,
    bossPursuitRounds: run.bossPursuitRounds + roundsCompleted,
    completedRoomIds,
    status: result === "defeat" ? "defeat" : bossDefeated ? "victory" : "exploring",
  };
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

export function roomNeedsCombat(type: RoomType): boolean {
  return isCombatRoom(type);
}

/** Región del piso de una sala; las Escaleras pertenecen al piso del que salen. */
export function getRoomRegion(run: RunState, room: RoomNode): RegionId {
  return run.dungeon.floors[room.floor].region;
}

export function getRoomEncounter(type: RoomType, floor: number, initialSeed: number, region: RegionId): { enemies: CombatSetupEnemy[]; nextSeed: number } {
  const pool = ROOM_DEFINITIONS[type].encounters?.[region];
  if (!pool || pool.length === 0) return { enemies: [], nextSeed: initialSeed >>> 0 };
  let seed = initialSeed >>> 0;
  let picked = pool[0];
  // Solo se tira para elegir el enemigo si la sala admite varios, para no alterar las semillas existentes.
  if (pool.length > 1) {
    const enemyRoll = nextRandom(seed);
    seed = enemyRoll.seed;
    picked = pickWeighted(pool, enemyRoll.value);
  }
  const encounterType = getEnemyDefinition(picked.enemy);
  const random = nextRandom(seed);
  const enemyCount = 1 + Math.floor(random.value * Math.min(3, floor + 1));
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

export function getRoomDescription(type: RoomType): string {
  return t.rooms.descriptions[type];
}

export function getRoomLabel(type: RoomType): string {
  return getRoomTypeName(type);
}
