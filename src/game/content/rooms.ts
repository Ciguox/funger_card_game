import { getEventEffect } from "./events";
import type { EventId, RegionId, RoomDefinition, RoomType } from "../model/types";

/**
 * Secciones de cada región y los eventos que pueden traer. El orden de las secciones y de sus eventos es el del sorteo
 * ponderado: cambiarlo altera los mapas de cada semilla. Los nombres están en `rooms` de i18n/es.ts.
 * Pesos provisionales. Cómo añadir una sección: docs/tecnico/arquitectura.md.
 */
export const ROOM_DEFINITIONS: Record<RoomType, RoomDefinition> = {
  // Prisiones: mismas probabilidades que las siete salas anteriores.
  prisons_corridor: {
    type: "prisons_corridor", weight: 35, icon: "🚪", regions: ["prisons"],
    events: [{ event: "prisons_zombies", weight: 50 }, { event: "nothing", weight: 10 }, { event: "whispers", weight: 5 }, { event: "stash", weight: 5 }, { event: "altar", weight: 5 }, { event: "chest", weight: 15 }, { event: "ritual_circle", weight: 10 }, { event: "forgotten_tome", weight: 10 }],
  },
  prisons_cell: {
    type: "prisons_cell", weight: 40, icon: "⛓️", regions: ["prisons"],
    events: [{ event: "prisons_guards", weight: 20 }, { event: "prisons_dagger", weight: 10 }, { event: "prisons_prisoner", weight: 10 }, { event: "prisons_doll", weight: 5 }],
  },
  prisons_pantry: { type: "prisons_pantry", weight: 15, icon: "🥔", regions: ["prisons"], events: [{ event: "prisons_pantry", weight: 1 }] },
  prisons_armory: {
    type: "prisons_armory", weight: 10, icon: "🛡️", regions: ["prisons"],
    events: [{ event: "armory_equipment", weight: 50 }, { event: "armory_guards", weight: 30 }, { event: "armory_hidden", weight: 20 }],
  },

  // Espesura.
  thicket_clearing: {
    type: "thicket_clearing", weight: 60, icon: "🌳", regions: ["thicket"],
    events: [{ event: "thicket_bushes", weight: 30 }, { event: "thicket_hunter", weight: 15 }, { event: "thicket_lake", weight: 30 }, { event: "thicket_beasts", weight: 10 }],
  },
  thicket_trail: {
    type: "thicket_trail", weight: 40, icon: "🍃", regions: ["thicket"],
    events: [{ event: "nothing", weight: 45 }, { event: "thicket_beasts", weight: 45 }, { event: "thicket_green_herb", weight: 10 }, { event: "altar", weight: 5 }, { event: "chest", weight: 15 }, { event: "ritual_circle", weight: 10 }, { event: "forgotten_tome", weight: 10 }],
  },

  // Cavernas.
  caverns_grotto: {
    type: "caverns_grotto", weight: 35, icon: "🕳️", regions: ["caverns"],
    events: [{ event: "caverns_urns", weight: 40 }, { event: "whispers", weight: 30 }, { event: "stash", weight: 30 }, { event: "altar", weight: 10 }, { event: "chest", weight: 15 }, { event: "ritual_circle", weight: 10 }, { event: "forgotten_tome", weight: 10 }],
  },
  caverns_corridor: {
    type: "caverns_corridor", weight: 45, icon: "🚪", regions: ["caverns"],
    events: [{ event: "caverns_creatures", weight: 80 }, { event: "nothing", weight: 20 }],
  },
  caverns_cavity: {
    type: "caverns_cavity", weight: 20, icon: "🪨", regions: ["caverns"],
    events: [{ event: "caverns_dweller", weight: 70 }, { event: "caverns_creatures", weight: 30 }],
  },

  // Minas.
  mines_gallery: {
    type: "mines_gallery", weight: 60, icon: "⛏️", regions: ["mines"],
    events: [{ event: "mines_monsters", weight: 60 }, { event: "whispers", weight: 20 }, { event: "stash", weight: 20 }, { event: "altar", weight: 10 }, { event: "chest", weight: 15 }, { event: "mines_blue_sin", weight: 10 }, { event: "deep_ritual_circle", weight: 10 }, { event: "forgotten_tome", weight: 10 }, { event: "soul_stone", weight: 10 }],
  },
  mines_quarters: {
    type: "mines_quarters", weight: 40, icon: "🛏️", regions: ["mines"],
    events: [{ event: "mines_knight", weight: 25 }, { event: "mines_rations", weight: 50 }, { event: "mines_monsters", weight: 25 }],
  },

  // Laboratorio.
  laboratory_rooms: {
    type: "laboratory_rooms", weight: 55, icon: "🧪", regions: ["laboratory"],
    events: [{ event: "laboratory_supplies", weight: 35 }, { event: "laboratory_doctor", weight: 15 }, { event: "stash", weight: 25 }, { event: "laboratory_experiments", weight: 25 }, { event: "altar", weight: 10 }, { event: "laboratory_chest", weight: 15 }, { event: "deep_ritual_circle", weight: 10 }, { event: "forgotten_tome", weight: 10 }, { event: "soul_stone", weight: 10 }],
  },
  laboratory_corridor: {
    type: "laboratory_corridor", weight: 45, icon: "🚪", regions: ["laboratory"],
    events: [{ event: "laboratory_experiments", weight: 75 }, { event: "whispers", weight: 25 }],
  },

  // El núcleo.
  core_chamber: {
    type: "core_chamber", weight: 45, icon: "🔆", regions: ["core"],
    events: [{ event: "core_offerings", weight: 35 }, { event: "core_hero", weight: 15 }, { event: "whispers", weight: 20 }, { event: "stash", weight: 15 }, { event: "core_guardians", weight: 15 }, { event: "altar", weight: 10 }, { event: "chest", weight: 15 }, { event: "core_miasma", weight: 10 }, { event: "deep_ritual_circle", weight: 10 }, { event: "forgotten_tome", weight: 10 }, { event: "soul_stone", weight: 10 }],
  },
  core_descent: {
    type: "core_descent", weight: 55, icon: "🔥", regions: ["core"],
    events: [{ event: "core_guardians", weight: 70 }, { event: "whispers", weight: 15 }, { event: "stash", weight: 15 }],
  },

  stairs: { type: "stairs", weight: 0, icon: "🪜", regions: ["prisons", "thicket", "caverns", "mines", "laboratory", "core"], events: [{ event: "descent", weight: 1 }] },
};

const ROOMS = Object.values(ROOM_DEFINITIONS);

/** Secciones que se sortean en una región, en el orden del catálogo. */
export function getRegionRooms(region: RegionId): RoomDefinition[] {
  return ROOMS.filter((room) => room.weight > 0 && room.regions.includes(region));
}

export function isCombatEvent(event: EventId): boolean {
  return getEventEffect(event).kind === "combat";
}

export function isFoodEvent(event: EventId): boolean {
  return getEventEffect(event).kind === "food";
}
