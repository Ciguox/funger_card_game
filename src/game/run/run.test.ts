import { afterEach, describe, expect, it } from "vitest";
import { TUNING } from "../content/tuning";
import { generateDungeon } from "../generation/map";
import type { CardInstance, RunState } from "../model/types";
import {
  createCharacterState,
  createInitialRun,
  dismissRoomInteraction,
  enterRoom,
  finishRoomCombat,
  getAvailableRoomIds,
  getBossDistance,
  getBossRoundLimit,
  getCardMoveError,
  getCardToggleError,
  getRitualPayers,
  getSacrificeCandidates,
  moveCards,
  toggleCard,
  getExplorationConsumables,
  getInventoryEquipError,
  getOfferings,
  getRecruitError,
  getRecruitPayment,
  getRecruitmentCost,
  getRoom,
  getRoomEncounter,
  resolveRoomInteraction,
  useExplorationConsumable,
} from "./run";
import { nextRandom } from "../engine/random";
import { CHARACTER_DEFINITIONS } from "../content/characters";
import { ARMORY_EQUIPMENT, DEEP_RITUAL_SPELLS, EQUIPMENT_COPY_LIMITS, RITUAL_SPELLS, TOME_SKILLS } from "../content/items";
import { isCombatEvent } from "../content/rooms";
import { enterDebugRoom } from "../debug/debug";

function inventoryCard(definitionId: string, instanceId = `inventory-${definitionId}`): CardInstance {
  return { instanceId, definitionId, ownerId: "inventory" };
}

describe("generación y avance de partida", () => {
  it("genera un mapa reproducible de cinco pisos dentro de los límites de diseño", () => {
    const first = generateDungeon(2026);
    const second = generateDungeon(2026);

    expect(first).toEqual(second);
    expect(first.dungeon.floors).toHaveLength(5);
    for (const floor of first.dungeon.floors) {
      expect(floor.layers.length).toBeGreaterThanOrEqual(4);
      expect(floor.layers.length).toBeLessThanOrEqual(6);
      for (const layer of floor.layers) {
        expect(layer.length).toBeGreaterThanOrEqual(1);
        expect(layer.length).toBeLessThanOrEqual(4);
      }
    }
  });

  it("rechaza entrar en una sala que no está conectada", () => {
    const run = createInitialRun(97);
    const next = enterRoom(run, "sala-inexistente");

    expect(next).toBe(run);
    expect(next.roomsEntered).toBe(0);
    expect(getAvailableRoomIds(run).length).toBeGreaterThan(0);
  });

  it("el sangrado actúa y pierde una acumulación al entrar en cada sala", () => {
    const start = createInitialRun(771);
    const run = { ...start, party: start.party.map((member) => ({ ...member, bleed: 2 })) };
    const next = enterRoom(run, getAvailableRoomIds(run)[0]);

    expect(next.party[0].health.current).toBe(run.party[0].health.current - 2);
    expect(next.party[0].bleed).toBe(1);
  });

  it("en cada sala baja el hambre o la cordura según la semilla, y el jefe se acerca", () => {
    let run = createInitialRun(771);
    const firstRoomId = getAvailableRoomIds(run)[0];
    run = enterRoom(run, firstRoomId);
    if (run.status === "combat") run = finishRoomCombat(run, "victory", run.party, run.seed);
    if (run.pendingRoomInteraction) run = { ...run, pendingRoomInteraction: null };

    const secondRoomId = getAvailableRoomIds(run)[0];
    run = enterRoom(run, secondRoomId);

    expect(run.roomsEntered).toBe(2);
    expect(run.bossPursuitRounds).toBe(2);
    expect(run.party[0].hunger.current + run.party[0].sanity.current).toBe(28);

    const enterFirst = (seed: number) => {
      const start = createInitialRun(seed);
      return enterRoom(start, getAvailableRoomIds(start)[0]);
    };
    expect(enterFirst(771)).toEqual(enterFirst(771));
    const hunger = Array.from({ length: 40 }, (_, seed) => enterFirst((seed + 1) * 104729).party[0].hunger.current);
    expect(new Set(hunger)).toEqual(new Set([14, 15]));
  });

  it("mantiene en uno el coste de reclutamiento del primer piso y limita a tres en el tercero", () => {
    expect(getRecruitmentCost(-4)).toBe(1);
    expect(getRecruitmentCost(0)).toBe(1);
    expect(getRecruitmentCost(1)).toBe(2);
    expect(getRecruitmentCost(2)).toBe(3);
    expect(getRecruitmentCost(20)).toBe(3);
  });

  it("limita el encuentro reproducible a uno, dos o tres enemigos según el piso", () => {
    for (let floor = 0; floor < 3; floor += 1) {
      for (let seed = 1; seed <= 30; seed += 1) {
        const encounter = getRoomEncounter("prisons_zombies", floor, seed);
        expect(encounter.enemies.length).toBeGreaterThanOrEqual(1);
        expect(encounter.enemies.length).toBeLessThanOrEqual(floor + 1);
        expect(getRoomEncounter("prisons_zombies", floor, seed)).toEqual(encounter);
      }
    }
  });

  it("cada región combate contra sus propios enemigos", () => {
    const picked = new Set(Array.from({ length: 40 }, (_, seed) => getRoomEncounter("caverns_creatures", 2, (seed + 1) * 104729).enemies[0].definitionId));
    expect([...picked].sort()).toEqual(["bat", "mother_bat", "wolf"]);
  });

  it("configura los límites de pasos del jefe por dificultad", () => {
    expect(getBossRoundLimit("easy")).toBe(60);
    expect(getBossRoundLimit("medium")).toBe(50);
    expect(getBossRoundLimit("hard")).toBe(40);
  });
});

