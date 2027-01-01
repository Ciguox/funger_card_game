import { CONTENT_VERSION } from "../content/version";
import type { RunState, RunSummary } from "../model/types";
import { getBossRoundLimit, getRoom } from "./run";
import { calculateScore } from "./score";

/** Resumen de una partida terminada para el historial y el análisis de balance. La duración no es una regla: la añade quien lo guarda. */
export function summarizeRun(run: RunState): RunSummary {
  const score = calculateScore(run);
  const visited = run.visitedRoomIds.flatMap((id) => {
    const room = getRoom(run, id);
    return room ? [room] : [];
  });
  const lastFloor = visited.reduce((deepest, room) => Math.max(deepest, room.floor), 0);
  return {
    contentVersion: CONTENT_VERSION,
    seed: run.dungeon.seed,
    difficulty: run.difficulty,
    victory: run.status === "victory",
    defeat: run.status === "defeat" ? run.defeat ?? null : null,
    score: score.total,
    scoreTerms: Object.fromEntries(score.terms.map((term) => [term.id, term.value])),
    bossRounds: run.bossPursuitRounds,
    bossRoundLimit: getBossRoundLimit(run.difficulty),
    regions: run.dungeon.floors.slice(0, lastFloor + 1).map((floor) => floor.region),
    route: visited.map(({ type, event, floor, layer }) => ({ type, event, floor, layer })),
    recruitedIds: run.recruitedCharacterIds,
    betrayedIds: run.betrayedCharacterIds,
    deaths: run.deathCount,
    fled: run.fledCount,
    debugUsed: run.debugUsed === true,
  };
}
