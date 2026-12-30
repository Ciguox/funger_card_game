// Atajos de prueba del modo desarrollador (docs/tecnico/herramientas.md). Son funciones puras sobre el estado:
// la interfaz solo las llama, igual que al motor.
import { getEnemyDefinition } from "../content/enemies";
import { MAX_INVENTORY_SIZE } from "../content/items";
import type { CombatState, ConditionId, ResourceKind, RunState } from "../model/types";

export const DEBUG_SCENARIOS = ["boss", "floor-2", "floor-3", "floor-4", "floor-5"] as const;
export type DebugScenario = (typeof DEBUG_SCENARIOS)[number];

/** Fija un recurso entre 0 y su máximo; la vida no baja de 1, porque fuera de combate solo mata el hambre. */
export function setResource(run: RunState, characterId: string, resource: ResourceKind, value: number): RunState {
  return {
    ...run,
    party: run.party.map((member) => {
      if (member.id !== characterId) return member;
      const bar = member[resource];
      const minimum = resource === "health" ? 1 : 0;
      return { ...member, [resource]: { ...bar, current: Math.max(minimum, Math.min(bar.max, Math.round(value))) } };
    }),
  };
}

/** Pone o quita un estado. Solo marca el estado: no aplica su efecto al recibirlo (p. ej., la vida de Huesos rotos). */
export function toggleCondition(run: RunState, characterId: string, condition: ConditionId): RunState {
  return {
    ...run,
    party: run.party.map((member) => member.id !== characterId ? member : {
      ...member,
      conditions: member.conditions.includes(condition) ? member.conditions.filter((id) => id !== condition) : [...member.conditions, condition],
    }),
  };
}

export function addInventoryCard(run: RunState, definitionId: string): RunState {
  if (run.inventory.length >= MAX_INVENTORY_SIZE) return run;
  const added = [...run.inventory, ...run.party.flatMap((member) => member.deck)].filter((card) => card.instanceId.startsWith("debug-")).length;
  return { ...run, inventory: [...run.inventory, { instanceId: `debug-${definitionId}-${added}`, definitionId, ownerId: "inventory" }] };
}

export function shiftBossRounds(run: RunState, delta: number): RunState {
  return { ...run, bossPursuitRounds: Math.max(0, run.bossPursuitRounds + delta) };
}

/** Lleva al grupo a la entrada de un piso (índice desde 0): a las Escaleras del piso anterior, o a la entrada del primero. */
export function jumpToFloor(run: RunState, floor: number): RunState {
  const stairs = run.dungeon.transitionRooms.find((room) => room.floor === floor - 1);
  if (floor < 0 || floor >= run.dungeon.floors.length || (floor > 0 && !stairs)) return run;
  const base = { ...run, pendingRoomInteraction: null, status: "exploring" as const };
  if (!stairs) return { ...base, currentRoomId: null };
  return { ...base, currentRoomId: stairs.id, visitedRoomIds: [...new Set([...run.visitedRoomIds, stairs.id])], completedRoomIds: [...new Set([...run.completedRoomIds, stairs.id])] };
}

/** Empieza el combate de la sala del jefe desde la última capa del último piso. */
export function jumpToBoss(run: RunState): RunState {
  const lastFloor = run.dungeon.floors[run.dungeon.floors.length - 1];
  const room = lastFloor.layers[lastFloor.layers.length - 1][0];
  return {
    ...run,
    currentRoomId: room.id,
    visitedRoomIds: [...new Set([...run.visitedRoomIds, room.id])],
    completedRoomIds: [...new Set([...run.completedRoomIds, room.id])],
    pendingRoomInteraction: null,
    status: "boss_combat",
  };
}

export function applyScenario(run: RunState, scenario: DebugScenario): RunState {
  return scenario === "boss" ? jumpToBoss(run) : jumpToFloor(run, Number(scenario.slice("floor-".length)) - 1);
}

/** Derrota a todos los enemigos que cuentan para la victoria, sin botín. */
export function winCombat(state: CombatState): CombatState {
  if (state.phase === "victory" || state.phase === "defeat") return state;
  return {
    ...state,
    phase: "victory",
    enemies: state.enemies.map((enemy) => getEnemyDefinition(enemy.definitionId).structure ? enemy : { ...enemy, defeated: true, intent: null }),
  };
}

export function loseCombat(state: CombatState): CombatState {
  if (state.phase === "victory" || state.phase === "defeat") return state;
  return {
    ...state,
    phase: "defeat",
    party: state.party.map((member) => ({ ...member, alive: false, health: { ...member.health, current: 0 }, deathCause: member.deathCause ?? "combat" })),
  };
}
