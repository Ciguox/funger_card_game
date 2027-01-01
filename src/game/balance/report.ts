import { getEnemyDefinition, PURSUER_BOSS_ID } from "../content/enemies";
import { CONTENT_VERSION } from "../content/version";
import type { Difficulty } from "../model/types";
import { playRun, type BalanceRun } from "./playRun";

/** Separa las semillas: con números seguidos, el generador daría primeras tiradas casi iguales. */
export function getRunSeed(firstSeed: number, index: number): number {
  return Math.imul(firstSeed + index, 2654435761) >>> 0 || 1;
}

/** Las mismas semillas en todas las dificultades, para que sus diferencias no se deban al mapa. */
export function playRuns(difficulty: Difficulty, count: number, firstSeed: number): BalanceRun[] {
  return Array.from({ length: count }, (_, index) => playRun(getRunSeed(firstSeed, index), difficulty));
}

/** Tanto por uno con el margen de error del 95% (Wilson), fiable también cerca de 0 y 1. */
export function getRate(successes: number, total: number): { rate: number; low: number; high: number } {
  if (total === 0) return { rate: 0, low: 0, high: 1 };
  const z = 1.96;
  const rate = successes / total;
  const scale = 1 + z ** 2 / total;
  const center = (rate + z ** 2 / (2 * total)) / scale;
  const margin = (z * Math.sqrt((rate * (1 - rate)) / total + z ** 2 / (4 * total ** 2))) / scale;
  return { rate, low: Math.max(0, center - margin), high: Math.min(1, center + margin) };
}

/** Valor por debajo del que queda esa parte de la lista, o null si está vacía. */
export function getQuantile(values: readonly number[], part: number): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.floor(part * sorted.length))];
}

export interface EnemyReport {
  enemyId: string;
  combats: number;
  rounds: number;
  /** Vida que pierde el grupo y muertos, de media por combate. */
  damage: number;
  deaths: number;
  /** Partidas que terminan contra él. */
  defeats: number;
}

/** Quién deja la partida perdida: el encuentro del último combate, o el jefe si había irrumpido en él. */
function getKiller(run: BalanceRun): string | null {
  const { defeat } = run.summary;
  if (!defeat || defeat.cause === "fled") return null;
  return defeat.enemyIds.includes(PURSUER_BOSS_ID) ? PURSUER_BOSS_ID : run.combats.at(-1)?.enemyId ?? null;
}

export function getEnemyReports(runs: readonly BalanceRun[]): EnemyReport[] {
  const combats = runs.flatMap((run) => run.combats);
  const killers = runs.map(getKiller);
  return [...new Set(combats.map((combat) => combat.enemyId))].map((enemyId) => {
    const own = combats.filter((combat) => combat.enemyId === enemyId);
    const mean = (getValue: (combat: (typeof own)[number]) => number) => own.reduce((sum, combat) => sum + getValue(combat), 0) / own.length;
    return {
      enemyId,
      combats: own.length,
      rounds: mean((combat) => combat.rounds),
      // Sin contar lo que quite el jefe si irrumpe.
      damage: mean((combat) => combat.damage[enemyId] ?? 0),
      deaths: mean((combat) => combat.deaths),
      defeats: killers.filter((killer) => killer === enemyId).length,
    };
  }).sort((a, b) => b.defeats - a.defeats);
}

const percent = (value: number) => `${(value * 100).toFixed(1)}%`;

function countBy(runs: readonly BalanceRun[], matches: (run: BalanceRun) => boolean): string {
  return percent(runs.length > 0 ? runs.filter(matches).length / runs.length : 0);
}

/** Mediana y, entre paréntesis, los valores que dejan fuera el 10% más bajo y el 10% más alto. */
function spread(values: readonly number[]): string {
  const [low, middle, high] = [0.1, 0.5, 0.9].map((part) => getQuantile(values, part));
  return middle === null ? "—" : `${middle} (${low}–${high})`;
}

function formatTable(rows: readonly (readonly string[])[]): string {
  const widths = rows[0].map((_, column) => Math.max(...rows.map((row) => row[column].length)));
  return rows.map((row) => row.map((cell, column) => column === 0 ? cell.padEnd(widths[0]) : cell.padStart(widths[column])).join("   ")).join("\n");
}

