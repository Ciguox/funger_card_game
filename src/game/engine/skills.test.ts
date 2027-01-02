import { describe, expect, it } from "vitest";
import { CARD_DEFINITIONS } from "../content/cards";
import { EQUIPMENT_COPY_LIMITS, TOME_SKILLS } from "../content/items";
import type { CombatState } from "../model/types";
import { assignLootCard } from "./combat";
import { ally, enemyTurn, fightWith, getEnemy, getMember, makeCard, play, SEEDS, tryPlay } from "./testCombat";

const inHand = (state: CombatState, definitionId: string) => state.hand.filter((card) => card.definitionId === definitionId);
/** Añade cartas a la mano sin pasar por el robo. */
const withHand = (state: CombatState, ...ids: string[]): CombatState => {
  const cards = ids.map((id, index) => makeCard(id, "hero", `extra-${id}-${index}`));
  return { ...state, hand: [...state.hand, ...cards], party: state.party.map((member) => member.id === "hero" ? { ...member, deck: [...member.deck, ...cards] } : member) };
};

describe("Postura defensiva", () => {
  it("duplica la armadura y el porcentaje de las cargas de cualquiera, una vez por ronda", () => {
    const blocked = play(play(fightWith(["basic_block", "shield", "defensive_stance"], { allies: [ally()] }), "basic_block", "ally"), "shield", "ally");
    const braced = play(blocked, "defensive_stance", "ally");
    expect(getMember(braced, "ally").defense).toMatchObject({ armor: 8, charges: 2, percentage: 0.5 });
    const again = withHand(braced, "defensive_stance");
    expect(tryPlay(again, "defensive_stance", "ally").state).toBe(again);
    const next = enemyTurn(again, {});
    expect(getMember(next, "ally")).toMatchObject({ defense: { armor: 0, charges: 0 }, conditions: [] });
  });

  it("no se usa sobre quien no tiene defensas", () => {
    const state = fightWith(["defensive_stance"]);
    const result = tryPlay(state, "defensive_stance", "hero");
    expect(result).toMatchObject({ succeeded: false, state });
    expect(result.message).toContain("defensas");
  });
});

describe("Ataque rápido", () => {
  const deck = ["quick_attack", "potato", "potato", "potato", "potato"].map((id, index) => makeCard(id, "hero", `card-${index}`));
  const seed = SEEDS.find((candidate) => inHand(fightWith([], { seed: candidate, hero: { deck } }), "quick_attack").length === 1)!;

  it("roba tres cartas de su dueño, o las que queden, y nunca a sí misma", () => {
    const state = fightWith([], { seed, hero: { deck } });
    const after = play(state, "quick_attack", "hero");
    expect(after.hand).toHaveLength(4);
    expect(inHand(after, "quick_attack")).toEqual([]);
    expect(getMember(after).discardPile.map((card) => card.definitionId)).toEqual(["quick_attack"]);
  });

  it("no se usa sin cartas que robar ni sobre otro", () => {
    const state = fightWith(["quick_attack"], { allies: [ally(["potato"])] });
    for (const target of ["hero", "ally"]) expect(tryPlay(state, "quick_attack", target)).toMatchObject({ succeeded: false, state });
  });
});

