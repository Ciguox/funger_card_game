import type { CharacterState, ConditionId, CurableEffectId, StatusEffect, StatusEffectId } from "../model/types";
import { TUNING } from "../content/tuning";
import { preventsEffect } from "./accessories";

export const SANITY_STATES = ["despair", "madness", "panic"] as const satisfies readonly StatusEffectId[];
/** Estados que terminan al acabar el combate. */
export const COMBAT_ONLY_CONDITIONS: readonly ConditionId[] = ["confused", "burned", "paralyzed", "lure", "counter", "stance", "aim"];
/** Estados que, como las defensas, caducan al final de la fase enemiga. */
export const ROUND_CONDITIONS: readonly ConditionId[] = ["lure", "counter", "stance", "aim"];
/** Estados que impiden jugar las cartas del personaje. */
export const CARD_LOCK_CONDITIONS: readonly ConditionId[] = ["confused", "paralyzed"];

/** Sin cordura. Quien no tiene esa barra, como los compañeros invocados, nunca la pierde. */
export function isOutOfSanity(character: CharacterState): boolean {
  return character.sanity.max > 0 && character.sanity.current === 0;
}

/** Estado de cordura según las salas recorridas sin cordura, o null si el personaje conserva cordura. */
export function getSanityState(character: CharacterState): (typeof SANITY_STATES)[number] | null {
  if (!isOutOfSanity(character)) return null;
  return SANITY_STATES[Math.min(character.sanityZeroRooms, SANITY_STATES.length - 1)];
}

/** Efectos activos de un personaje con el modelo común de efectos de estado. */
export function getStatusEffects(character: CharacterState): StatusEffect[] {
  if (!character.alive) return [];
  const sanityState = getSanityState(character);
  const effects: StatusEffect[] = [
    ...(sanityState ? [{ id: sanityState, value: SANITY_STATES.length - SANITY_STATES.indexOf(sanityState) }] : []),
    { id: "starving", value: character.hunger.max > 0 && character.hunger.current === 0 ? 1 : 0 },
    { id: "bleed", value: character.bleed },
    ...character.conditions.map((id) => ({ id, value: 1 })),
    { id: "bribe", value: character.nextHandReduction },
    { id: "armor", value: character.defense.armor },
    { id: "charges", value: character.defense.charges },
    { id: "dodge", value: character.defense.dodges ?? 0 },
    { id: "mind_armor", value: character.defense.mindArmor ?? 0 },
    { id: "clear_head", value: character.defense.prevents?.includes("confused") ? 1 : 0 },
  ];
  return effects.filter((effect) => effect.value > 0);
}

export function hasCondition(holder: { conditions: ConditionId[] }, id: ConditionId): boolean {
  return holder.conditions.includes(id);
}

function setMaxHealth(character: CharacterState, max: number): CharacterState {
  const current = Math.min(character.health.current, max);
  return { ...character, health: { current, max }, alive: current > 0 && character.alive, deathCause: current === 0 && character.alive ? "combat" : character.deathCause };
}

/** Aplica un estado sin acumulaciones; si ya está activo o un accesorio lo evita, no cambia nada. */
export function applyCondition(character: CharacterState, id: ConditionId): CharacterState {
  if (!character.alive || hasCondition(character, id) || preventsEffect(character, id)) return character;
  let next: CharacterState = { ...character, conditions: [...character.conditions, id] };
  if (id === "broken_bones") next = setMaxHealth(next, next.health.max - Math.ceil(next.health.max / 3));
  return next;
}

export function hasCurableEffect(character: CharacterState, effect: CurableEffectId): boolean {
  return effect === "bleed" ? character.bleed > 0 : hasCondition(character, effect);
}

/** Cura un efecto. Sin stacks elimina todas las acumulaciones; la gangrena devuelve la vida máxima que quitó. */
export function cureEffect(character: CharacterState, effect: CurableEffectId, stacks?: number): CharacterState {
  if (!hasCurableEffect(character, effect)) return character;
  if (effect === "bleed") return { ...character, bleed: stacks === undefined ? 0 : Math.max(0, character.bleed - stacks) };
  const cured = { ...character, conditions: character.conditions.filter((id) => id !== effect) };
  return effect === "gangrene" ? { ...cured, gangreneLoss: 0, health: { ...cured.health, max: cured.health.max + cured.gangreneLoss } } : cured;
}

/** Lo que la gangrena quita en una ronda a una vida máxima, además del mismo daño a la actual: nunca baja el máximo de 1. */
export function getGangreneLoss(max: number): number {
  return Math.max(0, Math.min(TUNING.status.gangreneDamage, max - 1));
}

/**
 * Efectos periódicos: el sangrado actúa al comenzar la fase del jugador y al entrar en cada sala;
 * el veneno y la gangrena solo actúan en combate.
 */
export function tickStatusEffects(character: CharacterState, inCombat: boolean): { character: CharacterState; bleedDamage: number; poisonDamage: number; gangreneDamage: number } {
  if (!character.alive) return { character, bleedDamage: 0, poisonDamage: 0, gangreneDamage: 0 };
  const bleedDamage = character.bleed;
  const poisonDamage = inCombat && hasCondition(character, "poisoned") ? TUNING.status.poisonDamage : 0;
  const gangreneDamage = inCombat && hasCondition(character, "gangrene") ? TUNING.status.gangreneDamage : 0;
  // Fuera de combate los efectos de estado no matan: dejan al menos 1 de vida. Solo el hambre puede matar explorando.
  const minimum = inCombat ? 0 : Math.min(1, character.health.current);
  const current = Math.max(minimum, character.health.current - bleedDamage - poisonDamage - gangreneDamage);
  const died = current === 0 && bleedDamage + poisonDamage + gangreneDamage > 0;
  const maxHealthLoss = gangreneDamage > 0 && !died ? getGangreneLoss(character.health.max) : 0;
  const max = character.health.max - maxHealthLoss;
  return {
    character: {
      ...character,
      bleed: Math.max(0, character.bleed - 1),
      health: { current: Math.min(current, max), max },
      gangreneLoss: character.gangreneLoss + maxHealthLoss,
      alive: !died,
      deathCause: died ? "combat" : character.deathCause,
    },
    bleedDamage,
    poisonDamage,
    gangreneDamage,
  };
}
