import { createStore } from "./store";

/** Ids de las cartas que el grupo ha tenido alguna vez en una partida. Sin su id, la carta sigue bloqueada en la colección. */
const store = createStore<readonly string[]>("funger.collection.v1", "progress", (stored) =>
  Array.isArray(stored) ? [...new Set(stored.filter((id): id is string => typeof id === "string"))] : []);

export const getCollectedCards = store.get;
export const reloadCollection = store.reload;
export const useCollectedCards = store.use;

/** Añade las cartas que aún no estaban; si no hay ninguna nueva, no guarda nada. */
export function recordCards(definitionIds: readonly string[]): void {
  const collected = new Set([...store.get(), ...definitionIds]);
  if (collected.size > store.get().length) store.set([...collected]);
}
