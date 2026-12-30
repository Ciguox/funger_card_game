import type { RegionDefinition, RegionId } from "../model/types";

/**
 * Regiones de la mazmorra. Cada piso sortea una entre las activas; sus salas y enemigos salen de content/rooms.ts.
 * Cómo añadir una: docs/tecnico/arquitectura.md.
 */
export const REGION_DEFINITIONS: Record<RegionId, RegionDefinition> = {
  prisons: { id: "prisons", weight: 1, active: true },
  // Sin salas ni enemigos propios todavía (docs/diseno/mazmorra.md#regiones).
  thicket: { id: "thicket", weight: 1, active: false },
  caverns: { id: "caverns", weight: 1, active: false },
  mines: { id: "mines", weight: 1, active: false },
  laboratory: { id: "laboratory", weight: 1, active: false },
  core: { id: "core", weight: 1, active: false },
};

export const ACTIVE_REGIONS = Object.values(REGION_DEFINITIONS).filter((region) => region.active);