/** Partida situada en la primera celda con prisionero que genere alguna semilla, con su diálogo abierto. */
function runInRecruitment(characterId = "ally"): RunState {
  for (let seed = 1; ; seed += 1) {
    const run = createInitialRun(seed);
    const room = run.dungeon.floors[0].layers.flat().find((candidate) => candidate.event === "prisons_prisoner");
    if (room) return { ...run, currentRoomId: room.id, characterEncounters: { [characterId]: 1 }, pendingRoomInteraction: { roomId: room.id, kind: "recruitment", characterId, nodeId: "start" } };
  }
}

describe("personajes reclutables", () => {
  it("el evento de reclutamiento presenta a un personaje y cuenta el encuentro", () => {
    for (let seed = 1; seed < 200; seed += 1) {
      const run = createInitialRun(seed);
      const roomId = getAvailableRoomIds(run).find((id) => run.dungeon.floors[0].layers[0].some((room) => room.id === id && room.event === "prisons_prisoner"));
      if (!roomId) continue;
      const next = enterRoom(run, roomId);
      expect(next.pendingRoomInteraction).toEqual({ roomId, kind: "recruitment", characterId: "ally", nodeId: "start" });
      expect(next.characterEncounters).toEqual({ ally: 1 });
      // Solo gasta la tirada del desgaste: con un único candidato no se sortea.
      expect(next.seed).toBe(nextRandom(run.seed).seed);
      return;
    }
    throw new Error("Ninguna semilla genera un prisionero en la primera capa");
  });

  it("recorre el diálogo y recluta al aliado entregando el consumible válido de menor valor", () => {
    const run = runInRecruitment();
    const asked = resolveRoomInteraction(run, { kind: "dialogue", optionIndex: 1 });
    expect(asked.run.pendingRoomInteraction).toMatchObject({ nodeId: "story" });
    expect(asked.run.party).toHaveLength(1);

    const [payment] = getRecruitPayment(asked.run, "ally", 0);
    expect(asked.run.party[0].deck.find((card) => card.instanceId === payment)?.definitionId).toBe("beer");
    const consumables = (party: typeof run.party) => party[0].deck.filter((card) => ["beer", "potato"].includes(card.definitionId));
    const withoutFood = { ...asked.run, party: asked.run.party.map((member) => ({ ...member, deck: member.deck.filter((card) => !consumables(asked.run.party).includes(card)) })) };
    expect(resolveRoomInteraction(withoutFood, { kind: "dialogue", optionIndex: 0 }).succeeded).toBe(false);
    const recruited = resolveRoomInteraction(asked.run, { kind: "dialogue", optionIndex: 0 });

    expect(recruited.succeeded).toBe(true);
    expect(recruited.run.party).toHaveLength(2);
    expect(recruited.run.party[1].deck.map((card) => card.definitionId)).toEqual(["short_sword", "short_sword", "short_sword", "basic_block", "basic_block", "basic_block"]);
    expect(recruited.run.party[0].deck.some((card) => card.instanceId === payment)).toBe(false);
    expect(consumables(recruited.run.party)).toHaveLength(consumables(asked.run.party).length - 1);
    expect(recruited.run.pendingRoomInteraction).toMatchObject({ nodeId: null });
    expect(recruited.message).toContain("se ha unido");
  });

  it("marcharse termina la conversación sin reclutar", () => {
    const run = runInRecruitment();
    const left = resolveRoomInteraction(run, { kind: "dialogue", optionIndex: 2 });
    expect(left.run.party).toHaveLength(1);
    expect(left.run.pendingRoomInteraction).toMatchObject({ nodeId: null });
    expect(left.message).toBe(CHARACTER_DEFINITIONS.ally.rejectedText);
  });

  it("aplica requisitos propios e intercambios según la respuesta elegida", () => {
    CHARACTER_DEFINITIONS.trader = {
      id: "trader", name: "Mercader", story: "", recruitedText: "", rejectedText: "", startingDeck: [], weight: 1,
      requirements: [{ kind: "encounters", count: 2 }, { kind: "giveCard", definitionId: "beer" }],
      dialogue: { start: { text: "", options: [
        { text: "", recruit: true },
        { text: "", effects: [{ kind: "give", definitionId: "dagger" }], next: "start" },
        { text: "", effects: [{ kind: "steal", count: 1 }] },
      ] } },
    };
    try {
      const run = runInRecruitment("trader");
      const beer = run.party[0].deck.find((card) => card.definitionId === "beer")!.instanceId;
      expect(getRecruitError(run, "trader", [beer])).not.toBeNull();
      expect(getRecruitError({ ...run, characterEncounters: { trader: 2 } }, "trader", [beer])).toBeNull();

      const gift = resolveRoomInteraction(run, { kind: "dialogue", optionIndex: 1 });
      expect(gift.run.inventory.map((card) => card.definitionId)).toEqual(["dagger"]);
      expect(gift.run.pendingRoomInteraction).toMatchObject({ nodeId: "start" });

      const theft = resolveRoomInteraction(run, { kind: "dialogue", optionIndex: 2 });
      expect(theft.run.party[0].deck).toHaveLength(run.party[0].deck.length - 1);
      expect(theft.run.seed).not.toBe(run.seed);
    } finally {
      delete CHARACTER_DEFINITIONS.trader;
    }
  });
});

