import type { RoomType, WeightedEncounter } from "../model/types";

/**
 * Enemigos que pueden aparecer en cada tipo de sala de combate, con su peso relativo.
 * Cada encuentro elige un tipo de enemigo; la cantidad depende del piso (run.ts).
 * Una sala aparece aquí si y solo si es de combate.
 */
export const ROOM_ENCOUNTERS: Partial<Record<RoomType, WeightedEncounter[]>> = {
  hall_combat: [{ enemy: "zombie", weight: 1 }],
  cell_combat: [{ enemy: "guard", weight: 1 }],
};
