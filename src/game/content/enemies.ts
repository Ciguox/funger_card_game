import type { CombatSetupEnemy } from "../model/types";

export interface EnemyDefinition {
  id: string;
  name: string;
  parts: CombatSetupEnemy["parts"];
}

export const ENEMY_DEFINITIONS: Record<string, EnemyDefinition> = {
  zombie: {
    id: "zombie",
    name: "Zombi",
    parts: { head: 1, torso: 6, legs: 3 },
  },
  guard: {
    id: "guard",
    name: "Guardia",
    parts: { head: 5, torso: 40, legs: 10 },
  },
};
