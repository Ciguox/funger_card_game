import { describe, expect, it } from "vitest";
import { generateDungeon } from "../generation/map";
import { ENEMY_DEFINITIONS } from "./enemies";
import { ACTIVE_REGIONS, REGION_DEFINITIONS } from "./regions";
import { getRegionRooms, isCombatRoom, ROOM_DEFINITIONS } from "./rooms";

describe("catálogo de salas y regiones", () => {
  it("cada región activa tiene salas de combate y de comida, y enemigos para cada sala de combate", () => {
    for (const region of ACTIVE_REGIONS) {
      const rooms = getRegionRooms(region.id);
      expect(rooms.some((room) => isCombatRoom(room.type))).toBe(true);
      expect(rooms.some((room) => room.givesFood)).toBe(true);
      for (const room of rooms.filter((candidate) => isCombatRoom(candidate.type))) {
        const pool = room.encounters?.[region.id] ?? [];
        expect(pool.length, `${room.type} en ${region.id}`).toBeGreaterThan(0);
        for (const { enemy } of pool) expect(ENEMY_DEFINITIONS[enemy]).toBeDefined();
      }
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