describe("Contraataque", () => {
  it("devuelve al torso el golpe entero, aunque se bloquee", () => {
    const state = play(play(fightWith(["counterattack", "shield"]), "counterattack", "hero"), "shield", "hero");
    const next = enemyTurn(state, { "guard-0": "slash" });
    expect(getMember(next)).toMatchObject({ health: { current: 15 }, conditions: [] });
    expect(getEnemy(next, "guard-0").parts.torso.current).toBe(36);
  });

  it("no devuelve nada si no hay daño, si golpean a otro o si el golpe mata", () => {
    const countered = (health = 15) => play(fightWith(["counterattack"], { enemies: ["owl_cultist"], hero: { health, maxHealth: 15 }, allies: [ally()] }), "counterattack", "hero");
    for (const next of [
      enemyTurn(countered(), { "owl_cultist-0": "night_gaze" }, "hero"),
      enemyTurn(countered(), { "owl_cultist-0": "slash" }, "ally"),
      enemyTurn(countered(4), { "owl_cultist-0": "slash" }, "hero"),
    ]) expect(getEnemy(next, "owl_cultist-0").parts.torso.current).toBe(16);
  });

  it("puede ganar el combate: con botín, se reparte antes de terminar", () => {
    const weak = play(fightWith(["counterattack"], { enemies: ["zombie", "zombie"] }), "counterattack", "hero");
    const wounded = { ...weak, enemies: weak.enemies.map((enemy) => ({ ...enemy, parts: { ...enemy.parts, torso: { current: 1, max: 6 } } })) };
    const next = enemyTurn(wounded, { "zombie-0": "zombie_attack", "zombie-1": "zombie_attack" });
    expect(next.enemies.every((enemy) => enemy.defeated)).toBe(true);
    expect(next.phase).toBe("player");
    expect(next.pendingLoot).toHaveLength(2);
    const done = next.pendingLoot.reduce((state, loot) => assignLootCard(state, loot.cardInstanceId, "hero").state, next);
    expect(done.phase).toBe("victory");
  });
});

describe("Patada baja", () => {
  it("destruye las piernas por 2 de cordura y deja la cabeza expuesta", () => {
    const state = play(fightWith(["low_kick", "short_sword"]), "low_kick", "guard-0", "legs");
    expect(getEnemy(state, "guard-0").parts).toMatchObject({ legs: { current: 0 }, torso: { current: 40 } });
    expect(getMember(state).sanity.current).toBe(13);
    const headshot = play(state, "short_sword", "guard-0", "head");
    expect(headshot.rolls).toEqual([]);
    expect(getEnemy(headshot, "guard-0").parts.head.current).toBe(1);
  });

  it("solo apunta a las piernas, y falla por Oculto", () => {
    const state = fightWith(["low_kick"]);
    expect(tryPlay(state, "low_kick", "guard-0", "torso")).toMatchObject({ succeeded: false, state });
    const results = SEEDS.slice(0, 40).map((seed) => getEnemy(play(fightWith(["low_kick"], { seed, enemies: ["shadow_stalker"] }), "low_kick", "shadow_stalker-0", "legs"), "shadow_stalker-0").parts.legs.current);
    expect(new Set(results)).toEqual(new Set([0, 6]));
  });
});

describe("Devorar, Grito de guerra y Puntería", () => {
  it("Devorar hace 6 de daño y recupera 3 de hambre solo si acierta", () => {
    const hungry = { hunger: 0, maxHunger: 15 };
    const state = play(fightWith(["devour"], { hero: hungry }), "devour", "guard-0", "torso");
    expect(getEnemy(state, "guard-0").parts.torso.current).toBe(34);
    expect(getMember(state)).toMatchObject({ hunger: { current: 3 }, sanity: { current: 14 }, health: { max: 15 } });
    for (const seed of SEEDS.slice(0, 30)) {
      const blind = play(fightWith(["devour"], { seed, hero: { ...hungry, conditions: ["blind"] } }), "devour", "guard-0", "torso");
      expect(getMember(blind).hunger.current).toBe(getEnemy(blind, "guard-0").parts.torso.current === 34 ? 3 : 0);
    }
  });

  it("Grito de guerra atrae gratis a los enemigos, solo hacia su dueño", () => {
    const state = fightWith(["war_cry"], { enemies: ["guard", "guard"], allies: [ally()] });
    expect(tryPlay(state, "war_cry", "ally").state).toBe(state);
    const lured = play(state, "war_cry", "hero");
    expect(lured.enemies.map((enemy) => enemy.intent?.targetCharacterId)).toEqual(["hero", "hero"]);
    expect(getMember(lured).sanity.current).toBe(15);
  });

  it.each([["short_sword", 7], ["spear", 12], ["dark_orb", 0], ["devour", 0]])("Puntería: %s apunta a la cabeza con +%i", (id, bonus) => {
    const state = play(play(fightWith(["marksmanship", id]), "marksmanship", "hero"), id, "guard-0", "head");
    const [roll] = state.rolls;
    expect(roll).toMatchObject({ kind: "d20", bonus });
    if (roll.kind === "d20") expect(roll.success).toBe(roll.value + bonus >= 20);
  });

  it("Puntería no se acumula y dura una ronda", () => {
    const state = play(fightWith(["marksmanship", "marksmanship"]), "marksmanship", "hero");
    expect(tryPlay(state, "marksmanship", "hero").state).toBe(state);
    expect(getMember(enemyTurn(state, {})).conditions).toEqual([]);
  });
});

