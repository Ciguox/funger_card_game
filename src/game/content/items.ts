import type { ConsumableId } from "../model/types";

export const CONSUMABLE_IDS: readonly ConsumableId[] = [
  "beer",
  "wine",
  "whisky",
  "potato",
  "meat",
  "stew",
  "bandage",
  "dagger",
];

export const PANTRY_CHOICES: readonly ConsumableId[] = ["potato", "meat", "stew"];
export const PANTRY_DRINK_CHOICES: readonly ConsumableId[] = ["beer", "wine", "whisky"];
export const PANTRY_REMEDY_CHOICES: readonly ConsumableId[] = ["antidote", "green_herb", "water"];
/** Objetos que cada despensa da además de su cantidad escalada por piso. */
export const PANTRY_EXTRA_ITEMS = 1;

export const EQUIPMENT_COPY_LIMITS: Readonly<Record<string, number>> = {
  short_sword: 3,
  basic_block: 3,
  long_sword: 4,
  shield: 4,
};

/** Límites del grupo y de las cartas. Los textos de la interfaz también los leen de aquí. */
export const MAX_PARTY_SIZE = 4;
export const MAX_DECK_SIZE = 15;
export const MAX_INVENTORY_SIZE = 99;
