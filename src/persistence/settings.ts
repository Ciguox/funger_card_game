import type { Difficulty } from "../game/model/types";
import { createStore } from "./store";

export type AnimationSpeed = "normal" | "fast" | "off";

export interface Settings {
  animationSpeed: AnimationSpeed;
  /** Última dificultad elegida en el título. */
  difficulty: Difficulty;
  /** Muestra las herramientas de depuración (docs/tecnico/herramientas.md). */
  devMode: boolean;
}

const SPEEDS: AnimationSpeed[] = ["normal", "fast", "off"];
const DIFFICULTIES: Difficulty[] = ["easy", "medium", "hard"];

/** Descarta los valores guardados que no reconoce. */
const store = createStore<Settings>("funger.settings.v1", "preferences", (stored) => {
  const value = (stored ?? {}) as Partial<Settings>;
  return {
    animationSpeed: SPEEDS.includes(value.animationSpeed as AnimationSpeed) ? value.animationSpeed! : "normal",
    difficulty: DIFFICULTIES.includes(value.difficulty as Difficulty) ? value.difficulty! : "medium",
    devMode: value.devMode === true,
  };
});

export const getSettings = store.get;
export const subscribeSettings = store.subscribe;
export const reloadSettings = store.reload;
export const useSettings = store.use;

export function updateSettings(patch: Partial<Settings>): void {
  store.set({ ...store.get(), ...patch });
}
