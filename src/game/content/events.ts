import { ARMORY_EQUIPMENT, CHEST_ACCESSORIES, CHEST_WEAPONS, PANTRY_CHOICES, PANTRY_DRINK_CHOICES, PANTRY_EXTRA_ITEMS, PANTRY_REMEDY_CHOICES, DEEP_RITUAL_SPELLS, RITUAL_SPELLS, SOULS, STASH_CHOICES, TOME_SKILLS } from "./items";
import type { EventDefinition, EventId } from "../model/types";

const PANTRY_POOL = [...PANTRY_CHOICES, ...PANTRY_DRINK_CHOICES, ...PANTRY_REMEDY_CHOICES];
// Enemigos de cada combate por región (docs/diseno/enemigos.md#encuentros). Pesos provisionales.
const PRISON_CORRIDOR = [{ enemy: "zombie", weight: 50 }, { enemy: "hound", weight: 30 }, { enemy: "medusa", weight: 20 }];
const PRISON_GUARDS = [{ enemy: "guard", weight: 50 }, { enemy: "sergeant", weight: 25 }, { enemy: "priest", weight: 25 }];
const CAVERN_CREATURES = [{ enemy: "bat", weight: 50 }, { enemy: "wolf", weight: 35 }, { enemy: "mother_bat", weight: 15 }];
const THICKET_BEASTS = [{ enemy: "owl_cultist", weight: 50 }, { enemy: "sprouted_guard", weight: 30 }, { enemy: "owl_leader", weight: 20 }];
const MINE_MONSTERS = [{ enemy: "shadow_stalker", weight: 30 }, { enemy: "miner_specter", weight: 30 }, { enemy: "cave_dweller", weight: 25 }, { enemy: "yellow_cultist", weight: 15 }];
const LAB_EXPERIMENTS = [{ enemy: "bloody_zombie", weight: 30 }, { enemy: "lizard_man", weight: 25 }, { enemy: "red_man", weight: 25 }, { enemy: "body_snatcher", weight: 20 }];
const CORE_GUARDIANS = [
  { enemy: "embryo", weight: 25 }, { enemy: "in_vitro", weight: 25 }, { enemy: "lord_of_flies", weight: 20 },
  { enemy: "guardian_prototype", weight: 20 }, { enemy: "white_angel", weight: 10 },
];

/**
 * Catálogo de eventos. Cada uno usa una clase reutilizable (combate, comida, objetos, reclutamiento, altar, círculo ritual, tomo, susurros o nada)
 * con sus propios parámetros; sus textos están en `events` de i18n/es.ts. Las secciones los reparten en content/rooms.ts.
 */
