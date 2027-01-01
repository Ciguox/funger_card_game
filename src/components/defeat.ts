import { getEnemyDefinition } from "../game/content/enemies";
import type { RunDefeat } from "../game/model/types";
import { t } from "../i18n";

/** Cómo terminó una partida perdida: «En combate contra Zombi». */
export function describeDefeat(defeat: RunDefeat): string {
  const enemies = defeat.enemyIds.map((id) => getEnemyDefinition(id).name);
  return enemies.length > 0 ? t.history.causeAgainst(t.history.causes[defeat.cause], enemies.join(", ")) : t.history.causes[defeat.cause];
}