describe("armería", () => {
  /** Entra en la primera Armería de la primera capa con el evento pedido que genere alguna semilla. */
  function enterArmory(event: string): RunState {
    for (let seed = 1; ; seed += 1) {
      const run = createInitialRun(seed);
      const room = run.dungeon.floors[0].layers[0].find((candidate) => candidate.type === "prisons_armory" && candidate.event === event);
      if (room) return enterRoom(run, room.id);
    }
  }

  it("el evento de equipo da una pieza al azar y la guarda en el inventario", () => {
    const run = enterArmory("armory_equipment");
    const itemId = run.pendingRoomInteraction?.kind === "item" ? run.pendingRoomInteraction.itemId : "";
    expect(ARMORY_EQUIPMENT).toContain(itemId);
    const result = resolveRoomInteraction(run, { kind: "claim", itemId });
    expect(result.succeeded).toBe(true);
    expect(result.run.inventory.map((card) => card.definitionId)).toEqual(Array(4).fill(itemId));
    expect(resolveRoomInteraction(run, { kind: "claim", itemId: "dagger" }).succeeded).toBe(false);
  });

  it("vencer a los guardias de la armería deja una pieza de equipo garantizada para recoger", () => {
    const run = enterArmory("armory_guards");
    expect(run.status).toBe("combat");
    const won = finishRoomCombat(run, "victory", run.party, run.seed);
    expect(won.completedRoomIds).toContain(run.currentRoomId);
    expect(won.pendingRoomInteraction).toMatchObject({ roomId: run.currentRoomId, kind: "item", event: "armory_reward" });
    expect(ARMORY_EQUIPMENT).toContain(won.pendingRoomInteraction?.kind === "item" ? won.pendingRoomInteraction.itemId : "");
    expect(finishRoomCombat(run, "defeat", run.party, run.seed).pendingRoomInteraction).toBeNull();
    // Los tentáculos no se nombran aparte en la causa de la derrota.
    const defeat = finishRoomCombat(run, "defeat", run.party, run.seed, 0, false, ["containment_pillar", "pursuer_boss", "shock_tentacle", "crushing_tentacle"]).defeat;
    expect(defeat?.enemyIds).toEqual(["containment_pillar", "pursuer_boss"]);
  });
});

describe("el jefe alcanza al grupo", () => {
  const LIMIT = getBossRoundLimit("medium");

  /** Partida con una primera sala de ese tipo y el jefe a `away` pasos. */
  function runBefore(combat: boolean, away: number): { run: RunState; roomId: string } {
    for (let seed = 1; seed < 200; seed += 1) {
      const run = createInitialRun(seed);
      const roomId = getAvailableRoomIds(run).find((id) => isCombatEvent(getRoom(run, id)!.event) === combat);
      if (roomId) return { run: { ...run, bossPursuitRounds: LIMIT - away }, roomId };
    }
    throw new Error("Ninguna semilla tiene esa sala");
  }

  it.each([[false, "sin combate"], [true, "de combate"]])("al entrar en una sala (combate: %s) ataca en lugar de lo que hubiera en ella", (combat) => {
    const { run, roomId } = runBefore(combat, 1);
    const next = enterRoom(run, roomId);
    expect(next).toMatchObject({ status: "boss_ambush", currentRoomId: roomId, pendingRoomInteraction: null, roomsEntered: 1, bossPursuitRounds: LIMIT });
    expect(next.visitedRoomIds).toEqual([roomId]);
    expect(next.characterEncounters).toEqual({});
    expect(getAvailableRoomIds(next)).toEqual([]);
  });

  it("un paso antes la sala es la de siempre", () => {
    const { run, roomId } = runBefore(false, 2);
    const next = enterRoom(run, roomId);
    expect(next.status).toBe("exploring");
    expect(next.pendingRoomInteraction).not.toBeNull();
  });

  it("si se pasa del límite en un evento, aparece al terminarlo", () => {
    const whispers = { ...enterDebugRoom(createInitialRun(7), "prisons_corridor", "whispers"), bossPursuitRounds: LIMIT - 1 };
    expect(whispers.pendingRoomInteraction?.kind).toBe("whispers");
    expect(resolveRoomInteraction(whispers, { kind: "ignore" }).run.status).toBe("exploring");
    expect(resolveRoomInteraction(whispers, { kind: "whisper", characterId: whispers.party[0].id }).run.status).toBe("boss_ambush");

    const altar = { ...enterDebugRoom(createInitialRun(7), "prisons_corridor", "altar"), bossPursuitRounds: LIMIT };
    expect(altar.status).toBe("exploring");
    expect(dismissRoomInteraction(altar).status).toBe("boss_ambush");
  });

  it("una ofrenda a tiempo en el altar lo aleja y evita el ataque", () => {
    const altar = { ...enterDebugRoom(createInitialRun(7), "prisons_corridor", "altar"), bossPursuitRounds: LIMIT - 1 };
    const offered = resolveRoomInteraction(altar, { kind: "sacrifice", cardId: altar.party[0].deck[0].instanceId }).run;
    expect(offered.bossPursuitRounds).toBeLessThan(LIMIT);
    expect(dismissRoomInteraction(offered).status).toBe("exploring");
  });

  it("una acción rechazada no lo acerca ni lo hace aparecer", () => {
    const altar = { ...enterDebugRoom(createInitialRun(7), "prisons_corridor", "altar"), bossPursuitRounds: LIMIT - 1 };
    expect(resolveRoomInteraction(altar, { kind: "sacrifice", cardId: "no-existe" }).run).toBe(altar);
  });

  it("derrotarlo gana la partida; perder indica contra quién", () => {
    const { run, roomId } = runBefore(false, 1);
    const ambush = enterRoom(run, roomId);
    expect(finishRoomCombat(ambush, "victory", ambush.party, ambush.seed, 5, true).status).toBe("victory");
    const lost = finishRoomCombat(ambush, "defeat", [{ ...ambush.party[0], alive: false }], ambush.seed, 5, false, ["pursuer_boss", "shock_tentacle"]);
    expect(lost).toMatchObject({ status: "defeat", defeat: { cause: "combat", enemyIds: ["pursuer_boss"] } });
  });

  it("si todo el grupo huye sin cordura al entrar, no llega a atacar", () => {
    const { run, roomId } = runBefore(false, 1);
    const fleeing = { ...run, party: run.party.map((member) => ({ ...member, sanityZeroRooms: 2, sanity: { ...member.sanity, current: 0 } })) };
    expect(enterRoom(fleeing, roomId)).toMatchObject({ status: "defeat", defeat: { cause: "fled" } });
  });

  it("la distancia se da en metros, diez por paso, y no baja de 0", () => {
    expect([getBossDistance(0, 50), getBossDistance(23, 50), getBossDistance(60, 50)]).toEqual([500, 270, 0]);
  });
});

