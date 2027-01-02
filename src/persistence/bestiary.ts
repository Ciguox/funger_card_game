import { createStore } from "./store";

/** Veces que se ha derrotado cada enemigo en partidas reales, por id de ficha: 0 si solo se ha encontrado; sin entrada, sigue bloqueado. */
export type BestiaryDefeats = Record<string, number>;

const store = createStore<BestiaryDefeats>("funger.bestiary.v1", "progress", (stored) => {
  if (!stored || typeof stored !== "object") return {};
  return Object.fromEntries(Object.entries(stored).filter(([, count]) => Number.isInteger(count) && count >= 0)) as BestiaryDefeats;
});

export const getBestiary = store.get;
export const reloadBestiary = store.reload;
export const useBestiary = store.use;

/** Descubre los enemigos que aún no se habían encontrado; si no hay ninguno nuevo, no guarda nada. */
export function recordEncounters(definitionIds: readonly string[]): void {
  const found = definitionIds.filter((id) => !(id in store.get()));
  if (found.length > 0) store.set({ ...store.get(), ...Object.fromEntries(found.map((id) => [id, 0])) });
}

export function recordDefeats(definitionIds: readonly string[]): void {
  if (definitionIds.length === 0) return;
  const defeats = { ...store.get() };
  for (const id of definitionIds) defeats[id] = (defeats[id] ?? 0) + 1;
  store.set(defeats);
}
