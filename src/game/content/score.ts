import { getMemberCards } from "../engine/accessories";
import { getCardDefinition } from "./cards";
import { EQUIPMENT_COPY_LIMITS } from "./items";
import type { Difficulty, RunState, ScoreTermId } from "../model/types";

export interface ScoreTermDefinition {
  id: ScoreTermId;
  /** Puntos por cada unidad que cuenta el término. */
  points: number;
  count: (run: RunState) => number;
}

/**
 * Términos de la puntuación final (docs/diseno/puntuacion.md), en el orden en que se muestran. Valores provisionales.
 * Para añadir uno: su id en `ScoreTermId` (model/types.ts), una entrada aquí y su texto en `score.terms` (i18n/es.ts).
 */
export const SCORE_TERMS: readonly ScoreTermDefinition[] = [
  {
    id: "vitals",
    points: 1,
    count: (run) => run.party.reduce((sum, member) => sum + member.health.current + member.hunger.current + member.sanity.current, 0),
  },
  // Cada consumible vale 1; cada juego de copias de un equipo vale 1, en un mazo o en el inventario.
  { id: "cards", points: 1, count: countKeptCards },
  { id: "layers", points: 10, count: countClearedLayers },
  { id: "victory", points: 50, count: (run) => (run.status === "victory" ? 1 : 0) },
];

export const DIFFICULTY_SCORE_MULTIPLIERS: Record<Difficulty, number> = { easy: 1, medium: 1.5, hard: 2 };

function countKeptCards(run: RunState): number {
  const isEquipment = (definitionId: string) => definitionId in EQUIPMENT_COPY_LIMITS;
  const consumables = [...run.inventory, ...run.party.flatMap((member) => member.deck)]
    .filter((card) => !isEquipment(card.definitionId) && getCardDefinition(card.definitionId).consumable).length;
  const equippedPieces = run.party.reduce((sum, member) => sum + new Set(getMemberCards(member).map((card) => card.definitionId).filter(isEquipment)).size, 0);
  // En el inventario puede haber varios juegos de la misma pieza; uno incompleto también cuenta.
  const storedPieces = Object.entries(EQUIPMENT_COPY_LIMITS)
    .reduce((sum, [id, copies]) => sum + Math.ceil(run.inventory.filter((card) => card.definitionId === id).length / copies), 0);
  return consumables + equippedPieces + storedPieces;
}

/** Capas con alguna sala completada; las Escaleras no son una capa. */
function countClearedLayers(run: RunState): number {
  const rooms = run.dungeon.floors.flatMap((floor) => floor.layers.flat());
  const cleared = rooms.filter((room) => run.completedRoomIds.includes(room.id)).map((room) => `${room.floor}-${room.layer}`);
  return new Set(cleared).size;
}