describe("cofres y armas", () => {
  it("el cofre da todas las copias de un arma al azar", () => {
    const run = enterDebugRoom(createInitialRun(7), "prisons_corridor", "chest");
    const itemId = run.pendingRoomInteraction?.kind === "item" ? run.pendingRoomInteraction.itemId : "";
    const { run: after, succeeded } = resolveRoomInteraction(run, { kind: "claim", itemId });
    expect(succeeded).toBe(true);
    expect(after.inventory.map((card) => card.definitionId)).toEqual(Array(EQUIPMENT_COPY_LIMITS[itemId]).fill(itemId));
    expect(new Set(after.inventory.map((card) => card.instanceId)).size).toBe(after.inventory.length);
  });

  it("si no caben todas las copias no se recoge nada", () => {
    const run = enterDebugRoom(createInitialRun(7), "prisons_armory", "armory_equipment");
    const itemId = run.pendingRoomInteraction?.kind === "item" ? run.pendingRoomInteraction.itemId : "";
    const full = { ...run, inventory: Array.from({ length: 96 }, (_, index) => inventoryCard("potato", `potato-${index}`)) };
    const result = resolveRoomInteraction(full, { kind: "claim", itemId });
    expect(result.succeeded).toBe(false);
    expect(result.run).toBe(full);
    expect(resolveRoomInteraction({ ...full, inventory: full.inventory.slice(1) }, { kind: "claim", itemId }).run.inventory).toHaveLength(99);
  });

  it("para equipar una lanza hay que retirar antes las demás armas", () => {
    const initial = createInitialRun(7);
    const spears = ["a", "b"].map((id) => inventoryCard("spear", id));
    const run = { ...initial, inventory: spears };
    const hero = run.party[0];
    expect(getInventoryEquipError(run, "a", hero.id)).toContain("Lanza");
    expect(getCardMoveError(run, ["a", "b"], hero.id)).toContain("Lanza");
    const unarmed = { ...run, party: [{ ...hero, deck: hero.deck.filter((card) => card.definitionId !== "short_sword") }] };
    expect(getInventoryEquipError(unarmed, "a", hero.id)).toBeNull();
    expect(getCardMoveError(unarmed, ["a", "b"], hero.id)).toBeNull();
  });
});

