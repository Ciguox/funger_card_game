import type { CombatSetupEnemy, WeightedLootEntry } from "../model/types";
import { t } from "../../i18n";

export interface EnemyDefinition {
  id: string;
  name: string;
  parts: CombatSetupEnemy["parts"];
  lootPool?: WeightedLootEntry[];
}

export const ENEMY_DEFINITIONS: Record<string, EnemyDefinition> = {
  zombie: {
    id: "zombie",
    name: t.enemies.zombie,
    parts: { head: 1, torso: 6, legs: 3 },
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
    parts: { head: 5, torso: 40, legs: 10 },
    lootPool: [
      { definitionId: "bandage", weight: 3 },
      { definitionId: "wine", weight: 2 },
      { definitionId: "stew", weight: 2 },
      { definitionId: "dagger", weight: 1 },
    ],
  },
};
