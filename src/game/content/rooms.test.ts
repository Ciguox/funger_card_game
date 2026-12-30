import { describe, expect, it } from "vitest";
import { generateDungeon } from "../generation/map";
import { ENEMY_DEFINITIONS } from "./enemies";
import { FLOOR_REGIONS } from "./regions";
import { getRegionRooms, isCombatEvent, isFoodEvent, ROOM_DEFINITIONS } from "./rooms";
import { CHARACTER_DEFINITIONS } from "./characters";
import { EVENT_DEFINITIONS, getEventEffect } from "./events";

const REGIONS = [...new Set(FLOOR_REGIONS.flat())];

describe("catálogo de secciones, eventos y regiones", () => {
  it("cada región tiene combate con enemigos y Prisiones, el primer piso, tiene comida", () => {
    for (const region of REGIONS) {
      const events = getRegionRooms(region).flatMap((room) => room.events.map(({ event }) => event));
      expect(events.some(isCombatEvent), region).toBe(true);
      for (const event of events.filter(isCombatEvent)) {
        const effect = getEventEffect(event);
        const pool = effect.kind === "combat" ? effect.encounters : [];
        expect(pool.length, `${event} en ${region}`).toBeGreaterThan(0);
        for (const { enemy } of pool) expect(ENEMY_DEFINITIONS[enemy]).toBeDefined();
      }
    }
    expect(getRegionRooms("prisons").some((room) => room.events.some(({ event }) => isFoodEvent(event)))).toBe(true);
  });

  it("los eventos de las secciones existen y sus personajes y recompensas también", () => {
    for (const room of Object.values(ROOM_DEFINITIONS)) {
      expect(room.events.length, room.type).toBeGreaterThan(0);
      for (const { event } of room.events) expect(EVENT_DEFINITIONS[event], event).toBeDefined();
    }
    for (const { id, effect } of Object.values(EVENT_DEFINITIONS)) {
      if (effect.kind === "recruit") for (const character of effect.characters) expect(CHARACTER_DEFINITIONS[character], id).toBeDefined();
      if (effect.kind === "combat" && effect.reward) expect(EVENT_DEFINITIONS[effect.reward], id).toBeDefined();
    }
  });

  it("las Escaleras existen en todas las regiones y no se sortean", () => {
    expect(ROOM_DEFINITIONS.stairs.weight).toBe(0);
    expect([...ROOM_DEFINITIONS.stairs.regions].sort()).toEqual([...REGIONS].sort());
  });

  it("cada piso sigue la progresión de regiones y la Espesura puede salir en el segundo y el tercero", () => {
    const seen = new Set<string>();
    for (let seed = 1; seed <= 50; seed += 1) {
      for (const floor of generateDungeon(seed).dungeon.floors) {
        expect(FLOOR_REGIONS[floor.index]).toContain(floor.region);
        seen.add(`${floor.index}:${floor.region}`);
        for (const room of floor.layers.flat()) expect(ROOM_DEFINITIONS[room.type].regions).toContain(floor.region);
      }
    }
    expect([...seen].sort()).toEqual(["0:prisons", "1:caverns", "1:thicket", "2:mines", "2:thicket", "3:laboratory", "4:core"]);
  });
});
