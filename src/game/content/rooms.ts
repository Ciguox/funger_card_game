import type { RegionId, RoomDefinition, RoomType } from "../model/types";

/**
 * Catálogo de salas. El orden importa: es el orden del sorteo ponderado, y cambiarlo altera los mapas de cada semilla.
 * Los textos de cada sala están en `rooms` de i18n/es.ts. Cómo añadir una: docs/tecnico/arquitectura.md.
 */
export const ROOM_DEFINITIONS: Record<RoomType, RoomDefinition> = {
  hall_combat: { type: "hall_combat", weight: 25, icon: "⚔️", routeIcon: "🚪", regions: ["prisons"], encounters: { prisons: [{ enemy: "zombie", weight: 1 }] } },
  hall_empty: { type: "hall_empty", weight: 15, icon: "🚪", routeIcon: "🚪", regions: ["prisons"] },
  pantry: { type: "pantry", weight: 15, icon: "🥔", routeIcon: "🥔", regions: ["prisons"], givesFood: true },
  cell_combat: { type: "cell_combat", weight: 25, icon: "⛓️", routeIcon: "⛓️", regions: ["prisons"], encounters: { prisons: [{ enemy: "guard", weight: 1 }] } },
  cell_dagger: { type: "cell_dagger", weight: 10, icon: "🔪", routeIcon: "⛓️", regions: ["prisons"] },
  recruitment: { type: "recruitment", weight: 10, icon: "🧍", routeIcon: "⛓️", regions: ["prisons"], avoidAdjacent: true },
  stairs: { type: "stairs", weight: 0, icon: "🪜", routeIcon: "🪜", regions: ["prisons", "thicket", "caverns", "mines", "laboratory", "core"] },
};

const ROOMS = Object.values(ROOM_DEFINITIONS);

/** Salas que se sortean en una región, en el orden del catálogo. */
export function getRegionRooms(region: RegionId): RoomDefinition[] {
  return ROOMS.filter((room) => room.weight > 0 && room.regions.includes(region));
}

export function isCombatRoom(type: RoomType): boolean {
  return ROOM_DEFINITIONS[type].encounters !== undefined;
}
