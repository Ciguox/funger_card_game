import type { CharacterState, ConditionId, CurableEffectId, StatusEffect, StatusEffectId } from "../model/types";
import { TUNING } from "../content/tuning";

export const SANITY_STATES = ["despair", "madness", "panic"] as const satisfies readonly StatusEffectId[];
/** Estados que terminan al acabar el combate. */
export const COMBAT_ONLY_CONDITIONS: readonly ConditionId[] = ["confused", "burned", "paralyzed"];
/** Estados que impiden jugar las cartas del personaje. */
export const CARD_LOCK_CONDITIONS: readonly ConditionId[] = ["confused", "paralyzed"];

/** Estado de cordura según las salas recorridas sin cordura, o null si el personaje conserva cordura. */
export function getSanityState(character: CharacterState): (typeof SANITY_STATES)[number] | null {
  if (character.sanity.current > 0) return null;
  return SANITY_STATES[Math.min(character.sanityZeroRooms, SANITY_STATES.length - 1)];
}

/** Efectos activos de un personaje con el modelo común de efectos de estado. */
export function getStatusEffects(character: CharacterState): StatusEffect[] {
  if (!character.alive) return [];
  const sanityState = getSanityState(character);
  const effects: StatusEffect[] = [
    ...(sanityState ? [{ id: sanityState, value: SANITY_STATES.length - SANITY_STATES.indexOf(sanityState) }] : []),
    { id: "starving", value: character.hunger.current === 0 ? 1 : 0 },
    { id: "bleed", value: character.bleed },
    ...character.conditions.map((id) => ({ id, value: 1 })),
    { id: "bribe", value: character.nextHandReduction },
    { id: "armor", value: character.defense.armor },
    { id: "charges", value: character.defense.charges },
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

/** Aplica un estado sin acumulaciones; si ya está activo, no cambia nada. */
export function applyCondition(character: CharacterState, id: ConditionId): CharacterState {
  if (!character.alive || hasCondition(character, id)) return character;
  let next: CharacterState = { ...character, conditions: [...character.conditions, id] };
  if (id === "broken_bones") next = setMaxHealth(next, next.health.max - Math.ceil(next.health.max / 3));
  if (id === "gangrene") next = setMaxHealth(next, Math.max(0, next.health.max - TUNING.status.gangreneMaxHealthLoss));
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
  return effect === "gangrene" ? { ...cured, health: { ...cured.health, max: cured.health.max + TUNING.status.gangreneMaxHealthLoss } } : cured;
}

/**
 * Daño periódico: el sangrado actúa al comenzar la fase del jugador y al entrar en cada sala;
 * el veneno solo actúa en combate.
 */
export function tickBleedAndPoison(character: CharacterState, inCombat: boolean): { character: CharacterState; bleedDamage: number; poisonDamage: number } {
  if (!character.alive) return { character, bleedDamage: 0, poisonDamage: 0 };
  const bleedDamage = character.bleed;
  const poisonDamage = inCombat && hasCondition(character, "poisoned") ? TUNING.status.poisonDamage : 0;
  // Fuera de combate los efectos de estado no matan: dejan al menos 1 de vida. Solo el hambre puede matar explorando.
  const minimum = inCombat ? 0 : Math.min(1, character.health.current);
  const current = Math.max(minimum, character.health.current - bleedDamage - poisonDamage);
  const died = current === 0 && bleedDamage + poisonDamage > 0;
  return {
    character: {
      ...character,
      bleed: Math.max(0, character.bleed - 1),
      health: { ...character.health, current },
      alive: !died,
      deathCause: died ? "combat" : character.deathCause,
    },
    bleedDamage,
    poisonDamage,
  };
}
