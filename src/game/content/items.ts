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
  cloth_tunic: 3,
  cloth_wraps: 4,
  leather_helmet: 2,
  leather_armor: 3,
  trench_coat: 2,
  iron_shield: 3,
  mail_hood: 2,
  steel_helmet: 1,
  steel_armor: 2,
  soul_eater_necklace: 2,
  glasses: 1,
  bracers: 1,
  greaves: 1,
  still_blood_ring: 1,
  thorn_ring: 1,
  wrath_ring: 1,
  mage_stone: 1,
  observer_talisman: 1,
  stone_crown: 1,
  penance_armor: 1,
  salmonsnake_soul: 1,
  crowmauler_soul: 1,
  shakespeare_soul: 1,
  black_witch_soul: 1,
  strange_doll: 1,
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
  fire_bolt: 3,
  dark_orb: 2,
  inflict_wounds: 1,
  summon_elemental: 1,
  necromancy: 1,
  pheromones: 2,
  loving_whispers: 1,
  healing_whispers: 1,
  call_swarm: 3,
  call_crows: 1,
  call_plague: 1,
  defensive_stance: 2,
  quick_attack: 1,
  counterattack: 2,
  low_kick: 1,
  devour: 2,
  war_cry: 1,
  marksmanship: 2,
  steal: 1,
  on_guard: 1,
  sprint: 2,
};

/** Copias que se reciben al encontrar una carta: las de equipo llegan con todas las que admite un mazo. */
export function getFoundCopies(definitionId: string): number {
  return EQUIPMENT_COPY_LIMITS[definitionId] ?? 1;
}

/** Lo que puede haber en la Armería. Las demás protecciones salen en el botín (content/enemies.ts). */
export const ARMORY_EQUIPMENT: readonly string[] = ["long_sword", "shield", "cloth_tunic", "cloth_wraps", "leather_helmet", "leather_armor"];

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

/** Accesorios que puede haber en cualquier cofre, junto a las armas. */
export const CHEST_ACCESSORIES: readonly string[] = ["glasses", "bracers", "greaves", "still_blood_ring", "thorn_ring", "wrath_ring", "mage_stone", "observer_talisman", "stone_crown", "penance_armor"];

/** Almas de la Piedra de alma. */
export const SOULS: readonly string[] = ["salmonsnake_soul", "crowmauler_soul", "shakespeare_soul", "black_witch_soul"];

/** Hechizos de los círculos rituales. Los profundos, desde el tercer piso, los ofrecen todos. */
export const RITUAL_SPELLS: readonly string[] = ["fire_bolt", "dark_orb", "necromancy", "pheromones", "loving_whispers", "call_swarm"];
export const DEEP_RITUAL_SPELLS: readonly string[] = [...RITUAL_SPELLS, "inflict_wounds", "summon_elemental", "healing_whispers", "call_crows", "call_plague"];

/** Habilidades del Tomo olvidado. */
export const TOME_SKILLS: readonly string[] = ["defensive_stance", "quick_attack", "counterattack", "low_kick", "devour", "war_cry", "marksmanship", "steal", "on_guard", "sprint"];

const PERMANENT_CARDS = new Set([...DEEP_RITUAL_SPELLS, ...TOME_SKILLS, "penance_armor"]);

/** Si quien la recibe ya no puede quitársela: los hechizos, las habilidades y la Armadura de la penitencia. */
export function isPermanent(definitionId: string): boolean {
  return PERMANENT_CARDS.has(definitionId);
}

export function isEquipment(definitionId: string): boolean {
  return definitionId in EQUIPMENT_COPY_LIMITS;
}

/** Límites del grupo y de las cartas. Los textos de la interfaz también los leen de aquí. */
export const MAX_PARTY_SIZE = 4;
export const MAX_DECK_SIZE = 15;
/** Huecos de cada integrante para accesorios y almas. */
export const MAX_ACCESSORIES = 2;
export const MAX_INVENTORY_SIZE = 99;
