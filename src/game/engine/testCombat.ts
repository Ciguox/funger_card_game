import { ENEMY_DEFINITIONS } from "../content/enemies";
import type { ActionResult, BodyPartName, CardInstance, CombatSetupCharacter, CombatState, EnemyActionId } from "../model/types";
import { endPlayerPhase, playCard, resolveEnemyPhase, startCombat } from "./combat";

/** Ayudas para las pruebas de cartas. No forma parte del juego. */
export const SEEDS = Array.from({ length: 300 }, (_, index) => index * 7919 + 1);

export function makeCard(definitionId: string, ownerId = "hero", instanceId = `${ownerId}-${definitionId}`): CardInstance {
  return { instanceId, definitionId, ownerId };
}

/** Combate de «hero», con esas cartas en la mano, contra enemigos del catálogo llamados `<ficha>-<posición>`. */
export function fightWith(cards: string[], { enemies = ["guard"], hero = {}, allies = [], seed = 1729 }: {
  enemies?: string[]; hero?: Partial<CombatSetupCharacter>; allies?: CombatSetupCharacter[]; seed?: number;
} = {}): CombatState {
  return startCombat(
    [{ id: "hero", name: "Ana", health: 15, hunger: 15, sanity: 15, deck: cards.map((id, index) => makeCard(id, "hero", `hero-${id}-${index}`)), ...hero }, ...allies],
    enemies.map((id, index) => ({ id: `${id}-${index}`, definitionId: id, name: `${ENEMY_DEFINITIONS[id].name} ${index}`, parts: { ...ENEMY_DEFINITIONS[id].parts } })),
    seed,
  );
}

export const ally = (deck: string[] = [], change: Partial<CombatSetupCharacter> = {}): CombatSetupCharacter => ({ id: "ally", name: "Luis", health: 15, hunger: 15, sanity: 15, deck: deck.map((id, index) => makeCard(id, "ally", `ally-${id}-${index}`)), ...change });

/** Juega la primera carta de la mano con esa ficha. */
export function tryPlay(state: CombatState, definitionId: string, targetId: string, part?: BodyPartName): ActionResult {
  const card = state.hand.find((item) => item.definitionId === definitionId);
  if (!card) throw new Error(`${definitionId} no está en la mano`);
  return playCard(state, card.instanceId, targetId, part);
}

export function play(state: CombatState, definitionId: string, targetId: string, part?: BodyPartName): CombatState {
  const result = tryPlay(state, definitionId, targetId, part);
  if (!result.succeeded) throw new Error(result.message);
  return result.state;
}

/** Resuelve una fase enemiga en la que cada enemigo hace la acción indicada, sobre el objetivo que ya tenía o el indicado. */
export function enemyTurn(state: CombatState, actions: Record<string, EnemyActionId>, targetId?: string): CombatState {
  const ended = endPlayerPhase(state).state;
  return resolveEnemyPhase({
    ...ended,
    enemies: ended.enemies.map((enemy) => ({
      ...enemy,
      intent: actions[enemy.id] && enemy.intent ? { ...enemy.intent, action: actions[enemy.id], targetCharacterId: targetId ?? enemy.intent.targetCharacterId } : null,
    })),
  }).state;
}

export const getMember = (state: CombatState, id = "hero") => state.party.find((member) => member.id === id)!;
export const getEnemy = (state: CombatState, id: string) => state.enemies.find((enemy) => enemy.id === id)!;
