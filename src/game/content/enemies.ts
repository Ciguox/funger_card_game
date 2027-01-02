import type { BodyPartName, EnemyDefinition } from "../model/types";
import { t } from "../../i18n";

export type { EnemyDefinition };

/**
 * Fichas de enemigo. Para añadir uno: crea su ficha aquí, su nombre en i18n (enemies) y,
 * si usa acciones nuevas, añádelas a enemyActions.ts. Después inclúyelo en los encuentros de una sala (rooms.ts).
 */
export const ENEMY_DEFINITIONS: Record<string, EnemyDefinition> = {
  zombie: {
    id: "zombie",
    name: t.enemies.zombie,
    category: "undead",
    icon: "🧟",
    parts: { head: 1, torso: 6, legs: 3 },
    actions: [
      { action: "zombie_attack", weight: 33 },
      { action: "lament", weight: 33 },
      { action: "tear", weight: 33 },
      { action: "hesitate", weight: 1 },
    ],
    lootPool: [
      { definitionId: "meat", weight: 4 },
      { definitionId: "potato", weight: 3 },
      { definitionId: "beer", weight: 2 },
      { definitionId: "bandage", weight: 1 },
    ],
  },
  guard: {
    id: "guard",
    name: t.enemies.guard,
    category: "human",
    icon: "💂",
    parts: { head: 5, torso: 40, legs: 10 },
    actions: [
      { action: "slash", weight: 33 },
      { action: "smash", weight: 33 },
      { action: "bribe", weight: 33 },
      { action: "hesitate", weight: 1 },
    ],
    rageAction: "wrath",
    lootPool: [
      { definitionId: "bandage", weight: 3 },
      { definitionId: "wine", weight: 2 },
      { definitionId: "stew", weight: 2 },
      { definitionId: "dagger", weight: 1 },
      { definitionId: "long_sword", weight: 1 },
      { definitionId: "shield", weight: 1 },
      { definitionId: "leather_helmet", weight: 1 },
    ],
  },
  // Prisiones (docs/diseno/enemigos.md). Valores provisionales.
  hound: {
    id: "hound",
    name: t.enemies.hound,
    category: "beast",
    icon: "🐕",
    parts: { head: 2, torso: 8, legs: 4 },
    actions: [
      { action: "hound_bite", weight: 33 },
      { action: "hound_snap", weight: 33 },
      { action: "hound_howl", weight: 33 },
      { action: "hesitate", weight: 1 },
    ],
    lootPool: [
      { definitionId: "meat", weight: 5 },
      { definitionId: "bandage", weight: 2 },
    ],
  },
  medusa: {
    id: "medusa",
    name: t.enemies.medusa,
    category: "monster",
    icon: "🐍",
    parts: { head: 3, torso: 14, legs: 6 },
    actions: [
      { action: "snake_lash", weight: 33 },
      { action: "stone_gaze", weight: 33 },
      { action: "hiss", weight: 33 },
      { action: "hesitate", weight: 1 },
    ],
    lootPool: [
      { definitionId: "antidote", weight: 3 },
      { definitionId: "wine", weight: 1 },
    ],
  },
  sergeant: {
    id: "sergeant",
    name: t.enemies.sergeant,
    category: "human",
    icon: "🎖️",
    parts: { head: 6, torso: 45, legs: 12 },
    actions: [
      { action: "thrust", weight: 33 },
      { action: "command_shout", weight: 33 },
      { action: "smash", weight: 33 },
      { action: "hesitate", weight: 1 },
    ],
    rageAction: "wrath",
    rageOnPartLoss: true,
    lootPool: [
      { definitionId: "wine", weight: 2 },
      { definitionId: "stew", weight: 2 },
      { definitionId: "long_sword", weight: 2 },
      { definitionId: "shield", weight: 2 },
      { definitionId: "dagger", weight: 1 },
      { definitionId: "leather_armor", weight: 1 },
      { definitionId: "mail_hood", weight: 1 },
    ],
  },
  priest: {
    id: "priest",
    name: t.enemies.priest,
    category: "cultist",
    icon: "🕯️",
    parts: { head: 3, torso: 20, legs: 6 },
    actions: [
      { action: "prayer", weight: 33 },
      { action: "anathema", weight: 33 },
      { action: "censer", weight: 33 },
      { action: "hesitate", weight: 1 },
    ],
    lootPool: [
      { definitionId: "wine", weight: 3 },
      { definitionId: "whisky", weight: 2 },
      { definitionId: "bandage", weight: 1 },
      { definitionId: "cloth_tunic", weight: 1 },
    ],
  },
  // Cavernas.
  bat: {
    id: "bat",
    name: t.enemies.bat,
    category: "beast",
    icon: "🦇",
    parts: { head: 1, torso: 3, legs: 2 },
    actions: [
      { action: "vampire_bite", weight: 33 },
      { action: "screech", weight: 33 },
      { action: "dive", weight: 33 },
      { action: "hesitate", weight: 1 },
    ],
    lootPool: [
      { definitionId: "meat", weight: 3 },
    ],
  },
  mother_bat: {
    id: "mother_bat",
    name: t.enemies.motherBat,
    category: "beast",
    icon: "🦇",
    parts: { head: 4, torso: 22, legs: 8 },
    actions: [
      { action: "colony_call", weight: 33 },
      { action: "great_vampire_bite", weight: 33 },
      { action: "deafening_screech", weight: 33 },
      { action: "hesitate", weight: 1 },
    ],
    lootPool: [
      { definitionId: "meat", weight: 4 },
      { definitionId: "green_herb", weight: 1 },
    ],
  },
  wolf: {
    id: "wolf",
    name: t.enemies.wolf,
    category: "beast",
    icon: "🐺",
    parts: { head: 2, torso: 12, legs: 5 },
    actions: [
      { action: "wolf_bite", weight: 33 },
      { action: "wolf_tear", weight: 33 },
      { action: "pack_howl", weight: 33 },
      { action: "hesitate", weight: 1 },
    ],
    rageAction: "feral_snap",
    rageOnPartLoss: true,
    lootPool: [
      { definitionId: "meat", weight: 5 },
      { definitionId: "bandage", weight: 1 },
    ],
  },
  // Espesura.
  owl_cultist: {
    id: "owl_cultist",
    name: t.enemies.owlCultist,
    category: "cultist",
    icon: "🦉",
    parts: { head: 3, torso: 16, legs: 6 },
    actions: [
      { action: "ritual_sickle", weight: 33 },
      { action: "night_gaze", weight: 33 },
      { action: "chant", weight: 33 },
      { action: "hesitate", weight: 1 },
    ],
    rageAction: "ecstasy",
    lootPool: [
      { definitionId: "potato", weight: 2 },
      { definitionId: "beer", weight: 2 },
      { definitionId: "green_herb", weight: 2 },
      { definitionId: "dagger", weight: 1 },
      { definitionId: "cloth_tunic", weight: 1 },
      { definitionId: "cloth_wraps", weight: 1 },
    ],
  },
  owl_leader: {
    id: "owl_leader",
    name: t.enemies.owlLeader,
    category: "cultist",
    icon: "🦉",
    parts: { head: 6, torso: 35, legs: 10 },
    actions: [
      { action: "command_shout", weight: 33 },
      { action: "ceremonial_sickle", weight: 33 },
      { action: "owl_vision", weight: 33 },
      { action: "hesitate", weight: 1 },
    ],
    rageAction: "leader_ecstasy",
    rageOnPartLoss: true,
    lootPool: [
      { definitionId: "whisky", weight: 2 },
      { definitionId: "stew", weight: 2 },
      { definitionId: "long_sword", weight: 2 },
      { definitionId: "green_herb", weight: 2 },
      { definitionId: "trench_coat", weight: 1 },
    ],
  },
  sprouted_guard: {
    id: "sprouted_guard",
    name: t.enemies.sproutedGuard,
    category: "monster",
    icon: "🌿",
    parts: { head: 5, torso: 40, legs: 12 },
    actions: [
      { action: "rooted_slash", weight: 33 },
      { action: "spores", weight: 33 },
      { action: "roots", weight: 33 },
      { action: "hesitate", weight: 1 },
    ],
    rageAction: "wrath",
    lootPool: [
      { definitionId: "green_herb", weight: 3 },
      { definitionId: "potato", weight: 2 },
      { definitionId: "antidote", weight: 2 },
      { definitionId: "shield", weight: 1 },
      { definitionId: "leather_armor", weight: 1 },
    ],
  },
  // Minas.
  shadow_stalker: {
    id: "shadow_stalker",
    name: t.enemies.shadowStalker,
    category: "monster",
    icon: "👁️",
    conditions: ["hidden"],
    parts: { head: 3, torso: 18, legs: 6 },
    actions: [
      { action: "shadow_meld", weight: 33 },
      { action: "dark_claw", weight: 33 },
      { action: "shadow_whisper", weight: 33 },
      { action: "hesitate", weight: 1 },
    ],
    lootPool: [
      { definitionId: "whisky", weight: 2 },
      { definitionId: "bandage", weight: 2 },
      { definitionId: "dagger", weight: 2 },
      { definitionId: "trench_coat", weight: 1 },
    ],
  },
  miner_specter: {
    id: "miner_specter",
    name: t.enemies.minerSpecter,
    category: "spirit",
    icon: "👻",
    parts: { head: 4, torso: 15, legs: 4 },
    actions: [
      { action: "pick_strike", weight: 33 },
      { action: "cave_in_lament", weight: 33 },
      { action: "icy_touch", weight: 33 },
      { action: "hesitate", weight: 1 },
    ],
    lootPool: [
      { definitionId: "whisky", weight: 2 },
      { definitionId: "potato", weight: 2 },
      { definitionId: "beer", weight: 2 },
    ],
  },
  cave_dweller: {
    id: "cave_dweller",
    name: t.enemies.caveDweller,
    category: "monster",
    icon: "🧌",
    parts: { head: 6, torso: 50, legs: 14 },
    actions: [
      { action: "club_smash", weight: 33 },
      { action: "dweller_stomp", weight: 33 },
      { action: "roar", weight: 33 },
      { action: "hesitate", weight: 1 },
    ],
    rageAction: "fury",
    rageOnPartLoss: true,
    lootPool: [
      { definitionId: "meat", weight: 4 },
      { definitionId: "stew", weight: 2 },
      { definitionId: "shield", weight: 1 },
      { definitionId: "long_sword", weight: 1 },
      { definitionId: "iron_shield", weight: 1 },
    ],
  },
  yellow_cultist: {
    id: "yellow_cultist",
    name: t.enemies.yellowCultist,
    category: "cultist",
    icon: "🟡",
    parts: { head: 4, torso: 22, legs: 7 },
    actions: [
      { action: "yellow_sign", weight: 33 },
      { action: "ceremonial_dagger", weight: 33 },
      { action: "yellow_flame", weight: 33 },
      { action: "hesitate", weight: 1 },
    ],
    lootPool: [
      { definitionId: "antidote", weight: 2 },
      { definitionId: "dagger", weight: 2 },
      { definitionId: "whisky", weight: 1 },
      { definitionId: "trench_coat", weight: 1 },
      { definitionId: "soul_eater_necklace", weight: 1 },
    ],
  },
  // Laboratorio.
  red_man: {
    id: "red_man",
    name: t.enemies.redMan,
    category: "experiment",
    icon: "🔴",
    parts: { head: 4, torso: 28, legs: 8 },
    actions: [
      { action: "red_punch", weight: 33 },
      { action: "burning_skin", weight: 33 },
      { action: "blinding_steam", weight: 33 },
      { action: "hesitate", weight: 1 },
    ],
    lootPool: [
      { definitionId: "bandage", weight: 2 },
      { definitionId: "antidote", weight: 1 },
    ],
  },
  lizard_man: {
    id: "lizard_man",
    name: t.enemies.lizardMan,
    category: "experiment",
    icon: "🦎",
    parts: { head: 4, torso: 30, legs: 10 },
    actions: [
      { action: "venom_bite", weight: 33 },
      { action: "tail_whip", weight: 33 },
      { action: "regenerate", weight: 33 },
      { action: "hesitate", weight: 1 },
    ],
    lootPool: [
      { definitionId: "meat", weight: 3 },
      { definitionId: "antidote", weight: 2 },
      { definitionId: "green_herb", weight: 2 },
    ],
  },
  bloody_zombie: {
    id: "bloody_zombie",
    name: t.enemies.bloodyZombie,
    category: "undead",
    icon: "🧟",
    parts: { head: 2, torso: 20, legs: 6 },
    actions: [
      { action: "brutal_tear", weight: 33 },
      { action: "blood_vomit", weight: 33 },
      { action: "lament", weight: 33 },
      { action: "hesitate", weight: 1 },
    ],
    lootPool: [
      { definitionId: "bandage", weight: 3 },
      { definitionId: "green_herb", weight: 2 },
      { definitionId: "meat", weight: 2 },
    ],
  },
  body_snatcher: {
    id: "body_snatcher",
    name: t.enemies.bodySnatcher,
    category: "human",
    icon: "🔪",
    parts: { head: 5, torso: 32, legs: 10 },
    actions: [
      { action: "scalpel", weight: 33 },
      { action: "extraction", weight: 33 },
      { action: "plunder", weight: 33 },
      { action: "hesitate", weight: 1 },
    ],
    rageAction: "butchery",
    lootPool: [
      { definitionId: "bandage", weight: 3 },
      { definitionId: "antidote", weight: 2 },
      { definitionId: "green_herb", weight: 2 },
      { definitionId: "dagger", weight: 2 },
      { definitionId: "leather_armor", weight: 1 },
    ],
  },
  // El núcleo.
  lord_of_flies: {
    id: "lord_of_flies",
    name: t.enemies.lordOfFlies,
    category: "monster",
    icon: "🪰",
    parts: { head: 6, torso: 45, legs: 12 },
    actions: [
      { action: "swarm", weight: 33 },
      { action: "infected_sting", weight: 33 },
      { action: "rot", weight: 33 },
      { action: "hesitate", weight: 1 },
    ],
    rageAction: "plague",
    rageOnPartLoss: true,
    lootPool: [
      { definitionId: "antidote", weight: 3 },
      { definitionId: "green_herb", weight: 2 },
      { definitionId: "whisky", weight: 2 },
      { definitionId: "soul_eater_necklace", weight: 1 },
    ],
  },
  in_vitro: {
    id: "in_vitro",
    name: t.enemies.inVitro,
    category: "experiment",
    icon: "🧫",
    parts: { head: 3, torso: 30, legs: 6 },
    actions: [
      { action: "psychic_pulse", weight: 33 },
      { action: "absorption", weight: 33 },
      { action: "mental_scream", weight: 33 },
      { action: "hesitate", weight: 1 },
    ],
    lootPool: [
      { definitionId: "antidote", weight: 2 },
    ],
  },
  embryo: {
    id: "embryo",
    name: t.enemies.embryo,
    category: "experiment",
    icon: "🥚",
    parts: { head: 2, torso: 12, legs: 3 },
    actions: [
      { action: "grow", weight: 33 },
      { action: "heartbeat", weight: 33 },
      { action: "tendril", weight: 33 },
      { action: "hesitate", weight: 1 },
    ],
    lootPool: [
      { definitionId: "meat", weight: 2 },
      { definitionId: "green_herb", weight: 2 },
    ],
  },
  guardian_prototype: {
    id: "guardian_prototype",
    name: t.enemies.guardianPrototype,
    category: "construct",
    icon: "⚙️",
    parts: { head: 8, torso: 60, legs: 16 },
    actions: [
      { action: "hydraulic_fist", weight: 33 },
      { action: "discharge", weight: 33 },
      { action: "overheat", weight: 33 },
      { action: "hesitate", weight: 1 },
    ],
    rageAction: "overload",
    rageOnPartLoss: true,
    lootPool: [
      { definitionId: "shield", weight: 2 },
      { definitionId: "long_sword", weight: 2 },
      { definitionId: "stew", weight: 2 },
      { definitionId: "steel_armor", weight: 1 },
      { definitionId: "iron_shield", weight: 1 },
    ],
  },
  white_angel: {
    id: "white_angel",
    name: t.enemies.whiteAngel,
    category: "spirit",
    icon: "👼",
    parts: { head: 8, torso: 55, legs: 14 },
    actions: [
      { action: "judgment", weight: 33 },
      { action: "radiance", weight: 33 },
      { action: "hymn", weight: 33 },
      { action: "hesitate", weight: 1 },
    ],
    rageAction: "divine_wrath",
    rageOnPartLoss: true,
    lootPool: [
      { definitionId: "whisky", weight: 2 },
      { definitionId: "wine", weight: 2 },
      { definitionId: "shield", weight: 1 },
      { definitionId: "steel_helmet", weight: 1 },
      { definitionId: "mail_hood", weight: 1 },
      { definitionId: "soul_eater_necklace", weight: 1 },
    ],
  },
  // El Coloso (docs/diseno/jefe.md): un cuerpo que no actúa y cuatro tentáculos que atacan por él. Valores provisionales.
  // Sin botín: derrotarlo da la victoria.
  pursuer_boss: {
    id: "pursuer_boss",
    name: t.enemies.pursuerBoss,
    category: "pursuer",
    icon: "🤖",
    parts: { head: 0, torso: 150, legs: 0 },
    actions: [],
    limbs: ["shock_tentacle", "burning_tentacle", "crushing_tentacle", "constricting_tentacle"],
  },
  // Los dos rápidos atacan desde la primera ronda; los dos lentos, desde la segunda.
  shock_tentacle: {
    id: "shock_tentacle",
    name: t.enemies.shockTentacle,
    category: "pursuer",
    icon: "⚡",
    parts: { head: 0, torso: 12, legs: 0 },
    actions: [{ action: "discharge", weight: 1 }],
    limb: { recharge: 1, initialRecharge: 0, regeneration: 2 },
  },
  burning_tentacle: {
    id: "burning_tentacle",
    name: t.enemies.burningTentacle,
    category: "pursuer",
    icon: "☄️",
    parts: { head: 0, torso: 12, legs: 0 },
    actions: [{ action: "corrupt_flame", weight: 1 }],
    limb: { recharge: 1, initialRecharge: 0, regeneration: 2 },
  },
  crushing_tentacle: {
    id: "crushing_tentacle",
    name: t.enemies.crushingTentacle,
    category: "pursuer",
    icon: "💥",
    parts: { head: 0, torso: 12, legs: 0 },
    actions: [{ action: "crush", weight: 1 }],
    limb: { recharge: 2, initialRecharge: 1, regeneration: 2 },
  },
  constricting_tentacle: {
    id: "constricting_tentacle",
    name: t.enemies.constrictingTentacle,
    category: "pursuer",
    icon: "🦴",
    parts: { head: 0, torso: 12, legs: 0 },
    actions: [{ action: "constriction", weight: 1 }],
    limb: { recharge: 2, initialRecharge: 1, regeneration: 2 },
  },
  // Los dos pilares de la sala del jefe: al romperse, la Purga daña el cuerpo del Coloso y le corta los tentáculos.
  containment_pillar: {
    id: "containment_pillar",
    name: t.enemies.containmentPillar,
    category: "structure",
    icon: "🏛️",
    parts: { head: 0, torso: 25, legs: 0 },
    actions: [],
    structure: true,
    onDefeat: { enemy: "pursuer_boss", part: "torso", damage: 40, cutsLimbs: true },
  },
};

export const CONTAINMENT_PILLAR_ID = "containment_pillar";

/** Enemigos con entrada en el bestiario: todos menos las estructuras y las extremidades, que salen en la de su dueño. */
export const BESTIARY_ENEMY_IDS = Object.values(ENEMY_DEFINITIONS).filter((enemy) => !enemy.structure && !enemy.limb).map((enemy) => enemy.id);

export const PURSUER_BOSS_ID = "pursuer_boss";

/** Nombre de una parte: las estructuras, las extremidades y el cuerpo que las lleva solo tienen una. */
export function getPartName(definition: EnemyDefinition, part: BodyPartName): string {
  if (definition.structure) return t.enemies.structurePart;
  if (definition.limb) return definition.name;
  return definition.limbs ? t.enemies.limbedBody : t.bodyParts[part];
}

export function getEnemyDefinition(definitionId: string): EnemyDefinition {
  const definition = ENEMY_DEFINITIONS[definitionId];
  if (!definition) throw new Error(t.errors.missingEnemyDefinition(definitionId));
  return definition;
}
