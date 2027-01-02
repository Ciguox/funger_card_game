import { getCardDefinition } from "../content/cards";
import type { AccessoryEffects, CardInstance, CharacterState, ConditionId } from "../model/types";

type Wearer = Pick<CharacterState, "accessories">;
type NumericEffect = { [K in keyof AccessoryEffects]-?: NonNullable<AccessoryEffects[K]> extends number ? K : never }[keyof AccessoryEffects];
type FlagEffect = { [K in keyof AccessoryEffects]-?: NonNullable<AccessoryEffects[K]> extends true ? K : never }[keyof AccessoryEffects];

export function isAccessory(card: CardInstance): boolean {
  return getCardDefinition(card.definitionId).kind === "accessory";
}

/** Las cartas de su mazo, también las copias desactivadas. */
export function getDeckCards(member: Pick<CharacterState, "deck" | "inactive">): CardInstance[] {
  return [...member.deck, ...(member.inactive ?? [])];
}

/** Todo lo que lleva un integrante: su mazo, con las copias desactivadas, y sus accesorios. */
export function getMemberCards(member: Pick<CharacterState, "accessories" | "deck" | "inactive">): CardInstance[] {
  return [...getDeckCards(member), ...(member.accessories ?? [])];
}

function getEffects(member: Wearer): AccessoryEffects[] {
  return (member.accessories ?? []).flatMap((card) => {
    const definition = getCardDefinition(card.definitionId);
    return definition.kind === "accessory" ? [definition.effects] : [];
  });
}

/** Suma de ese efecto entre todos sus accesorios. */
export function getAccessoryTotal(member: Wearer, effect: Exclude<NumericEffect, "damageFactor">): number {
  return getEffects(member).reduce((sum, effects) => sum + (effects[effect] ?? 0), 0);
}

export function hasAccessoryEffect(member: Wearer, effect: FlagEffect): boolean {
  return getEffects(member).some((effects) => effects[effect] === true);
}

/** Daño de un golpe tras los accesorios y antes de las defensas, truncado: un golpe flojo puede quedarse en 0. */
export function reduceDamage(member: Wearer, damage: number): number {
  const factor = getEffects(member).reduce((product, effects) => product * (effects.damageFactor ?? 1), 1);
  return Math.floor(damage * factor);
}

/** Rangos de daño de más de sus ataques. */
export function getBonusDamage(member: Wearer): { min: number; max: number }[] {
  return getEffects(member).flatMap((effects) => effects.bonusDamage ?? []);
}

/** Cartas en las que se convierte ese accesorio cuando aparece el jefe, si es de los que cambian. */
export function getBossCards(card: CardInstance): { definitionId: string; copies: number } | null {
  const definition = getCardDefinition(card.definitionId);
  return definition.kind === "accessory" ? definition.effects.bossCards ?? null : null;
}

export function preventsEffect(member: Wearer, effect: ConditionId | "bleed"): boolean {
  return getEffects(member).some((effects) => effects.prevents?.includes(effect));
}

/** Si ese enemigo no lo elige como objetivo. */
export function isIgnoredBy(member: Wearer, enemyDefinitionId: string): boolean {
  return getEffects(member).some((effects) => effects.ignoredBy?.includes(enemyDefinitionId));
}

/**
 * Cambia los accesorios y ajusta las barras máximas que dan. Ponérselos no recupera nada; quitárselos baja lo actual al
 * nuevo máximo, que nunca queda por debajo de 1.
 */
export function withAccessories(member: CharacterState, accessories: CardInstance[]): CharacterState {
  const change = (effect: "maxHealth" | "maxSanity") => getAccessoryTotal({ accessories }, effect) - getAccessoryTotal(member, effect);
  const resize = (bar: CharacterState["health"], amount: number) => {
    if (amount === 0) return bar;
    const max = Math.max(1, bar.max + amount);
    return { current: Math.min(bar.current, max), max };
  };
  return { ...member, accessories, health: resize(member.health, change("maxHealth")), sanity: resize(member.sanity, change("maxSanity")) };
}
