import { CARD_DEFINITIONS } from "../game/content/cards";
import { COMPANIONS } from "../game/content/companions";
import { CHARACTER_DEFINITIONS } from "../game/content/characters";
import { EVENT_DEFINITIONS } from "../game/content/events";
import { ROOM_DEFINITIONS } from "../game/content/rooms";
import type { CardInstance, CharacterState, RoomNode, RunState } from "../game/model/types";
import { t } from "../i18n";
import { createStore } from "./store";

/** Se sube cuando cambia la forma de `RunState`: las partidas de otra versión se descartan. */
const SAVE_VERSION = 2;

/** Partida en curso, null si no hay, o "unreadable" si la guardada no sirve para esta versión del juego. */
export type SavedRun = { version: number; run: RunState; playedMs: number } | "unreadable" | null;

const store = createStore<SavedRun>("funger.run", "progress", (stored) => {
  if (stored === null) return null;
  const saved = stored as { version?: unknown; run?: unknown; playedMs?: unknown };
  try {
    return saved.version === SAVE_VERSION && isPlayable(saved.run as RunState) ? { version: SAVE_VERSION, run: saved.run as RunState, playedMs: typeof saved.playedMs === "number" ? saved.playedMs : 0 } : "unreadable";
  } catch {
    // Le falta alguna parte.
    return "unreadable";
  }
});

export const getSavedRun = store.get;
export const reloadSavedRun = store.reload;
export const useSavedRun = store.use;

/**
 * Guarda la partida en curso; al terminar, la borra. Un combate se guarda solo al empezar: lo que pase dentro (como el
 * botín que se envía al inventario) no cuenta, porque al continuar se repite entero con la misma semilla.
 */
export function saveRun(run: RunState, playedMs: number): void {
  if (run.status === "victory" || run.status === "defeat") {
    clearSavedRun();
    return;
  }
  const saved = store.get();
  const inCombat = run.status === "combat" || run.status === "boss_combat" || run.status === "boss_ambush";
  if (inCombat && saved && saved !== "unreadable" && saved.run.status === run.status && saved.run.currentRoomId === run.currentRoomId && saved.run.seed === run.seed && saved.run.dungeon.seed === run.dungeon.seed) return;
  store.set({ version: SAVE_VERSION, run, playedMs });
}

/** Actualiza solo el tiempo de juego, también en mitad de un combate. */
export function savePlayTime(playedMs: number): void {
  const saved = store.get();
  if (saved && saved !== "unreadable") store.set({ ...saved, playedMs });
}

export function clearSavedRun(): void {
  if (store.get() !== null) store.set(null);
}

/** Comprueba que todo lo que nombra la partida sigue en el catálogo. Lanza un error si le falta alguna parte. */
function isPlayable(run: RunState): boolean {
  const rooms: RoomNode[] = [...run.dungeon.floors.flatMap((floor) => floor.layers.flat()), ...run.dungeon.transitionRooms];
  const roomIds = new Set(rooms.map((room) => room.id));
  const hasCards = (cards: CardInstance[]) => cards.every((card) => card.definitionId in CARD_DEFINITIONS);
  const hasBars = (member: CharacterState) => [member.health, member.hunger, member.sanity].every((bar) => Number.isFinite(bar.current) && Number.isFinite(bar.max));
  const pending = run.pendingRoomInteraction;
  return rooms.length > 0
    && rooms.every((room) => room.type in ROOM_DEFINITIONS && room.event in EVENT_DEFINITIONS)
    && run.dungeon.floors.every((floor) => floor.region in t.regions)
    && run.dungeon.connections.every(({ from, to }) => roomIds.has(from) && roomIds.has(to))
    && run.dungeon.entranceTargets.every((id) => roomIds.has(id))
    && (run.currentRoomId === null || roomIds.has(run.currentRoomId))
    && [run.visitedRoomIds, run.completedRoomIds, run.revealedRoomIds, run.recruitedCharacterIds, run.betrayedCharacterIds].every(Array.isArray)
    && [run.seed, run.dungeon.seed, run.roomsEntered, run.bossPursuitRounds, run.fledCount, run.deathCount].every(Number.isFinite)
    && ["easy", "medium", "hard"].includes(run.difficulty)
    && ["exploring", "combat", "boss_combat", "boss_ambush"].includes(run.status)
    && typeof run.characterEncounters === "object"
    && hasCards(run.inventory)
    && run.party.length > 0
    && run.party.every((member) => hasBars(member) && hasCards(member.deck) && hasCards(member.inactive ?? []) && hasCards(member.accessories ?? []) && (member.companion === undefined || member.companion in COMPANIONS) && member.conditions.every((id) => id in t.statusEffects))
    && (pending?.kind !== "recruitment" || pending.characterId in CHARACTER_DEFINITIONS)
    && (pending?.kind !== "item" && pending?.kind !== "tome" || pending.itemId in CARD_DEFINITIONS)
    && (pending?.kind !== "food" && pending?.kind !== "ritual" || pending.choices.every((id) => id in CARD_DEFINITIONS));
}
