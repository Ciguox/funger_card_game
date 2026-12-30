import { describe, expect, it } from "vitest";
import { generateDungeon } from "../generation/map";
import type { CardInstance, RunState } from "../model/types";
import {
  createInitialRun,
  enterRoom,
  finishRoomCombat,
  getAvailableRoomIds,
  getBossRoundLimit,
  getExplorationConsumables,
  getInventoryEquipError,
  getRecruitmentCost,
  getRoomEncounter,
  useExplorationConsumable,
} from "./run";

function inventoryCard(definitionId: string, instanceId = `inventory-${definitionId}`): CardInstance {
  return { instanceId, definitionId, ownerId: "inventory" };
}

describe("generación y avance de partida", () => {
  it("genera un mapa reproducible de tres pisos dentro de los límites de diseño", () => {
    const first = generateDungeon(2026);
    const second = generateDungeon(2026);

    expect(first).toEqual(second);
    expect(first.dungeon.floors).toHaveLength(3);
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

  it("aplica hambre y cordura cada dos salas", () => {
    let run = createInitialRun(771);
    const firstRoomId = getAvailableRoomIds(run)[0];
    run = enterRoom(run, firstRoomId);
    if (run.status === "combat") run = finishRoomCombat(run, "victory", run.party, run.seed);
    if (run.pendingRoomInteraction) run = { ...run, pendingRoomInteraction: null };

    const secondRoomId = getAvailableRoomIds(run)[0];
    run = enterRoom(run, secondRoomId);

    expect(run.roomsEntered).toBe(2);
    expect(run.party[0].hunger.current).toBe(9);
    expect(run.party[0].sanity.current).toBe(9);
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
        const encounter = getRoomEncounter("hall_combat", floor, seed);
        expect(encounter.enemies.length).toBeGreaterThanOrEqual(1);
        expect(encounter.enemies.length).toBeLessThanOrEqual(floor + 1);
        expect(getRoomEncounter("hall_combat", floor, seed)).toEqual(encounter);
      }
    }
  });

  it("configura los límites de rondas del jefe por dificultad", () => {
    expect(getBossRoundLimit("easy")).toBe(120);
    expect(getBossRoundLimit("medium")).toBe(60);
    expect(getBossRoundLimit("hard")).toBe(40);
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
