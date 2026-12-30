import { describe, expect, it } from "vitest";
import { generateDungeon } from "../generation/map";
import { ENEMY_DEFINITIONS } from "./enemies";
import { ACTIVE_REGIONS, REGION_DEFINITIONS } from "./regions";
import { getRegionRooms, isCombatEvent, isFoodEvent, ROOM_DEFINITIONS } from "./rooms";
import { CHARACTER_DEFINITIONS } from "./characters";
import { EVENT_DEFINITIONS, getEventEffect } from "./events";

describe("catálogo de secciones, eventos y regiones", () => {
  it("cada región activa tiene combate con enemigos y comida", () => {
    for (const region of ACTIVE_REGIONS) {
      const events = getRegionRooms(region.id).flatMap((room) => room.events.map(({ event }) => event));
      expect(events.some(isCombatEvent), region.id).toBe(true);
      expect(events.some(isFoodEvent), region.id).toBe(true);
      for (const event of events.filter(isCombatEvent)) {
        const effect = getEventEffect(event);
        const pool = effect.kind === "combat" ? effect.encounters : [];
        expect(pool.length, `${event} en ${region.id}`).toBeGreaterThan(0);
        for (const { enemy } of pool) expect(ENEMY_DEFINITIONS[enemy]).toBeDefined();
      }
    }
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
    expect([...ROOM_DEFINITIONS.stairs.regions].sort()).toEqual(Object.keys(REGION_DEFINITIONS).sort());
  });

  it("cada piso guarda su región y solo salen regiones activas", () => {
    const active = new Set(ACTIVE_REGIONS.map((region) => region.id));
    for (let seed = 1; seed <= 50; seed += 1) {
      for (const floor of generateDungeon(seed).dungeon.floors) {
        expect(active.has(floor.region)).toBe(true);
        for (const room of floor.layers.flat()) expect(ROOM_DEFINITIONS[room.type].regions).toContain(floor.region);
      }
    }
  });
});