describe("retrasar al jefe", () => {
  /** Partida situada en la primera sala con altar que genere alguna semilla, con el jefe a 20 pasos. */
  function runAtAltar(): RunState {
    for (let seed = 1; ; seed += 1) {
      const run = createInitialRun(seed);
      const room = run.dungeon.floors.flatMap((floor) => floor.layers.flat()).find((candidate) => candidate.event === "altar");
      if (room) return { ...run, currentRoomId: room.id, bossPursuitRounds: 20, pendingRoomInteraction: { roomId: room.id, kind: "altar", sacrificed: 0 } };
    }
  }

  it("el altar retrasa al jefe por cada ofrenda, más con el equipo, hasta tres", () => {
    const run = runAtAltar();
    const [sword, potato, beer] = ["short_sword", "potato", "beer"].map((id) => run.party[0].deck.find((card) => card.definitionId === id)!.instanceId);
    const first = resolveRoomInteraction(run, { kind: "sacrifice", cardId: sword });
    // Usar el altar cuenta como una opción: un paso, solo con la primera carta.
    expect(first.run.bossPursuitRounds).toBe(15);
    // El equipo arde con todas sus copias y cuenta como una sola ofrenda.
    expect(first.run.party[0].deck.some((card) => card.definitionId === "short_sword")).toBe(false);
    expect(first.run.party[0].drawPile.some((card) => card.definitionId === "short_sword")).toBe(false);
    expect(first.run.pendingRoomInteraction).toMatchObject({ sacrificed: 1 });
    const second = resolveRoomInteraction(first.run, { kind: "sacrifice", cardId: potato });
    expect(second.run.bossPursuitRounds).toBe(12);
    expect(second.run.party[0].deck.filter((card) => card.definitionId === "potato")).toHaveLength(1);
    expect(second.run.pendingRoomInteraction).toMatchObject({ kind: "altar", sacrificed: 2 });
    const third = resolveRoomInteraction(second.run, { kind: "sacrifice", cardId: beer });
    expect(third.run.bossPursuitRounds).toBe(9);
    expect(third.run.pendingRoomInteraction).toBeNull();
    expect(resolveRoomInteraction({ ...run, bossPursuitRounds: 2 }, { kind: "sacrifice", cardId: sword }).run.bossPursuitRounds).toBe(0);
  });

  it("solo arden las copias de la misma pila: las de otro dueño se quedan", () => {
    const run = runAtAltar();
    const stored = ["a", "b"].map((id) => ({ instanceId: id, definitionId: "short_sword", ownerId: "inventory" }));
    const withStored = { ...run, inventory: stored };
    expect(getOfferings(withStored, ["a", "b", "no-existe"])).toEqual([stored]);
    const result = resolveRoomInteraction(withStored, { kind: "sacrifice", cardId: "b" }).run;
    expect(result.inventory).toEqual([]);
    expect(result.party[0].deck).toEqual(run.party[0].deck);
  });

  it("solo el Héroe deja equipo al traicionarlo, con todas sus copias y si caben", () => {
    const base = runInRecruitment();
    const pending = base.pendingRoomInteraction;
    if (pending?.kind !== "recruitment") throw new Error("sin reclutamiento");
    const facing = (characterId: string, stored: number): RunState => ({
      ...base,
      inventory: Array.from({ length: stored }, (_, index) => inventoryCard("potato", `potato-${index}`)),
      pendingRoomInteraction: { ...pending, characterId, nodeId: "start" },
    });
    const spears = (run: RunState) => resolveRoomInteraction(run, { kind: "betray" }).run.inventory.filter((card) => card.definitionId === "sergal_spear");
    expect(new Set(spears(facing("hero", 0)).map((card) => card.instanceId)).size).toBe(4);
    expect(spears(facing("hero", 95))).toHaveLength(4);
    expect(spears(facing("hero", 96))).toHaveLength(0);
    expect(resolveRoomInteraction(facing("ally", 0), { kind: "betray" }).run.inventory).toHaveLength(0);
  });

  it("traicionar a un personaje retrasa al jefe, cuesta cordura y el personaje no vuelve a aparecer", () => {
    const run = { ...runInRecruitment(), bossPursuitRounds: 30 };
    const betrayed = resolveRoomInteraction(run, { kind: "betray" });
    expect(betrayed.succeeded).toBe(true);
    expect(betrayed.run.bossPursuitRounds).toBe(21);
    expect(betrayed.run.party[0].sanity.current).toBe(run.party[0].sanity.current - 1);
    expect(betrayed.run.betrayedCharacterIds).toEqual(["ally"]);
    expect(betrayed.run.pendingRoomInteraction).toMatchObject({ nodeId: null });
    expect(resolveRoomInteraction(betrayed.run, { kind: "betray" }).succeeded).toBe(false);

    for (let seed = 1; ; seed += 1) {
      const fresh = createInitialRun(seed);
      const prisoner = fresh.dungeon.floors[0].layers[0].find((candidate) => candidate.event === "prisons_prisoner");
      if (!prisoner) continue;
      expect(enterRoom({ ...fresh, betrayedCharacterIds: ["ally"] }, prisoner.id).pendingRoomInteraction).toEqual({ roomId: prisoner.id, kind: "empty" });
      break;
    }
  });
});

