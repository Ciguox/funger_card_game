import type { ConsumableId } from "../model/types";

/** Consumibles que puede ofrecer un alijo. */
export const STASH_CHOICES: readonly ConsumableId[] = [
  "beer",
  "wine",
  "whisky",
  "potato",
  "meat",
  "stew",
  "bandage",
  "dagger",
  "antidote",
  "green_herb",
];

export const PANTRY_CHOICES: readonly ConsumableId[] = ["potato", "meat", "stew"];
export const PANTRY_DRINK_CHOICES: readonly ConsumableId[] = ["beer", "wine", "whisky"];
/** El Agua no está: solo se encuentra en la Espesura (docs/diseno/cartas-y-equipo.md). */
export const PANTRY_REMEDY_CHOICES: readonly ConsumableId[] = ["antidote", "green_herb"];
/** Objetos que cada despensa da además de su cantidad escalada por piso. */
export const PANTRY_EXTRA_ITEMS = 1;

export const EQUIPMENT_COPY_LIMITS: Readonly<Record<string, number>> = {
  short_sword: 3,
  basic_block: 3,
  long_sword: 4,
  shield: 4,
  spear: 4,
  iron_mace: 4,
  short_bow: 3,
  scimitar: 2,
  butcher_knife: 3,
  morning_star: 2,
  bone_shears: 2,
  axe: 2,
  shark_teeth: 1,
  ritual_spear: 4,
  war_scythe: 3,
  claymore: 2,
  eastern_sword: 2,
  blue_sin: 1,
  skeletal_arm: 2,
  crude_sword: 3,
  sergal_spear: 4,
  miasma: 1,
};

/** Copias que se reciben al encontrar una carta: las de equipo llegan con todas las que admite un mazo. */
export function getFoundCopies(definitionId: string): number {
  return EQUIPMENT_COPY_LIMITS[definitionId] ?? 1;
}

/** Armas que puede ofrecer cualquier cofre. Las que faltan tienen su propio sitio (content/events.ts y characters.ts). */
export const CHEST_WEAPONS: readonly string[] = [
  "spear",
  "iron_mace",
  "short_bow",
  "scimitar",
  "butcher_knife",
  "morning_star",
  "bone_shears",
  "axe",
  "shark_teeth",
  "ritual_spear",
  "war_scythe",
  "eastern_sword",
  "skeletal_arm",
  "crude_sword",
];

/** Límites del grupo y de las cartas. Los textos de la interfaz también los leen de aquí. */
export const MAX_PARTY_SIZE = 4;
export const MAX_DECK_SIZE = 15;
export const MAX_INVENTORY_SIZE = 99;
