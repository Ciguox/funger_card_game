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
    parts: { head: 15, torso: 120, legs: 30 },
    actions: [
      { action: "slash", weight: 33 },
      { action: "smash", weight: 33 },
      { action: "bribe", weight: 33 },
      { action: "hesitate", weight: 1 },
    ],
    rageAction: "wrath",
  },
};

export const PURSUER_BOSS_ID = "pursuer_boss";

export function getEnemyDefinition(definitionId: string): EnemyDefinition {
  const definition = ENEMY_DEFINITIONS[definitionId];
  if (!definition) throw new Error(t.errors.missingEnemyDefinition(definitionId));
  return definition;
}
