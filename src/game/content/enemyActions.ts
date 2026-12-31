import type { EnemyActionDefinition, EnemyActionEffect, EnemyActionId } from "../model/types";
import { t } from "../../i18n";
import { getEnemyDefinition } from "./enemies";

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
  // Enemigos por región (docs/diseno/enemigos.md). Valores provisionales.
  hound_bite: { icon: "🦷", effect: { kind: "attack", damage: 3 } },
  hound_snap: { icon: "🩸", effect: { kind: "attack", damage: 2, bleed: 2 } },
  hound_howl: { icon: "🌕", effect: { kind: "sanityAll", amount: 1 } },
  snake_lash: { icon: "🐍", effect: { kind: "attack", damage: 2, condition: "poisoned" } },
  stone_gaze: { icon: "🗿", effect: { kind: "chance", chance: 0.5, then: { kind: "attack", damage: 0, condition: "confused" }, else: { kind: "nothing" } } },
  hiss: { icon: "🌀", effect: { kind: "attack", damage: 1, sanity: 2 } },
  thrust: { icon: "🗡️", effect: { kind: "attack", damage: 5 } },
  command_shout: { icon: "📯", effect: { kind: "enrageAllies" } },
  prayer: { icon: "🙏", effect: { kind: "heal", amount: 6, target: "mostWounded" } },
  anathema: { icon: "🕯️", effect: { kind: "sanityAll", amount: 2 } },
  censer: { icon: "🔥", effect: { kind: "attack", damage: 3, condition: "burned" } },
  vampire_bite: { icon: "🦇", effect: { kind: "attack", damage: 1, hunger: 1 } },
  screech: { icon: "📢", effect: { kind: "chance", chance: 0.5, then: { kind: "attack", damage: 0, condition: "confused" }, else: { kind: "nothing" } } },
  dive: { icon: "⚔️", effect: { kind: "attack", damage: 2 } },
  colony_call: {
    icon: "🦇",
    effect: { kind: "summon", enemy: "bat", otherwise: { kind: "chance", chance: 0.5, then: { kind: "attack", damage: 0, condition: "confused" }, else: { kind: "nothing" } } },
  },
  great_vampire_bite: { icon: "🩸", effect: { kind: "attack", damage: 3, hunger: 2 } },
  deafening_screech: { icon: "📢", effect: { kind: "sanityAll", amount: 2 } },
  wolf_bite: { icon: "🦷", effect: { kind: "attack", damage: 4 } },
  wolf_tear: { icon: "🩸", effect: { kind: "attack", damage: 2, bleed: 3 } },
  pack_howl: { icon: "🐺", effect: { kind: "enrageAllies" } },
  feral_snap: { icon: "💢", effect: { kind: "attack", damage: 8, missChance: 0.5 }, endsRage: true },
  ritual_sickle: { icon: "🌙", effect: { kind: "attack", damage: 4 } },
  night_gaze: { icon: "🦉", effect: { kind: "attack", damage: 0, sanity: 2 } },
  chant: { icon: "🎶", effect: { kind: "sanityAll", amount: 1 } },
  ecstasy: { icon: "💢", effect: { kind: "attack", damage: 8, missChance: 0.5 }, endsRage: true },
  ceremonial_sickle: { icon: "🌙", effect: { kind: "attack", damage: 6, bleed: 2 } },
  owl_vision: { icon: "👁️", effect: { kind: "sanityAll", amount: 2 } },
  leader_ecstasy: { icon: "💢", effect: { kind: "attack", damage: 10, missChance: 0.5 }, endsRage: true },
  rooted_slash: { icon: "🗡️", effect: { kind: "attack", damage: 4 } },
  spores: { icon: "🍄", effect: { kind: "attack", damage: 2, condition: "poisoned" } },
  roots: { icon: "🌿", effect: { kind: "stealCard", max: 3, onEmpty: "rage" } },
  shadow_meld: { icon: "🌑", effect: { kind: "hide" } },
  dark_claw: { icon: "🩸", effect: { kind: "attack", damage: 5, bleed: 2 } },
  shadow_whisper: { icon: "🌀", effect: { kind: "attack", damage: 0, sanity: 2 } },
  pick_strike: { icon: "⛏️", effect: { kind: "attack", damage: 5 } },
  cave_in_lament: { icon: "💀", effect: { kind: "sanityAll", amount: 2 } },
  icy_touch: { icon: "❄️", effect: { kind: "attack", damage: 2, sanity: 2 } },
  club_smash: {
    icon: "🏏",
    effect: { kind: "chance", chance: 0.5, then: { kind: "attack", damage: 6, condition: "broken_bones" }, else: { kind: "attack", damage: 6 } },
  },
  dweller_stomp: { icon: "🦶", effect: { kind: "attack", damage: 5 } },
  roar: { icon: "📢", effect: { kind: "sanityAll", amount: 1 } },
  fury: { icon: "💢", effect: { kind: "attack", damage: 12, missChance: 0.5 }, endsRage: true },
  yellow_sign: { icon: "🟡", effect: { kind: "attack", damage: 0, sanity: 3 } },
  ceremonial_dagger: { icon: "🗡️", effect: { kind: "attack", damage: 4, condition: "poisoned" } },
  yellow_flame: { icon: "🔥", effect: { kind: "attack", damage: 3, condition: "burned" } },
  red_punch: { icon: "👊", effect: { kind: "attack", damage: 6 } },
  burning_skin: { icon: "🔥", effect: { kind: "attack", damage: 4, condition: "burned" } },
  blinding_steam: {
    icon: "♨️",
    effect: { kind: "chance", chance: 0.5, then: { kind: "attack", damage: 3, condition: "blind" }, else: { kind: "attack", damage: 3 } },
  },
  venom_bite: { icon: "🐍", effect: { kind: "attack", damage: 3, condition: "poisoned" } },
  tail_whip: { icon: "🦎", effect: { kind: "attack", damage: 6 } },
  regenerate: { icon: "💚", effect: { kind: "heal", amount: 6, target: "self" } },
  brutal_tear: { icon: "🩸", effect: { kind: "attack", damage: 3, bleed: 3 } },
  blood_vomit: { icon: "🦠", effect: { kind: "attack", damage: 2, condition: "gangrene" } },
  scalpel: { icon: "🔪", effect: { kind: "attack", damage: 4, bleed: 2 } },
  extraction: { icon: "🧪", effect: { kind: "attack", damage: 3, hunger: 2 } },
  plunder: { icon: "🃏", effect: { kind: "stealCard", max: 3, onEmpty: "rage" } },
  butchery: { icon: "💢", effect: { kind: "attack", damage: 10, missChance: 0.5 }, endsRage: true },
  swarm: { icon: "🪰", effect: { kind: "sanityAll", amount: 2 } },
  infected_sting: { icon: "🤢", effect: { kind: "attack", damage: 3, condition: "poisoned" } },
  rot: { icon: "🦠", effect: { kind: "attack", damage: 3, condition: "gangrene" } },
  plague: { icon: "💢", effect: { kind: "attack", damage: 10, missChance: 0.5 }, endsRage: true },
  psychic_pulse: { icon: "🧠", effect: { kind: "attack", damage: 0, sanity: 3 } },
  absorption: { icon: "💚", effect: { kind: "heal", amount: 6, target: "self" } },
  mental_scream: { icon: "📢", effect: { kind: "chance", chance: 0.5, then: { kind: "attack", damage: 0, condition: "confused" }, else: { kind: "nothing" } } },
  grow: { icon: "💚", effect: { kind: "heal", amount: 4, target: "self" } },
  heartbeat: { icon: "💓", effect: { kind: "sanityAll", amount: 1 } },
  tendril: { icon: "🦠", effect: { kind: "attack", damage: 3, condition: "gangrene" } },
  hydraulic_fist: { icon: "👊", effect: { kind: "attack", damage: 7 } },
  overheat: {
    icon: "♨️",
    effect: { kind: "chance", chance: 0.5, then: { kind: "attack", damage: 8 }, else: { kind: "destroyOwnPart", part: "legs" } },
  },
  judgment: { icon: "⚖️", effect: { kind: "attack", damage: 8 } },
  radiance: {
    icon: "✨",
    effect: { kind: "chance", chance: 0.5, then: { kind: "attack", damage: 3, condition: "blind" }, else: { kind: "attack", damage: 3 } },
  },
  hymn: { icon: "🎶", effect: { kind: "sanityAll", amount: 3 } },
  divine_wrath: { icon: "💢", effect: { kind: "attack", damage: 12, missChance: 0.5 }, endsRage: true },
};

/** Descripción legible de un efecto, generada a partir de sus parámetros. */
export function describeEnemyEffect(effect: EnemyActionEffect): string {
  const texts = t.enemyEffects;
  switch (effect.kind) {
    case "attack": {
      const parts = effect.damage > 0 ? [texts.attack(effect.damage)] : [];
      if (effect.sanity) parts.push(texts.targetSanity(effect.sanity));
      if (effect.hunger) parts.push(texts.targetHunger(effect.hunger));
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
    case "heal":
      return texts.heal(effect.amount, effect.target === "self");
    case "enrageAllies":
      return texts.enrageAllies;
    case "summon":
      return texts.summon(getEnemyDefinition(effect.enemy).name, describeEnemyEffect(effect.otherwise));
    case "hide":
      return texts.hide;
    case "nothing":
      return texts.nothing;
  }
}