describe("consumibles y límites de inventario", () => {
  it("expone solo cartas consumibles de recuperación, no ataques ni equipo", () => {
    const run: RunState = {
      ...createInitialRun(22),
      inventory: [inventoryCard("potato"), inventoryCard("dagger"), inventoryCard("short_sword")],
    };

    expect(getExplorationConsumables(run).map((card) => card.definitionId)).toEqual(["potato"]);
  });

  it("consume una provisión y recupera hasta el máximo actual", () => {
    const run: RunState = {
      ...createInitialRun(23),
      inventory: [inventoryCard("stew")],
      party: createInitialRun(23).party.map((member) => ({
        ...member,
        hunger: { current: 8, max: 10 },
      })),
    };

    const result = useExplorationConsumable(run, "inventory-stew", run.party[0].id);

    expect(result.succeeded).toBe(true);
    expect(result.run.party[0].hunger).toEqual({ current: 10, max: 10 });
    expect(result.run.inventory).toHaveLength(0);
  });

  it("rechaza consumir una carta si el objetivo no obtiene ningún beneficio", () => {
    const run: RunState = {
      ...createInitialRun(24),
      inventory: [inventoryCard("potato")],
    };
    const result = useExplorationConsumable(run, "inventory-potato", run.party[0].id);

    expect(result.succeeded).toBe(false);
    expect(result.run).toBe(run);
    expect(result.run.inventory).toHaveLength(1);
  });

  it("rechaza cartas ajenas, objetivos caídos y uso durante combate o interacción pendiente", () => {
    const base = createInitialRun(25);
    const run: RunState = { ...base, inventory: [inventoryCard("bandage")] };
    const fallenRun: RunState = {
      ...run,
      party: run.party.map((member) => ({ ...member, alive: false })),
    };
    const combatRun: RunState = { ...run, status: "combat" };
    const interactionRun: RunState = {
      ...run,
      pendingRoomInteraction: { roomId: "room", kind: "empty" },
    };

    expect(useExplorationConsumable(run, "not-in-inventory", run.party[0].id).succeeded).toBe(false);
    expect(useExplorationConsumable(fallenRun, "inventory-bandage", fallenRun.party[0].id).succeeded).toBe(false);
    expect(useExplorationConsumable(combatRun, "inventory-bandage", combatRun.party[0].id).succeeded).toBe(false);
    expect(useExplorationConsumable(interactionRun, "inventory-bandage", interactionRun.party[0].id).succeeded).toBe(false);
  });

  it("rechaza equipar cuando el mazo alcanza 15 cartas y respeta el máximo de copias de equipo", () => {
    const initial = createInitialRun(26);
    const equipmentRun: RunState = {
      ...initial,
      inventory: [inventoryCard("potato", "potato-inventory"), inventoryCard("short_sword", "sword-inventory")],
    };
    const fullDeckRun: RunState = {
      ...equipmentRun,
      party: equipmentRun.party.map((member) => ({
        ...member,
        deck: [...member.deck, ...Array.from({ length: 5 }, (_, index) => inventoryCard("potato", `extra-${index}`))],
      })),
    };

    expect(getInventoryEquipError(fullDeckRun, "potato-inventory", fullDeckRun.party[0].id)).toContain("15 cartas");
    expect(getInventoryEquipError(equipmentRun, "sword-inventory", equipmentRun.party[0].id)).toContain("3 copias");
    expect(getInventoryEquipError(equipmentRun, "missing-card", equipmentRun.party[0].id)).not.toBeNull();
  });
});

describe("círculos rituales", () => {
  const SEEDS = Array.from({ length: 40 }, (_, index) => index + 1);
  const openCircle = (seed = 7) => enterDebugRoom(createInitialRun(seed), "prisons_corridor", "ritual_circle");
  const getChoices = (run: RunState) => run.pendingRoomInteraction?.kind === "ritual" ? run.pendingRoomInteraction.choices : [];

  it("ofrece dos hechizos distintos de su lista, los mismos con la misma semilla", () => {
    for (const seed of SEEDS) {
      const choices = getChoices(openCircle(seed));
      expect(new Set(choices).size).toBe(2);
      for (const id of choices) expect(RITUAL_SPELLS).toContain(id);
    }
    expect(getChoices(openCircle())).toEqual(getChoices(openCircle()));
    expect(new Set(DEEP_RITUAL_SPELLS).size).toBe(DEEP_RITUAL_SPELLS.length);
  });

  it("uno paga 3 de cordura y el grupo recibe todas las copias", () => {
    const run = openCircle();
    const [itemId] = getChoices(run);
    const payer = run.party[0];
    const { run: after, succeeded } = resolveRoomInteraction(run, { kind: "ritual", itemId, characterId: payer.id });
    expect(succeeded).toBe(true);
    expect(after.party[0].sanity.current).toBe(payer.sanity.current - 3);
    expect(after.inventory.map((card) => card.definitionId)).toEqual(Array(EQUIPMENT_COPY_LIMITS[itemId]).fill(itemId));
    expect(after.pendingRoomInteraction).toBeNull();
  });

  it("rechaza un hechizo que no ofrece y a quien no puede pagar", () => {
    const run = openCircle();
    const characterId = run.party[0].id;
    expect(resolveRoomInteraction(run, { kind: "ritual", itemId: "inflict_wounds", characterId })).toMatchObject({ succeeded: false, run });
    const poor = { ...run, party: run.party.map((member) => ({ ...member, sanity: { ...member.sanity, current: 2 } })) };
    expect(resolveRoomInteraction(poor, { kind: "ritual", itemId: getChoices(run)[0], characterId })).toMatchObject({ succeeded: false, run: poor });
  });
});

