import { useSyncExternalStore } from "react";

export interface Store<T> {
  get: () => T;
  set: (value: T) => void;
  /** Vuelve a leer el almacenamiento; para las pruebas. */
  reload: () => void;
  subscribe: (listener: () => void) => () => void;
  use: () => T;
}

/** "progress" es lo que el jugador consigue y borra el reinicio completo; "preferences" se conserva. */
export type StoreKind = "progress" | "preferences";

const progressResets: (() => void)[] = [];

/** Borra todos los almacenes de progreso (colección, partida en curso…). */
export function resetProgress(): void {
  progressResets.forEach((reset) => reset());
}

/** Valor guardado en `localStorage` bajo una clave versionada. `parse` valida lo leído y da el valor por defecto. */
export function createStore<T>(key: string, kind: StoreKind, parse: (stored: unknown) => T): Store<T> {
  const listeners = new Set<() => void>();
  const read = (): T => {
    try {
      return parse(JSON.parse(localStorage.getItem(key) ?? "null"));
    } catch {
      return parse(null);
    }
  };
  let current = read();
  const notify = () => listeners.forEach((listener) => listener());
  const subscribe = (listener: () => void) => {
    listeners.add(listener);
    return () => { listeners.delete(listener); };
  };
  const get = () => current;
  if (kind === "progress") {
    progressResets.push(() => {
      current = parse(null);
      try {
        localStorage.removeItem(key);
      } catch {
        // Sin almacenamiento no hay nada que borrar.
      }
      notify();
    });
  }
  return {
    get,
    set(value) {
      current = value;
      try {
        localStorage.setItem(key, JSON.stringify(value));
      } catch {
        // Sin almacenamiento (modo privado), el valor dura hasta cerrar la pestaña.
      }
      notify();
    },
    reload() {
      current = read();
      notify();
    },
    subscribe,
    use: () => useSyncExternalStore(subscribe, get),
  };
}