describe("Robar", () => {
  /** Combate en el que el guardia lleva esa carta. */
  function steal(definitionId: string, hero = {}) {
    for (const seed of SEEDS) {
      const state = play(fightWith(["steal"], { seed, hero }), "steal", "guard-0");
      if (state.hand.some((card) => card.definitionId === definitionId)) return state;
    }
    throw new Error("ninguna semilla da esa carta");
  }

  it("una copia del equipo va a la mano y las demás al descarte, todas en su mazo", () => {
    const state = steal("shield");
    const hero = getMember(state);
    expect(inHand(state, "shield")).toMatchObject([{ ownerId: "hero" }]);
    expect(hero.discardPile.map((card) => card.definitionId)).toEqual(["steal", "shield", "shield", "shield"]);
    expect(hero.deck.filter((card) => card.definitionId === "shield")).toHaveLength(4);
    expect(state.pendingLoot).toEqual([]);
  });

  it("el enemigo no suelta nada al caer y no se le roba dos veces", () => {
    const state = withHand(steal("bandage"), "steal", "blue_sin");
    expect(tryPlay(state, "steal", "guard-0").state).toBe(state);
    const weak = { ...state, enemies: state.enemies.map((enemy) => ({ ...enemy, parts: { ...enemy.parts, torso: { current: 1, max: 40 } } })) };
    const won = play(weak, "blue_sin", "guard-0", "torso");
    expect(won).toMatchObject({ phase: "victory", pendingLoot: [] });
    expect(getMember(won).deck.map((card) => card.definitionId)).toContain("bandage");
  });

  it("lo que no cabe en el mazo queda por repartir", () => {
    const shields = ["a", "b", "c"].map((id) => makeCard("shield", "hero", id));
    // Con la mano de tres, Robar tiene que salir en ella.
    for (const seed of SEEDS) {
      const start = fightWith([], { seed, hero: { deck: [makeCard("steal"), ...shields] } });
      if (inHand(start, "steal").length === 0) continue;
      const state = play(start, "steal", "guard-0");
      if (!state.pendingLoot.length) continue;
      expect(state.pendingLoot).toHaveLength(3);
      expect(getMember(state).deck.filter((card) => card.definitionId === "shield")).toHaveLength(4);
      return;
    }
    throw new Error("ninguna semilla da el Escudo");
  });

  it("no sirve con quien no lleva botín y sobre una ilusión se gasta sin robar", () => {
    const insane = fightWith(["steal"], { hero: { sanity: 0, maxSanity: 15 } });
    const fooled = play(insane, "steal", "illusion:guard-0");
    expect(getEnemy(fooled, "guard-0").robbed).toBeUndefined();
    expect(fooled.illusions).not.toContain("illusion:guard-0");
    expect(getMember(fooled).discardPile).toHaveLength(1);
    const sane = fightWith(["steal"]);
    expect(tryPlay(sane, "steal", "illusion:guard-0").state).toBe(sane);
    const boss = fightWith(["steal"], { enemies: ["containment_pillar"] });
    expect(tryPlay(boss, "steal", "containment_pillar-0").state).toBe(boss);
  });
});

