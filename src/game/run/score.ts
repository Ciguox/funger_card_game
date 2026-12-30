import { DIFFICULTY_SCORE_MULTIPLIERS, SCORE_TERMS } from "../content/score";
import type { RunState, ScoreTermId } from "../model/types";

export interface ScoreResult {
  terms: { id: ScoreTermId; count: number; points: number; value: number }[];
  subtotal: number;
  multiplier: number;
  total: number;
}

/** Puntuación final de la partida: la suma de sus términos por el multiplicador de la dificultad, redondeada. */
export function calculateScore(run: RunState): ScoreResult {
  const terms = SCORE_TERMS.map(({ id, points, count }) => {
    const amount = count(run);
    return { id, count: amount, points, value: amount * points };
  });
  const subtotal = terms.reduce((sum, term) => sum + term.value, 0);
  const multiplier = DIFFICULTY_SCORE_MULTIPLIERS[run.difficulty];
  return { terms, subtotal, multiplier, total: Math.round(subtotal * multiplier) };
}