describe("Tomo olvidado", () => {
  const openTome = (seed = 7) => enterDebugRoom(createInitialRun(seed), "prisons_corridor", "forgotten_tome");
  const getSkill = (run: RunState) => run.pendingRoomInteraction?.kind === "tome" ? run.pendingRoomInteraction.itemId : "";

  it("enseña una habilidad al azar de la lista", () => {
    const skills = new Set(Array.from({ length: 200 }, (_, index) => getSkill(openTome(index + 1))));
    expect([...skills].sort()).toEqual([...TOME_SKILLS].sort());
  });

  it("solo pierde cordura quien la aprende, y las copias van a su mazo", () => {
    const opened = openTome();
    const run = { ...opened, party: [...opened.party, createCharacterState("ally", "Luis", [])] };
    const skill = getSkill(run);
    const { run: after, succeeded } = resolveRoomInteraction(run, { kind: "read_tome", characterId: "ally" });
    expect(succeeded).toBe(true);
    expect(after.party.map((member, index) => run.party[index].sanity.current - member.sanity.current)).toEqual([0, 1]);
    expect(after.party[1].deck.map((card) => card.definitionId)).toEqual(Array(EQUIPMENT_COPY_LIMITS[skill]).fill(skill));
    expect(after.inventory).toEqual(run.inventory);
  });

  it("lo que no cabe en el mazo llega desactivado, y si ya la sabía va al inventario", () => {
    const opened = openTome();
    const run = { ...opened, party: [createCharacterState("hero", "Ana", Array(15).fill("potato"))] };
    const { run: after } = resolveRoomInteraction(run, { kind: "read_tome", characterId: "hero" });
    expect(after.party[0].deck).toHaveLength(15);
    expect(after.party[0].inactive?.map((card) => card.definitionId)).toEqual(Array(EQUIPMENT_COPY_LIMITS[getSkill(run)]).fill(getSkill(run)));
    expect(after.inventory).toEqual([]);
    const { run: again } = resolveRoomInteraction({ ...after, pendingRoomInteraction: run.pendingRoomInteraction }, { kind: "read_tome", characterId: "hero" });
    expect(again.inventory).toHaveLength(EQUIPMENT_COPY_LIMITS[getSkill(run)]);
  });

  it("sin cordura no se puede leer", () => {
    const opened = openTome();
    const run = { ...opened, party: opened.party.map((member) => ({ ...member, sanity: { ...member.sanity, current: 0 } })) };
    expect(resolveRoomInteraction(run, { kind: "read_tome", characterId: run.party[0].id })).toMatchObject({ succeeded: false, run });
  });
});

describe("compañeros tras el combate", () => {
  it("el Gólem se va sin contar como baja y el Zombi se queda, sin poder llevar cartas", () => {
    const run = createInitialRun(7);
    const golem = { ...createCharacterState("golem", "Gólem", []), companion: "blood_golem" as const, alive: false };
    const zombie = { ...createCharacterState("zombie", "Zombi", []), companion: "zombie" as const };
    const after = finishRoomCombat({ ...run, inventory: [inventoryCard("shield")] }, "victory", [...run.party, golem, zombie], run.seed);
    expect(after.party.map((member) => member.id)).toEqual([run.party[0].id, "zombie"]);
    expect(after.deathCount).toBe(0);
    expect(getInventoryEquipError(after, "inventory-shield", "zombie")).not.toBeNull();
  });
});

describe("copias desactivadas y cartas permanentes", () => {
  afterEach(() => { TUNING.deck.toggleCopies = false; });
  const set = (definitionId: string, count: number, key = "a") => Array.from({ length: count }, (_, index) => inventoryCard(definitionId, `${definitionId}-${key}${index}`));
  const runWith = (inventory: CardInstance[], deck: string[] = []): RunState => ({ ...createInitialRun(7), inventory, party: [createCharacterState("hero", "Ana", deck), createCharacterState("ally", "Luis", [])] });
  const names = (cards: readonly CardInstance[] = []) => cards.map((card) => card.definitionId);

  it("el equipo viaja con todas sus copias, y las que no caben llegan desactivadas", () => {
    const run = moveCards(runWith(set("shield", 4), Array(13).fill("potato")), ["shield-a0"], "hero");
    expect(run.inventory).toEqual([]);
    expect(run.party[0].deck).toHaveLength(15);
    expect(run.party[0].drawPile).toHaveLength(15);
    expect(names(run.party[0].inactive)).toEqual(["shield", "shield"]);
    const back = moveCards(run, ["shield-a0"], "inventory");
    expect(names(back.inventory)).toEqual(Array(4).fill("shield"));
    expect(back.party[0].inactive).toEqual([]);
  });

  it("de varios juegos iguales solo se mueve uno, y no se acepta un segundo", () => {
    const run = moveCards(runWith([...set("shield", 4), ...set("shield", 4, "b")]), ["shield-a0"], "hero");
    expect(run.inventory).toHaveLength(4);
    expect(getCardMoveError(run, [run.inventory[0].instanceId], "hero")).toContain("4 copias");
    expect(moveCards(run, [run.inventory[0].instanceId], "ally").party[1].deck).toHaveLength(4);
  });

  it("sin la opción de activarlas a mano, se activan solas al quedar sitio", () => {
    const run = moveCards(runWith(set("shield", 4), Array(13).fill("potato")), ["shield-a0"], "hero");
    expect(toggleCard(run, "hero", "shield-a0")).toBe(run);
    const lighter = moveCards(run, [run.party[0].deck[0].instanceId], "inventory");
    expect(lighter.party[0].deck).toHaveLength(15);
    expect(names(lighter.party[0].inactive)).toEqual(["shield"]);
    // También tras un combate en el que se han gastado cartas.
    const [hero, ally] = run.party;
    const spent = { ...hero, deck: hero.deck.slice(2), drawPile: hero.deck.slice(2) };
    const after = finishRoomCombat(run, "victory", [spent, ally], run.seed);
    expect(after.party[0].deck).toHaveLength(15);
    expect(after.party[0].inactive).toEqual([]);
  });

  it("desactivar una copia libera sitio en el mazo; activarla lo necesita", () => {
    TUNING.deck.toggleCopies = true;
    const run = runWith(set("potato", 1), [...Array(3).fill("short_sword"), ...Array(12).fill("beer")]);
    expect(getCardMoveError(run, ["potato-a0"], "hero")).toContain("15 cartas");
    const swordId = run.party[0].deck[0].instanceId;
    const lighter = toggleCard(run, "hero", swordId);
    expect(lighter.party[0].deck).toHaveLength(14);
    expect(lighter.party[0].drawPile.map((card) => card.instanceId)).not.toContain(swordId);
    const fed = moveCards(lighter, ["potato-a0"], "hero");
    expect(fed.party[0].deck).toHaveLength(15);
    expect(getCardToggleError(fed, "hero", swordId)).toContain("15 cartas");
    expect(toggleCard(fed, "hero", swordId)).toBe(fed);
    expect(toggleCard(lighter, "hero", swordId).party[0]).toMatchObject({ inactive: [] });
    expect(toggleCard(run, "hero", run.party[0].deck[3].instanceId)).toBe(run);
  });

  it("un hechizo o una habilidad en un mazo no se puede mover ni quemar, aunque esté desactivado", () => {
    TUNING.deck.toggleCopies = true;
    const stored = runWith([...set("fire_bolt", 3), ...set("sprint", 2)]);
    expect(getSacrificeCandidates(stored)).toHaveLength(5);
    const learned = moveCards(moveCards(stored, ["fire_bolt-a0"], "hero"), ["sprint-a0"], "hero");
    const off = toggleCard(learned, "hero", "fire_bolt-a0");
    for (const run of [learned, off]) for (const target of ["inventory", "ally"]) for (const id of ["fire_bolt-a0", "sprint-a0"]) {
      expect(getCardMoveError(run, [id], target)).toContain("no se puede quitar");
      expect(moveCards(run, [id], target)).toBe(run);
    }
    expect(names(off.party[0].inactive)).toEqual(["fire_bolt"]);
    expect(getSacrificeCandidates(off)).toEqual([]);
  });

  it("las copias desactivadas cuentan para el límite y para las armas exclusivas", () => {
    TUNING.deck.toggleCopies = true;
    const run = runWith([...set("spear", 4)], ["long_sword"]);
    const off = toggleCard(run, "hero", run.party[0].deck[0].instanceId);
    expect(off.party[0].deck).toEqual([]);
    expect(getCardMoveError(off, ["spear-a0"], "hero")).toContain("Lanza");
  });
});

