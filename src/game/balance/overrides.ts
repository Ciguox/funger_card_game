import { CARD_DEFINITIONS } from "../content/cards";
import { CHARACTER_DEFINITIONS } from "../content/characters";
import { ENEMY_DEFINITIONS } from "../content/enemies";
import { ENEMY_ACTIONS } from "../content/enemyActions";
import { EVENT_DEFINITIONS } from "../content/events";
import { ROOM_DEFINITIONS } from "../content/rooms";
import { TUNING } from "../content/tuning";

/** Lo que el simulador puede variar: los valores de tuning.ts y los catálogos de contenido. */
const ROOTS: Record<string, unknown> = {
  tuning: TUNING,
  cards: CARD_DEFINITIONS,
  characters: CHARACTER_DEFINITIONS,
  enemies: ENEMY_DEFINITIONS,
  actions: ENEMY_ACTIONS,
  events: EVENT_DEFINITIONS,
  rooms: ROOM_DEFINITIONS,
};

/**
 * Cambia valores numéricos en memoria a partir de `ruta=valor`, solo para el proceso del simulador:
 * `tuning.altar.cardDelay=5`, `enemies.guard.parts.torso=30`. Un `*` recorre todas las claves y un valor `x0.8` multiplica
 * el actual, redondeando sin bajar a 0: `enemies.*.parts.*=x0.8`. Devuelve los cambios hechos.
 */
export function applyOverrides(overrides: readonly string[]): string[] {
  return overrides.flatMap((override) => {
    const [path, rawValue, ...extra] = override.split("=");
    const isFactor = rawValue?.startsWith("x") ?? false;
    const value = Number(isFactor ? rawValue.slice(1) : rawValue);
    if (!path || !rawValue?.trim() || extra.length > 0 || !Number.isFinite(value) || value < 0) throw new Error(`Cambio no válido: ${override}`);
    const changes = applyPath(ROOTS, path.split("."), "", (current) => isFactor ? scale(current, value) : value);
    if (changes.length === 0) throw new Error(`No hay ningún valor numérico en ${path}`);
    return changes;
  });
}

/** Las probabilidades (menos de 1) conservan sus decimales; los puntos se redondean. */
function scale(current: number, factor: number): number {
  if (current === 0) return 0;
  return Number.isInteger(current) ? Math.max(1, Math.round(current * factor)) : Math.min(1, current * factor);
}

function applyPath(node: unknown, [key, ...rest]: string[], prefix: string, getNext: (current: number) => number): string[] {
  if (typeof node !== "object" || node === null) return [];
  const holder = node as Record<string, unknown>;
  const keys = key === "*" ? Object.keys(holder) : Object.hasOwn(holder, key) ? [key] : [];
  return keys.flatMap((name) => {
    const current = holder[name];
    const path = prefix ? `${prefix}.${name}` : name;
    if (rest.length > 0) return applyPath(current, rest, path, getNext);
    if (typeof current !== "number") return [];
    const next = getNext(current);
    holder[name] = next;
    return [`${path}: ${current} → ${next}`];
  });
}
