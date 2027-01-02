// Estimaciones que comparten el bot de combate y el de exploración. Son criterios del bot, no reglas del juego.
import { getCardDefinition } from "../content/cards";
import { ENEMY_ACTIONS } from "../content/enemyActions";
import { getEnemyDefinition } from "../content/enemies";
import type { BodyPartName, CardDefinition, CardInstance, EnemyActionEffect } from "../model/types";

/** Un golpe posible: daño y probabilidad de recibirlo. */
export interface Hit {
  damage: number;
  chance: number;
}

/** Golpes directos que puede causar un efecto, para decidir cuánto bloquear. Las alternativas de una moneda se excluyen entre sí. */
export function getHits(effect: EnemyActionEffect, chance = 1): Hit[] {
  if (effect.kind === "attack") return effect.damage > 0 ? [{ damage: effect.damage, chance: chance * (1 - (effect.missChance ?? 0)) }] : [];
  if (effect.kind === "chance") return [...getHits(effect.then, chance * effect.chance), ...getHits(effect.else, chance * (1 - effect.chance))];
  return [];
}

/** Lo que duele de media una acción, en puntos de vida: suma el sangrado, los estados y la cordura o el hambre que quita. */
export function getActionThreat(effect: EnemyActionEffect): number {
  switch (effect.kind) {
    case "attack": {
      const bleed = effect.bleed ?? 0;
      const total = effect.damage + (bleed * (bleed + 1)) / 2 + (effect.condition ? 2 : 0) + ((effect.sanity ?? 0) + (effect.hunger ?? 0)) / 2;
      return total * (1 - (effect.missChance ?? 0));
    }
    case "chance": return effect.chance * getActionThreat(effect.then) + (1 - effect.chance) * getActionThreat(effect.else);
    case "sanityAll": return effect.amount;
    case "stealCard":
    case "enrageAllies":
    case "summon": return 1.5;
    default: return 0;
  }
}

/** Amenaza media por ronda. La de un enemigo con extremidades es la de todas ellas, contando lo que tardan en recargar. */
export function getEnemyThreat(definitionId: string): number {
  const { actions, limbs, limb } = getEnemyDefinition(definitionId);
  if (limbs) return limbs.reduce((sum, id) => sum + getEnemyThreat(id), 0);
  const total = actions.reduce((sum, action) => sum + action.weight, 0);
  return total === 0 ? 0 : actions.reduce((sum, { action, weight }) => sum + weight * getActionThreat(ENEMY_ACTIONS[action].effect), 0) / total / ((limb?.recharge ?? 0) + 1);
}

/** La forma más corta de derrotar a un enemigo: romper las piernas y rematar la cabeza, o ir al torso. */
export function getKillPlan(parts: Record<BodyPartName, number>, power: number): { part: BodyPartName; attacks: number } {
  const attacks = (health: number) => Math.ceil(health / Math.max(1, power));
  const torso = attacks(parts.torso);
  const head = parts.head > 0 ? attacks(parts.legs) + attacks(parts.head) : Infinity;
  if (head < torso) return { part: parts.legs > 0 ? "legs" : "head", attacks: head };
  return { part: "torso", attacks: torso };
}

/** Daño medio de un ataque contra su objetivo, contando lo que puede fallar por sí mismo. No valora los estados que causa. */
export function getAverageDamage({ damage, maxDamage = damage, missChance = 0 }: Extract<CardDefinition, { kind: "attack" }>): number {
  return ((damage + maxDamage) / 2) * (1 - missChance);
}

/** Daño medio de las cartas de ataque que se recuperan al usarlas. */
export function getAttackPower(cards: readonly CardInstance[]): number {
  const damages = cards.flatMap((card) => {
    const definition = getCardDefinition(card.definitionId);
    return definition.kind === "attack" && !definition.consumable ? [getAverageDamage(definition)] : [];
  });
  return damages.length > 0 ? damages.reduce((sum, damage) => sum + damage, 0) / damages.length : 1;
}