describe("accesorios en la exploración", () => {
  const wear = (...ids: string[]) => {
    const initial = createInitialRun(7);
    const run = { ...initial, inventory: ids.map((id) => inventoryCard(id, id)) };
    return ids.slice(0, 2).reduce((current, id) => moveCards(current, [id], run.party[0].id), run);
  };

  it("ocupan dos huecos fuera del mazo, sin repetir, y no los llevan los compañeros", () => {
    const run = wear("glasses", "greaves", "bracers");
    const hero = run.party[0];
    expect(hero.accessories?.map((card) => card.definitionId)).toEqual(["glasses", "greaves"]);
    expect(hero.deck).toHaveLength(10);
    expect(hero.health).toEqual({ current: 15, max: 17 });
    expect(getCardMoveError(run, ["bracers"], hero.id)).toContain("2 accesorios");
    const swapped = moveCards(run, ["greaves"], "inventory");
    expect(swapped.party[0].health).toEqual({ current: 15, max: 15 });
    expect(getCardMoveError({ ...swapped, inventory: [inventoryCard("glasses", "other")] }, ["other"], hero.id)).toContain("máximo 1");
    expect(getCardMoveError({ ...swapped, party: [{ ...hero, accessories: [], companion: "zombie" }] }, ["bracers"], hero.id)).toContain("no puede llevar");
  });

  it("la Penitencia no se puede quitar ni quemar, y su dueño no paga rituales", () => {
    const run = wear("penance_armor");
    expect(getCardMoveError(run, ["penance_armor"], "inventory")).toContain("no se puede quitar");
    expect(getSacrificeCandidates(run).map((card) => card.definitionId)).not.toContain("penance_armor");
    expect(getRitualPayers(run)).toEqual([]);
  });

  it("la Piedra de mago evita el desgaste de cordura y el Talismán, la huida", () => {
    const losses = (run: RunState) => run.party[0].sanity.current - enterRoom(run, getAvailableRoomIds(run)[0]).party[0].sanity.current;
    const seeds = Array.from({ length: 30 }, (_, index) => ((index + 1) * 123456789) >>> 0);
    const withSeed = (run: RunState, seed: number): RunState => ({ ...run, seed });
    expect(new Set(seeds.map((seed) => losses(withSeed(createInitialRun(7), seed))))).toEqual(new Set([0, 1]));
    expect(new Set(seeds.map((seed) => losses(withSeed(wear("mage_stone"), seed))))).toEqual(new Set([0]));
    const panicked = (run: RunState): RunState => ({ ...run, party: run.party.map((member) => ({ ...member, sanity: { ...member.sanity, current: 0 }, sanityZeroRooms: 2 })) });
    const enter = (run: RunState) => enterRoom(panicked(run), getAvailableRoomIds(run)[0]);
    expect(enter(createInitialRun(7)).fledCount).toBe(1);
    expect(enter(wear("observer_talisman"))).toMatchObject({ fledCount: 0, party: [{ sanityZeroRooms: 0 }] });
  });
});
