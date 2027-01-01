import type { Difficulty, RunState, RunSummary } from "../model/types";
import {
  abandonRun, createInitialRun, enterRoom, finishRoomCombat, getAvailableRoomIds, getBossEncounter, getBossRoomEncounter, getBossRoundLimit, getEnemyHealthMultiplier, getRoom, getRoomEncounter,
  reachBoss, setRunDifficulty,
} from "../run/run";
import { summarizeRun } from "../run/summary";
import { playCombat } from "./combatBot";
import { chooseRoom, manageCards, resolveInteraction } from "./explorationBot";

export interface CombatRecord {
  /** Ficha del encuentro; todos sus enemigos son iguales. El jefe de su sala también es un encuentro. */
  enemyId: string;
  floor: number;
  rounds: number;
  /** Vida que perdió el grupo, por quien la causó. */
  damage: Record<string, number>;
  deaths: number;
}

/** Una partida del bot: el mismo resumen que guarda el historial más lo que solo interesa para el balance. */
export interface BalanceRun {
  summary: RunSummary;
  combats: CombatRecord[];
  cardsPlayed: number;
  sacrifices: number;
  /** Cómo se encontró al jefe: alcanzó al grupo o esperaba en su sala. */
  boss: "ambush" | "room" | null;
  /** Integrantes vivos al llegar a la sala del jefe. */
  partyAtBoss: number | null;
  stalled: boolean;
}

/** Juega una partida completa con las mismas funciones del motor que usa la interfaz. La misma semilla da siempre la misma partida. */
export function playRun(seed: number, difficulty: Difficulty): BalanceRun {
  let run: RunState = setRunDifficulty(createInitialRun(seed), difficulty);
  const result: Omit<BalanceRun, "summary"> = { combats: [], cardsPlayed: 0, sacrifices: 0, boss: null, partyAtBoss: null, stalled: false };

  while (run.status !== "victory" && run.status !== "defeat") {
    if (run.status === "combat" || run.status === "boss_combat" || run.status === "boss_ambush") {
      run = fight(run, result);
      continue;
    }
    const resolved = resolveInteraction(run);
    result.sacrifices += resolved.actions.filter((action) => action.kind === "sacrifice").length;
    if (resolved.run.status === "boss_ambush") {
      run = resolved.run;
      continue;
    }
    run = manageCards(resolved.run);
    if (getAvailableRoomIds(run).length > 0) {
      run = enterRoom(run, chooseRoom(run));
      continue;
    }
    run = reachBoss(run);
    if (run.status !== "boss_combat") throw new Error(`La partida ${seed} se queda sin salida en ${run.currentRoomId}`);
    result.boss = "room";
    result.partyAtBoss = run.party.length;
  }
  return { summary: summarizeRun(run), ...result };
}

function fight(run: RunState, result: Omit<BalanceRun, "summary">): RunState {
  const room = getRoom(run, run.currentRoomId)!;
  const ambushed = run.status === "boss_ambush";
  const isBossFight = ambushed || run.status === "boss_combat";
  const boss = getBossEncounter()[0];
  const encounter = isBossFight ? { enemies: ambushed ? getBossEncounter() : getBossRoomEncounter(), nextSeed: run.seed } : getRoomEncounter(room.event, room.floor, run.seed);
  const outcome = playCombat(run.party, encounter.enemies, encounter.nextSeed, isBossFight, run.inventory.length, {
    roundsElapsed: run.bossPursuitRounds,
    roundLimit: getBossRoundLimit(run.difficulty),
    boss,
  }, getEnemyHealthMultiplier(run.difficulty));
  const { state } = outcome;
  result.cardsPlayed += outcome.cardsPlayed;
  result.combats.push({
    enemyId: isBossFight ? boss.definitionId : encounter.enemies[0].definitionId,
    floor: room.floor,
    rounds: state.roundsCompleted,
    damage: outcome.damage,
    deaths: state.party.filter((member) => !member.alive).length,
  });
  if (ambushed || (state.bossArrived && !isBossFight)) result.boss = "ambush";
  const next = { ...run, inventory: [...run.inventory, ...outcome.stored] };
  if (outcome.stalled) {
    result.stalled = true;
    return abandonRun(next);
  }
  return finishRoomCombat(
    next,
    state.phase === "victory" ? "victory" : "defeat",
    state.party,
    state.seed,
    state.roundsCompleted,
    state.bossArrived && state.phase === "victory",
    state.enemies.filter((enemy) => !enemy.defeated).map((enemy) => enemy.definitionId),
  );
}
