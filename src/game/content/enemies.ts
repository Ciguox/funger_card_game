import type { EnemyDefinition } from "../model/types";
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
    ],
  },
  // Provisional: copia las acciones del guardia con la vida triplicada hasta definir su ficha (docs/diseno/jefe.md).
  // Sin botín: derrotarlo da la victoria.
  pursuer_boss: {
    id: "pursuer_boss",
    name: t.enemies.pursuerBoss,
    category: "pursuer",
    // El Coloso: un autómata gigante poseído por la corrupción del Núcleo (docs/diseno/jefe.md). Valores provisionales.
    parts: { head: 20, torso: 150, legs: 40 },
    actions: [
      { action: "stomp", weight: 30 },
      { action: "discharge", weight: 20 },
      { action: "corrupt_flame", weight: 20 },
      { action: "hydraulic_claw", weight: 15 },
      { action: "corruption_whisper", weight: 14 },
      { action: "system_fault", weight: 1 },
    ],
    rageAction: "overload",
    rageOnPartLoss: true,
  },
  // Los dos pilares de la sala del jefe: al romperse, la Purga daña el torso del Coloso, lo confunde y lo enfurece.
  containment_pillar: {
    id: "containment_pillar",
    name: t.enemies.containmentPillar,
    category: "structure",
    parts: { head: 0, torso: 25, legs: 0 },
    actions: [],
    structure: true,
    onDefeat: { enemy: "pursuer_boss", part: "torso", damage: 40, condition: "confused", enrages: true },
  },
};

export const CONTAINMENT_PILLAR_ID = "containment_pillar";

/** Enemigos con entrada en el bestiario: todos menos las estructuras. */
export const BESTIARY_ENEMY_IDS = Object.values(ENEMY_DEFINITIONS).filter((enemy) => !enemy.structure).map((enemy) => enemy.id);

export const PURSUER_BOSS_ID = "pursuer_boss";

export function getEnemyDefinition(definitionId: string): EnemyDefinition {
  const definition = ENEMY_DEFINITIONS[definitionId];
  if (!definition) throw new Error(t.errors.missingEnemyDefinition(definitionId));
  return definition;
}