describe("En guardia", () => {
  const deck = ["on_guard", ...Array(9).fill("potato")].map((id: string, index) => makeCard(id, "hero", `card-${index}`));

  it("sale siempre en la primera mano, dentro de las tres cartas", () => {
    for (const seed of SEEDS.slice(0, 60)) {
      const state = fightWith([], { seed, hero: { deck } });
      expect(inHand(state, "on_guard")).toHaveLength(1);
      expect(state.hand).toHaveLength(3);
    }
  });

  it("cambia la mano de todos, cada uno tantas como tenía, y vuelve al acabar el combate", () => {
    const state = fightWith([], { hero: { deck }, allies: [ally(Array(7).fill("beer"))] });
    const before = new Set(state.hand.map((card) => card.instanceId));
    const after = play(state, "on_guard", "hero");
    expect(["hero", "ally"].map((id) => after.hand.filter((card) => card.ownerId === id).length)).toEqual([2, 3]);
    expect(after.hand.some((card) => before.has(card.instanceId))).toBe(false);
    expect(after.consumedCards.map((card) => card.definitionId)).toEqual(["on_guard"]);
    expect(getMember(after).discardPile).toHaveLength(2);
    expect(getMember(after).deck).toHaveLength(10);
    const armed = withHand({ ...after, enemies: after.enemies.map((enemy) => ({ ...enemy, robbed: true, parts: { ...enemy.parts, torso: { current: 1, max: 40 } } })) }, "blue_sin");
    const won = play(armed, "blue_sin", "guard-0", "torso");
    expect(won.phase).toBe("victory");
    expect(getMember(won).drawPile.map((card) => card.definitionId)).toContain("on_guard");
  });

  it("respeta los ataques de los compañeros y no se usa sin otras cartas", () => {
    const alone = fightWith(["on_guard"]);
    expect(tryPlay(alone, "on_guard", "hero")).toMatchObject({ succeeded: false, state: alone });
    const golem = play(fightWith(["summon_elemental", "on_guard", "potato"]), "summon_elemental", "hero");
    expect(inHand(play(golem, "on_guard", "hero"), "unarmed_attack")).toHaveLength(2);
  });
});

describe("Sprintar", () => {
  it("cada uso esquiva un golpe entero, con sus estados y sin gastar defensas", () => {
    const sprinting = play(play(fightWith(["sprint", "sprint", "basic_block"], { enemies: ["zombie", "zombie"] }), "sprint", "hero"), "sprint", "hero");
    expect(getMember(play(sprinting, "basic_block", "hero")).defense).toEqual({ armor: 0, charges: 2, percentage: 0.25, dodges: 2 });
    const next = enemyTurn(sprinting, { "zombie-0": "tear", "zombie-1": "tear" });
    expect(getMember(next)).toMatchObject({ health: { current: 15 }, bleed: 0 });
    expect(getMember(next).defense.dodges ?? 0).toBe(0);
  });

  it("solo evita tantos golpes como usos, y caduca con la ronda", () => {
    const one = play(fightWith(["sprint"], { enemies: ["guard", "guard"] }), "sprint", "hero");
    expect(getMember(enemyTurn(one, { "guard-0": "slash", "guard-1": "slash" })).health.current).toBe(11);
    expect(getMember(enemyTurn(one, {})).defense.dodges ?? 0).toBe(0);
  });

  it("no evita las acciones sin daño, y lo esquivado no se devuelve", () => {
    const gazed = enemyTurn(play(fightWith(["sprint"], { enemies: ["owl_cultist"] }), "sprint", "hero"), { "owl_cultist-0": "night_gaze" });
    expect(getMember(gazed).sanity.current).toBe(13);
    const both = play(play(fightWith(["sprint", "counterattack"]), "sprint", "hero"), "counterattack", "hero");
    expect(getEnemy(enemyTurn(both, { "guard-0": "slash" }), "guard-0").parts.torso.current).toBe(40);
  });
});

it("todas las habilidades del Tomo existen y tienen límite de copias", () => {
  for (const id of TOME_SKILLS) {
    expect(CARD_DEFINITIONS[id], id).toBeDefined();
    expect(EQUIPMENT_COPY_LIMITS[id], id).toBeGreaterThan(0);
  }
});
