import { ENEMY_DEFINITIONS } from "../content/enemies";
import { getCardDefinition } from "../content/cards";
import { CONSUMABLE_IDS, EQUIPMENT_COPY_LIMITS, MAX_DECK_SIZE, MAX_INVENTORY_SIZE, PANTRY_CHOICES, PANTRY_DRINK_CHOICES } from "../content/items";
import { nextRandom } from "../engine/random";
import { applyRestoreCard, canRestoreCharacter } from "../engine/combat";
import { generateDungeon, getRoomTypeName } from "../generation/map";
import type { CardInstance, CharacterState, CombatSetupEnemy, ConsumableId, Difficulty, PendingRoomInteraction, RoomNode, RoomType, RunState } from "../model/types";
import { createStarterCharacter } from "./createDemoCombat";

const COMBAT_ROOM_TYPES = new Set<RoomType>(["hall_combat", "cell_combat"]);

export function createInitialRun(seed = Date.now() >>> 0): RunState {
  const mapResult = generateDungeon(seed || 1);
  const starter = createStarterCharacter();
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
    defense: [],
    bleeding: false,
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
  const party = run.party.flatMap((character) => {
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
  const isCombat = COMBAT_ROOM_TYPES.has(room.type);
  const pending = isCombat ? { interaction: null, seed: run.seed } : getRoomInteraction(run, room);

  return {
    ...run,
    party,
    fledCount,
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
    const quantity = (1 + Math.floor(quantityRoll.value * 2)) * floorMultiplier;
    const pantryPool = [...PANTRY_CHOICES, ...PANTRY_DRINK_CHOICES];
    const choices: ConsumableId[] = [];
    for (let index = 0; index < quantity; index += 1) {
      const itemRoll = nextRandom(seed);
      seed = itemRoll.seed;
      choices.push(pantryPool[Math.floor(itemRoll.value * pantryPool.length)]);
    }
    return { interaction: { roomId: room.id, kind: "pantry", choices }, seed };
  }
  if (room.type === "cell_dagger") return { interaction: { roomId: room.id, kind: "dagger" }, seed: run.seed };
  if (room.type === "recruitment") return { interaction: { roomId: room.id, kind: "recruitment" }, seed: run.seed };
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
  | { kind: "recruit"; inventoryCardId: string }
  | { kind: "whisper"; characterId: string }
  | { kind: "ignore" }
  | { kind: "dismiss" };

export interface RoomInteractionResult {
  run: RunState;
  message: string;
  succeeded: boolean;
}

export function getRecruitmentCandidates(run: RunState): CardInstance[] {
  const room = getRoom(run, run.pendingRoomInteraction?.roomId ?? null);
  if (!room || run.pendingRoomInteraction?.kind !== "recruitment" || run.party.length >= 4) return [];
  const cost = getRecruitmentCost(room.floor);
  return [...run.inventory, ...run.party.flatMap((member) => member.deck)].filter((card) => {
    const definition = getCardDefinition(card.definitionId);
    return definition.kind === "restore" && definition.consumable && (definition.resource === "hunger" || definition.resource === "sanity") && definition.amount >= cost;
  });
}

export function getExplorationConsumables(run: RunState): CardInstance[] {
  return run.inventory.filter((card) => {
    const definition = getCardDefinition(card.definitionId);
    return definition.kind === "restore" && definition.consumable;
  });
}

export function useExplorationConsumable(run: RunState, cardInstanceId: string, characterId: string): RoomInteractionResult {
  if (run.status !== "exploring" || run.pendingRoomInteraction) {
    return { run, message: "Puedes usar provisiones cuando no haya una interacción de sala pendiente.", succeeded: false };
  }
  const card = getExplorationConsumables(run).find((item) => item.instanceId === cardInstanceId);
  const target = run.party.find((member) => member.id === characterId && member.alive);
  if (!card || !target) return { run, message: "No puedes usar esa provisión sobre ese integrante.", succeeded: false };
  const definition = getCardDefinition(card.definitionId);
  if (definition.kind !== "restore") return { run, message: "Ese objeto no permite recuperar recursos.", succeeded: false };
  if (!canRestoreCharacter(target, definition)) {
    return { run, message: `${target.name} no necesita ${definition.resource === "health" ? "vida" : definition.resource === "hunger" ? "hambre" : "cordura"}.`, succeeded: false };
  }
  const party = run.party.map((member) => member.id === target.id ? applyRestoreCard(member, definition) : member);
  return {
    run: { ...run, party, inventory: run.inventory.filter((item) => item.instanceId !== card.instanceId) },
    message: `${target.name} usa ${definition.name}.`,
    succeeded: true,
  };
}

export function resolveRoomInteraction(run: RunState, action: RoomInteractionAction): RoomInteractionResult {
  const pending = run.pendingRoomInteraction;
  if (!pending) return { run, message: "No hay una interacción pendiente.", succeeded: false };
  if (action.kind === "dismiss" || action.kind === "ignore") {
    return { run: { ...run, pendingRoomInteraction: null }, message: "Continúas la exploración.", succeeded: true };
  }

  if (action.kind === "claim") {
    const allowedItems: readonly ConsumableId[] = pending.kind === "pantry"
      ? []
      : pending.kind === "dagger" ? ["dagger"]
      : pending.kind === "stash" ? pending.choices : [];
    if (!allowedItems.includes(action.itemId)) return { run, message: "Ese objeto no está disponible en esta sala.", succeeded: false };
    if (run.inventory.length >= MAX_INVENTORY_SIZE) return { run, message: "El inventario está lleno.", succeeded: false };
    const card = makeInventoryCard(pending.roomId, action.itemId);
    return {
      run: { ...run, inventory: [...run.inventory, card], pendingRoomInteraction: null },
      message: `Has guardado ${getCardDefinition(action.itemId).name}.`,
      succeeded: true,
    };
  }

  if (action.kind === "claim_pantry") {
    if (pending.kind !== "pantry") return { run, message: "No hay comida pendiente en esta sala.", succeeded: false };
    if (run.inventory.length + pending.choices.length > MAX_INVENTORY_SIZE) return { run, message: "No hay espacio suficiente en el inventario para recoger todo el contenido.", succeeded: false };
    const cards = pending.choices.map((itemId, index) => makeInventoryCard(pending.roomId, itemId, index));
    return { run: { ...run, inventory: [...run.inventory, ...cards], pendingRoomInteraction: null }, message: `Has guardado ${cards.length} provisiones.`, succeeded: true };
  }

  if (action.kind === "recruit") {
    const candidate = getRecruitmentCandidates(run).find((card) => card.instanceId === action.inventoryCardId);
    const room = getRoom(run, pending.roomId);
    if (!candidate || pending.kind !== "recruitment" || !room) return { run, message: "No puedes usar ese objeto para reclutar.", succeeded: false };
    const allyId = `ally-${room.id}`;
    const starter = createStarterCharacter(allyId, "Aliado");
    const allyDeck = starter.deck.filter((card) => card.definitionId === "short_sword" || card.definitionId === "basic_block");
    const ally: CharacterState = {
      id: starter.id,
      name: starter.name,
      alive: true,
      health: { current: 10, max: 10 },
      hunger: { current: 10, max: 10 },
      sanity: { current: 10, max: 10 },
      deck: allyDeck,
      drawPile: [...allyDeck],
      discardPile: [],
      defense: [],
      bleeding: false,
      nextHandReduction: 0,
      sanityZeroRooms: 0,
      deathCause: null,
    };
    return {
      run: {
        ...run,
        inventory: run.inventory.filter((card) => card.instanceId !== candidate.instanceId),
        party: run.party.map((member) => ({
          ...member,
          deck: member.deck.filter((card) => card.instanceId !== candidate.instanceId),
          drawPile: member.drawPile.filter((card) => card.instanceId !== candidate.instanceId),
          discardPile: member.discardPile.filter((card) => card.instanceId !== candidate.instanceId),
        })).concat(ally),
        pendingRoomInteraction: null,
      },
      message: `${ally.name} se ha unido a la party.`,
      succeeded: true,
    };
  }

  if (action.kind === "whisper") {
    if (pending.kind !== "whispers") return { run, message: "No hay susurros en esta sala.", succeeded: false };
    const character = run.party.find((member) => member.id === action.characterId && member.alive && member.sanity.current > 0);
    if (!character) return { run, message: "Elige un integrante vivo con cordura.", succeeded: false };
    const party = run.party.map((member) => member.id === character.id
      ? { ...member, sanity: { ...member.sanity, current: member.sanity.current - 1 } }
      : member);
    return {
      run: { ...run, party, revealedRoomIds: [...new Set([...run.revealedRoomIds, ...pending.revealedRoomIds])], pendingRoomInteraction: null },
      message: "Los susurros revelan las salas conectadas.",
      succeeded: true,
    };
  }

  return { run, message: "No se pudo completar la interacción.", succeeded: false };
}

function makeInventoryCard(roomId: string, definitionId: ConsumableId, index = 0): CardInstance {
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
  if (run.status !== "exploring") return "Solo puedes modificar mazos fuera del combate.";
  const character = run.party.find((member) => member.id === characterId && member.alive);
  const card = run.inventory.find((item) => item.instanceId === inventoryCardId);
  if (!character || !card) return "Carta o personaje no disponible.";
  if (character.deck.length >= MAX_DECK_SIZE) return "El mazo ya tiene 15 cartas.";
  const copyLimit = EQUIPMENT_COPY_LIMITS[card.definitionId];
  if (copyLimit !== undefined && character.deck.filter((item) => item.definitionId === card.definitionId).length >= copyLimit) {
    return `Este personaje ya tiene el máximo de ${copyLimit} copias.`;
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
  if (run.status !== "exploring") return "Solo puedes modificar mazos fuera del combate.";
  const ids = [...new Set(cardInstanceIds)];
  if (ids.length === 0) return "Selecciona al menos una carta.";
  const cards = ids.map((id) => run.inventory.find((card) => card.instanceId === id) ?? run.party.flatMap((member) => member.deck).find((card) => card.instanceId === id));
  if (cards.some((card) => !card)) return "Una o más cartas ya no están disponibles.";
  const movingCards = cards.filter((card): card is CardInstance => card !== undefined);
  if (destinationId === "inventory") {
    const incomingCount = movingCards.filter((card) => card.ownerId !== "inventory").length;
    return run.inventory.length + incomingCount > MAX_INVENTORY_SIZE ? "El inventario admite hasta 99 cartas." : null;
  }
  const destination = run.party.find((member) => member.id === destinationId && member.alive);
  if (!destination) return "El personaje de destino no está disponible.";
  const incomingCards = movingCards.filter((card) => card.ownerId !== destinationId);
  if (destination.deck.length + incomingCards.length > MAX_DECK_SIZE) return "El mazo admite hasta 15 cartas.";
  for (const [definitionId, copyLimit] of Object.entries(EQUIPMENT_COPY_LIMITS)) {
    const incomingCount = incomingCards.filter((card) => card.definitionId === definitionId).length;
    const currentCount = destination.deck.filter((card) => card.definitionId === definitionId).length;
    if (currentCount + incomingCount > copyLimit) return `${getCardDefinition(definitionId).name}: máximo ${copyLimit} copias por personaje.`;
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
  if (difficulty === "easy") return 99;
  if (difficulty === "hard") return 6;
  return 10;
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
  const guard = ENEMY_DEFINITIONS.guard;
  return [{ id: "pursuer-boss", definitionId: guard.id, name: "Jefe perseguidor", parts: { head: 15, torso: 120, legs: 30 } }];
}

export function roomNeedsCombat(type: RoomType): boolean {
  return COMBAT_ROOM_TYPES.has(type);
}

export function getRoomEncounter(type: RoomType, floor: number, initialSeed: number): { enemies: CombatSetupEnemy[]; nextSeed: number } {
  if (!COMBAT_ROOM_TYPES.has(type)) return { enemies: [], nextSeed: initialSeed >>> 0 };
  const encounterType = type === "hall_combat" ? ENEMY_DEFINITIONS.zombie : ENEMY_DEFINITIONS.guard;
  const random = nextRandom(initialSeed >>> 0);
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
  switch (type) {
    case "hall_combat": return "Un zombi bloquea el pasillo. Derrota al enemigo para elegir la siguiente ruta.";
    case "cell_combat": return "Un guardia ocupa la celda. Derrota al enemigo para seguir descendiendo.";
    case "hall_empty": return "El pasillo está vacío. Puedes continuar hacia una de las salas conectadas.";
    case "pantry": return "Has encontrado una despensa con comida y bebida aleatorias para el piso actual.";
    case "cell_dagger": return "La celda contiene una Daga que puedes guardar en el inventario.";
    case "recruitment": return "Hay un posible aliado en la celda. Puedes reclutarlo a cambio de un consumible adecuado.";
    case "stairs": return "Las escaleras descienden al siguiente piso.";
  }
}

export function getRoomLabel(type: RoomType): string {
  return getRoomTypeName(type);
}
