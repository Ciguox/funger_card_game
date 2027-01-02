import { getCardDefinition } from "../content/cards";
import type { CardInstance } from "../model/types";

/**
 * Arma que impide añadir esas cartas al mazo por no admitir otras (`exclusive`), o null si no hay conflicto.
 * Solo cuentan los ataques de equipo: los consumibles, como la Daga, los hechizos y las habilidades caben siempre.
 */
export function getWeaponConflict(deck: readonly CardInstance[], incomingIds: readonly string[]): string | null {
  const weapons = (ids: readonly string[]) => ids.map(getCardDefinition).filter((card) => card.kind === "attack" && card.family !== "spell" && card.family !== "skill" && !card.consumable);
  const incoming = weapons(incomingIds);
  if (incoming.length === 0) return null;
  const all = [...weapons(deck.map((card) => card.definitionId)), ...incoming];
  if (new Set(all.map((card) => card.id)).size <= 1) return null;
  return all.find((card) => card.kind === "attack" && card.exclusive)?.name ?? null;
}
