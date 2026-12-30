import { CONSUMABLE_IDS, PANTRY_CHOICES, PANTRY_DRINK_CHOICES, PANTRY_EXTRA_ITEMS, PANTRY_REMEDY_CHOICES } from "./items";
import type { EventDefinition, EventId } from "../model/types";

const PANTRY_POOL = [...PANTRY_CHOICES, ...PANTRY_DRINK_CHOICES, ...PANTRY_REMEDY_CHOICES];
const ZOMBIES = [{ enemy: "zombie", weight: 1 }];
const GUARDS = [{ enemy: "guard", weight: 1 }];

/**
 * Catálogo de eventos. Cada uno usa una clase reutilizable (combate, comida, objetos, reclutamiento, susurros o nada)
 * con sus propios parámetros; sus textos están en `events` de i18n/es.ts. Las secciones los reparten en content/rooms.ts.
 * Fuera de Prisiones, los zombis y guardias son provisionales hasta definir los enemigos de cada región.
 */
export const EVENT_DEFINITIONS: Record<EventId, EventDefinition> = {
  // Comunes a varias regiones.
  nothing: { id: "nothing", icon: "🚪", effect: { kind: "nothing" } },
  whispers: { id: "whispers", icon: "👂", effect: { kind: "whispers" } },
  stash: { id: "stash", icon: "🎒", effect: { kind: "item", pool: [...CONSUMABLE_IDS], offered: 2 } },
  descent: { id: "descent", icon: "🪜", effect: { kind: "nothing" } },
  // Retrasa al jefe a cambio de cartas (docs/diseno/jefe.md). Valores provisionales.
  altar: { id: "altar", icon: "🕯️", effect: { kind: "altar", maxCards: 3, cardDelay: 3, equipmentDelay: 6 } },

  // Prisiones.
  prisons_zombies: { id: "prisons_zombies", icon: "⚔️", effect: { kind: "combat", encounters: ZOMBIES } },
  prisons_guards: { id: "prisons_guards", icon: "⛓️", effect: { kind: "combat", encounters: GUARDS } },
  prisons_dagger: { id: "prisons_dagger", icon: "🔪", effect: { kind: "item", pool: ["dagger"], offered: 1 } },
  prisons_prisoner: { id: "prisons_prisoner", icon: "🧍", effect: { kind: "recruit", characters: ["ally"] } },
  prisons_pantry: { id: "prisons_pantry", icon: "🥔", effect: { kind: "food", pool: PANTRY_POOL, extra: PANTRY_EXTRA_ITEMS } },
  armory_equipment: { id: "armory_equipment", icon: "🛡️", effect: { kind: "item", pool: ["long_sword", "shield"], offered: 2 } },
  armory_guards: { id: "armory_guards", icon: "⚔️", effect: { kind: "combat", encounters: GUARDS, reward: "armory_reward" } },
  armory_reward: { id: "armory_reward", icon: "🛡️", effect: { kind: "item", pool: ["long_sword", "shield"], offered: 1 } },
  armory_hidden: { id: "armory_hidden", icon: "🧍", effect: { kind: "recruit", characters: ["ally"] } },

  // Espesura. Los monstruos están por definir.
  thicket_beasts: { id: "thicket_beasts", icon: "🐺", effect: { kind: "combat", encounters: ZOMBIES } },
  thicket_bushes: { id: "thicket_bushes", icon: "🫐", effect: { kind: "food", pool: [...PANTRY_CHOICES], extra: 0 } },
  thicket_hunter: { id: "thicket_hunter", icon: "🏹", effect: { kind: "recruit", characters: ["hunter"] } },
  thicket_lake: { id: "thicket_lake", icon: "💧", effect: { kind: "food", pool: ["water", "water", ...PANTRY_CHOICES], extra: 0 } },
  thicket_green_herb: { id: "thicket_green_herb", icon: "🌿", effect: { kind: "item", pool: ["green_herb"], offered: 1 } },

  // Cavernas. Los monstruos y el personaje de la Cavidad están por definir.
  caverns_creatures: { id: "caverns_creatures", icon: "🦇", effect: { kind: "combat", encounters: ZOMBIES } },
  caverns_urns: { id: "caverns_urns", icon: "⚱️", effect: { kind: "food", pool: PANTRY_POOL, extra: PANTRY_EXTRA_ITEMS } },
  caverns_dweller: { id: "caverns_dweller", icon: "🧍", effect: { kind: "recruit", characters: ["ally"] } },

  // Minas. Los monstruos, también los que atacan al Caballero, están por definir.
  mines_monsters: { id: "mines_monsters", icon: "⛏️", effect: { kind: "combat", encounters: ZOMBIES } },
  mines_knight: { id: "mines_knight", icon: "🛡️", effect: { kind: "combat", encounters: GUARDS, reward: "mines_knight_joins" } },
  mines_knight_joins: { id: "mines_knight_joins", icon: "🛡️", effect: { kind: "recruit", characters: ["knight"] } },
  mines_rations: { id: "mines_rations", icon: "🥫", effect: { kind: "food", pool: [...PANTRY_CHOICES], extra: PANTRY_EXTRA_ITEMS } },

  // Laboratorio. Los monstruos están por definir.
  laboratory_experiments: { id: "laboratory_experiments", icon: "🧪", effect: { kind: "combat", encounters: ZOMBIES } },
  laboratory_doctor: { id: "laboratory_doctor", icon: "🩺", effect: { kind: "recruit", characters: ["doctor"] } },
  laboratory_supplies: { id: "laboratory_supplies", icon: "💊", effect: { kind: "item", pool: [...PANTRY_REMEDY_CHOICES, "bandage"], offered: 2 } },

  // El núcleo. Los monstruos están por definir.
  core_guardians: { id: "core_guardians", icon: "🔥", effect: { kind: "combat", encounters: GUARDS } },
  core_hero: { id: "core_hero", icon: "⭐", effect: { kind: "recruit", characters: ["hero"] } },
  core_offerings: { id: "core_offerings", icon: "🕯️", effect: { kind: "food", pool: PANTRY_POOL, extra: 0 } },
};

export function getEventEffect(id: EventId) {
  return EVENT_DEFINITIONS[id].effect;
}
