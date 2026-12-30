import type { EnemyActionDefinition, EnemyActionEffect, EnemyActionId } from "../model/types";
import { t } from "../../i18n";

/**
 * Catálogo de acciones enemigas. Para ajustar una acción, cambia sus parámetros aquí;
 * su descripción en la interfaz se genera a partir de ellos.
 */
export const ENEMY_ACTIONS: Record<EnemyActionId, EnemyActionDefinition> = {
  zombie_attack: { icon: "⚔️", effect: { kind: "attack", damage: 2 } },
  lament: { icon: "💀", effect: { kind: "nothing" } },
  tear: { icon: "🩸", effect: { kind: "attack", damage: 2, bleed: 2 } },
  slash: { icon: "🗡️", effect: { kind: "attack", damage: 4 } },
  smash: {
    icon: "💥",
    effect: { kind: "chance", chance: 0.5, then: { kind: "attack", damage: 6 }, else: { kind: "destroyOwnPart", part: "legs" } },
  },
  bribe: { icon: "🃏", effect: { kind: "stealCard", max: 3, onEmpty: "rage" } },
  wrath: { icon: "🔥", effect: { kind: "attack", damage: 8, missChance: 0.5 }, endsRage: true },
  hesitate: { icon: "…", effect: { kind: "nothing" } },
  // El Coloso (docs/diseno/jefe.md). Valores provisionales.
  stomp: { icon: "🦶", effect: { kind: "attack", damage: 6 } },
  discharge: { icon: "⚡", effect: { kind: "attack", damage: 3, condition: "confused" } },
  corrupt_flame: { icon: "☄️", effect: { kind: "attack", damage: 4, condition: "burned" } },
  hydraulic_claw: {
    icon: "🦾",
    effect: { kind: "chance", chance: 0.5, then: { kind: "attack", damage: 5, condition: "broken_bones" }, else: { kind: "attack", damage: 5 } },
  },
  corruption_whisper: { icon: "🌀", effect: { kind: "sanityAll", amount: 2 } },
  system_fault: { icon: "⚙️", effect: { kind: "nothing" } },
  overload: { icon: "💢", effect: { kind: "attack", damage: 10, missChance: 0.5 }, endsRage: true },
};

/** Descripción legible de un efecto, generada a partir de sus parámetros. */
export function describeEnemyEffect(effect: EnemyActionEffect): string {
  const texts = t.enemyEffects;
  switch (effect.kind) {
    case "attack": {
      const parts = [texts.attack(effect.damage)];
      if (effect.bleed) parts.push(texts.bleed(effect.bleed));
      if (effect.condition) parts.push(texts.condition(t.statusEffects[effect.condition].name));
      if (effect.missChance) parts.push(texts.miss(Math.round(effect.missChance * 100)));
      return texts.join(parts);
    }
    case "chance":
      return texts.chance(Math.round(effect.chance * 100), describeEnemyEffect(effect.then), describeEnemyEffect(effect.else));
    case "destroyOwnPart":
      return texts.destroyOwnPart(t.bodyParts[effect.part]);
    case "stealCard":
      return texts.stealCard(effect.max, effect.onEmpty === "rage");
    case "sanityAll":
      return texts.sanityAll(effect.amount);
    case "nothing":
      return texts.nothing;
  }
}