const DIFFICULTY_NAMES: Record<Difficulty, string> = { easy: "Fácil", medium: "Medio", hard: "Difícil" };
/** Objetivos de docs/estado.md. */
const TARGETS: Record<Difficulty, string> = { easy: "60%", medium: "30%", hard: "10%" };

export function formatReport(results: readonly { difficulty: Difficulty; runs: BalanceRun[] }[]): string {
  const row = (label: string, getCell: (runs: BalanceRun[], difficulty: Difficulty) => string) => [label, ...results.map(({ runs, difficulty }) => getCell(runs, difficulty))];
  const floors = Math.max(...results.flatMap(({ runs }) => runs.map((run) => run.summary.regions.length)));
  const summary = formatTable([
    row("", (_, difficulty) => DIFFICULTY_NAMES[difficulty]),
    row("Victorias", (runs) => percent(getRate(runs.filter((run) => run.summary.victory).length, runs.length).rate)),
    row("  margen de error (95%)", (runs) => {
      const { low, high } = getRate(runs.filter((run) => run.summary.victory).length, runs.length);
      return `${percent(low)}–${percent(high)}`;
    }),
    row("  objetivo", (_, difficulty) => TARGETS[difficulty]),
    row("Derrotas en combate", (runs) => countBy(runs, (run) => run.summary.defeat?.cause === "combat")),
    row("Derrotas por hambre", (runs) => countBy(runs, (run) => run.summary.defeat?.cause === "starvation")),
    row("Derrotas por huida", (runs) => countBy(runs, (run) => run.summary.defeat?.cause === "fled")),
    row("Combates sin final", (runs) => countBy(runs, (run) => run.stalled)),
    ...Array.from({ length: floors }, (_, floor) => row(`Derrotas en el piso ${floor + 1}`, (runs) => countBy(runs, (run) => !run.summary.victory && run.boss !== "room" && run.summary.regions.length === floor + 1))),
    row("Derrotas en la sala del jefe", (runs) => countBy(runs, (run) => !run.summary.victory && run.boss === "room")),
    row("Llega a la sala del jefe", (runs) => countBy(runs, (run) => run.boss === "room")),
    row("  y gana", (runs) => countBy(runs.filter((run) => run.boss === "room"), (run) => run.summary.victory)),
    row("  integrantes", (runs) => spread(runs.flatMap((run) => run.partyAtBoss ?? []))),
    row("El jefe irrumpe", (runs) => countBy(runs, (run) => run.boss === "ambush")),
    row("  y gana el grupo", (runs) => countBy(runs.filter((run) => run.boss === "ambush"), (run) => run.summary.victory)),
    row("Pasos del jefe", (runs) => spread(runs.map((run) => run.summary.bossRounds))),
    row("  límite", (runs) => String(runs[0]?.summary.bossRoundLimit ?? "—")),
    row("Salas", (runs) => spread(runs.map((run) => run.summary.route.length))),
    row("Combates", (runs) => spread(runs.map((run) => run.combats.length))),
    row("Cartas jugadas", (runs) => spread(runs.map((run) => run.cardsPlayed))),
    row("Reclutados", (runs) => spread(runs.map((run) => run.summary.recruitedIds.length))),
    row("Usa el Altar", (runs) => countBy(runs, (run) => run.sacrifices > 0)),
    row("Traiciona", (runs) => countBy(runs, (run) => run.summary.betrayedIds.length > 0)),
    row("Puntuación", (runs) => spread(runs.map((run) => run.summary.score))),
  ]);
  const all = results.flatMap(({ runs }) => runs);
  const enemies = formatTable([
    ["Enemigo", "Combates", "Rondas", "Vida perdida", "Muertos", "Derrotas", "Derrotas/combate"],
    ...getEnemyReports(all).map((enemy) => [
      getEnemyDefinition(enemy.enemyId).name, String(enemy.combats), enemy.rounds.toFixed(1), enemy.damage.toFixed(1), enemy.deaths.toFixed(2), String(enemy.defeats), percent(enemy.defeats / enemy.combats),
    ]),
  ]);
  return [
    `Contenido v${CONTENT_VERSION}. Los recuentos son la mediana y, entre paréntesis, el 80% central de las partidas.`,
    summary,
    `Por enemigo, con ${results.length > 1 ? "las dificultades" : "la dificultad"} de arriba (medias por combate):`,
    enemies,
  ].join("\n\n");
}
