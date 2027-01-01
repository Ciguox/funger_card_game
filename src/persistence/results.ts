import { CHARACTER_DEFINITIONS } from "../game/content/characters";
import { ENEMY_DEFINITIONS } from "../game/content/enemies";
import { EVENT_DEFINITIONS } from "../game/content/events";
import { ROOM_DEFINITIONS } from "../game/content/rooms";
import type { RunSummary } from "../game/model/types";
import { t } from "../i18n";
import { createStore } from "./store";

/** Partidas que se conservan; al pasar de aquí se olvidan las más antiguas. */
const MAX_RESULTS = 200;

export interface RunResult extends RunSummary {
  id: string;
  /** Fecha ISO en la que terminó. */
  finishedAt: string;
  /** Tiempo de juego con la página a la vista. */
  durationMs: number;
}

/** De la más reciente a la más antigua. Se descartan las que no se pueden leer, sin perder las demás. */
const store = createStore<RunResult[]>("funger.results.v1", "progress", (stored) => Array.isArray(stored) ? stored.filter(isReadable) : []);

export const getResults = store.get;
export const reloadResults = store.reload;
export const useResults = store.use;

export function recordResult(summary: RunSummary, durationMs: number): void {
  const now = new Date();
  const result: RunResult = { ...summary, id: `${now.getTime()}-${summary.seed}`, finishedAt: now.toISOString(), durationMs: Math.round(durationMs) };
  store.set([result, ...store.get()].slice(0, MAX_RESULTS));
}

/** Contiene lo que enseña el historial y todo lo que nombra sigue en el catálogo. */
function isReadable(value: unknown): value is RunResult {
  try {
    const result = value as RunResult;
    return typeof result.id === "string"
      && !Number.isNaN(Date.parse(result.finishedAt))
      && [result.durationMs, result.score, result.seed, result.bossRounds, result.bossRoundLimit, result.deaths, result.fled].every(Number.isFinite)
      && ["easy", "medium", "hard"].includes(result.difficulty)
      && typeof result.victory === "boolean"
      && (result.defeat === null || (result.defeat.cause in t.history.causes && result.defeat.enemyIds.every((id) => id in ENEMY_DEFINITIONS)))
      && result.regions.every((region) => region in t.regions)
      && result.route.every((room) => room.type in ROOM_DEFINITIONS && room.event in EVENT_DEFINITIONS && room.floor in result.regions)
      && [...result.recruitedIds, ...result.betrayedIds].every((id) => id in CHARACTER_DEFINITIONS);
  } catch {
    return false;
  }
}