export const EVENT_DEFINITIONS: Record<EventId, EventDefinition> = {
  // Comunes a varias regiones.
  nothing: { id: "nothing", icon: "🚪", effect: { kind: "nothing" } },
  whispers: { id: "whispers", icon: "👂", effect: { kind: "whispers" } },
  stash: { id: "stash", icon: "🎒", effect: { kind: "item", pool: [...STASH_CHOICES] } },
  descent: { id: "descent", icon: "🪜", effect: { kind: "nothing" } },
  // Retrasa al jefe a cambio de cartas (docs/diseno/jefe.md). Sus valores están en content/tuning.ts.
  altar: { id: "altar", icon: "🕯️", effect: { kind: "altar" } },
  chest: { id: "chest", icon: "🧰", effect: { kind: "item", pool: [...CHEST_WEAPONS, ...CHEST_ACCESSORIES] } },
  // Hechizos a cambio de cordura (docs/diseno/mazmorra.md#círculos-rituales).
  ritual_circle: { id: "ritual_circle", icon: "🔯", effect: { kind: "ritual", pool: [...RITUAL_SPELLS], offered: 2 } },
  deep_ritual_circle: { id: "deep_ritual_circle", icon: "🔯", effect: { kind: "ritual", pool: [...DEEP_RITUAL_SPELLS], offered: 2 } },
  // Habilidades a cambio de la cordura de quien las aprende (docs/diseno/mazmorra.md#tomo-olvidado).
  forgotten_tome: { id: "forgotten_tome", icon: "📖", effect: { kind: "tome", pool: [...TOME_SKILLS] } },
  // Almas, solo en las regiones profundas (docs/diseno/mazmorra.md#piedra-de-alma).
  soul_stone: { id: "soul_stone", icon: "💠", effect: { kind: "item", pool: [...SOULS] } },

  // Prisiones.
  prisons_zombies: { id: "prisons_zombies", icon: "⚔️", effect: { kind: "combat", encounters: PRISON_CORRIDOR } },
  prisons_guards: { id: "prisons_guards", icon: "⛓️", effect: { kind: "combat", encounters: PRISON_GUARDS } },
  prisons_dagger: { id: "prisons_dagger", icon: "🔪", effect: { kind: "item", pool: ["dagger"] } },
  prisons_doll: { id: "prisons_doll", icon: "🧸", effect: { kind: "item", pool: ["strange_doll"] } },
  prisons_prisoner: { id: "prisons_prisoner", icon: "🧍", effect: { kind: "recruit", characters: ["ally"] } },
  prisons_pantry: { id: "prisons_pantry", icon: "🥔", effect: { kind: "food", pool: PANTRY_POOL, extra: PANTRY_EXTRA_ITEMS } },
  armory_equipment: { id: "armory_equipment", icon: "🛡️", effect: { kind: "item", pool: [...ARMORY_EQUIPMENT] } },
  armory_guards: { id: "armory_guards", icon: "⚔️", effect: { kind: "combat", encounters: PRISON_GUARDS, reward: "armory_reward" } },
  armory_reward: { id: "armory_reward", icon: "🛡️", effect: { kind: "item", pool: [...ARMORY_EQUIPMENT] } },
  armory_hidden: { id: "armory_hidden", icon: "🧍", effect: { kind: "recruit", characters: ["ally"] } },

  // Espesura.
  thicket_beasts: { id: "thicket_beasts", icon: "🐺", effect: { kind: "combat", encounters: THICKET_BEASTS } },
  thicket_bushes: { id: "thicket_bushes", icon: "🫐", effect: { kind: "food", pool: [...PANTRY_CHOICES], extra: 0 } },
  thicket_hunter: { id: "thicket_hunter", icon: "🏹", effect: { kind: "recruit", characters: ["hunter"] } },
  thicket_lake: { id: "thicket_lake", icon: "💧", effect: { kind: "food", pool: ["water", "water", ...PANTRY_CHOICES], extra: 0 } },
  thicket_green_herb: { id: "thicket_green_herb", icon: "🌿", effect: { kind: "item", pool: ["green_herb"] } },

  // Cavernas. El personaje de la Cavidad está por definir.
  caverns_creatures: { id: "caverns_creatures", icon: "🦇", effect: { kind: "combat", encounters: CAVERN_CREATURES } },
  caverns_urns: { id: "caverns_urns", icon: "⚱️", effect: { kind: "food", pool: PANTRY_POOL, extra: PANTRY_EXTRA_ITEMS } },
  caverns_dweller: { id: "caverns_dweller", icon: "🧍", effect: { kind: "recruit", characters: ["ally"] } },

  // Minas.
  mines_monsters: { id: "mines_monsters", icon: "⛏️", effect: { kind: "combat", encounters: MINE_MONSTERS } },
  mines_knight: { id: "mines_knight", icon: "🛡️", effect: { kind: "combat", encounters: MINE_MONSTERS, reward: "mines_knight_joins" } },
  mines_knight_joins: { id: "mines_knight_joins", icon: "🛡️", effect: { kind: "recruit", characters: ["knight"] } },
  mines_rations: { id: "mines_rations", icon: "🥫", effect: { kind: "food", pool: [...PANTRY_CHOICES], extra: PANTRY_EXTRA_ITEMS } },
  mines_blue_sin: { id: "mines_blue_sin", icon: "🔷", effect: { kind: "item", pool: ["blue_sin"] } },

  // Laboratorio.
  laboratory_experiments: { id: "laboratory_experiments", icon: "🧪", effect: { kind: "combat", encounters: LAB_EXPERIMENTS } },
  laboratory_doctor: { id: "laboratory_doctor", icon: "🩺", effect: { kind: "recruit", characters: ["doctor"] } },
  laboratory_supplies: { id: "laboratory_supplies", icon: "💊", effect: { kind: "item", pool: [...PANTRY_REMEDY_CHOICES, "bandage"] } },
  laboratory_chest: { id: "laboratory_chest", icon: "🧰", effect: { kind: "item", pool: [...CHEST_WEAPONS, "claymore", ...CHEST_ACCESSORIES] } },

  // El núcleo.
  core_guardians: { id: "core_guardians", icon: "🔥", effect: { kind: "combat", encounters: CORE_GUARDIANS } },
  core_hero: { id: "core_hero", icon: "⭐", effect: { kind: "recruit", characters: ["hero"] } },
  core_offerings: { id: "core_offerings", icon: "🕯️", effect: { kind: "food", pool: PANTRY_POOL, extra: 0 } },
  core_miasma: { id: "core_miasma", icon: "🌫️", effect: { kind: "item", pool: ["miasma"] } },
};

export function getEventEffect(id: EventId) {
  return EVENT_DEFINITIONS[id].effect;
}
