import { describe, expect, it } from "vitest";
import { getBossRoomEncounter } from "../run/run";
import { getLootRecipientError, getSkillError, startCombat } from "./combat";
import { getCardDefinition } from "../content/cards";
import { getWeaponConflict } from "./deck";
import { ally, enemyTurn, fightWith, getEnemy, getMember, makeCard, play, SEEDS, tryPlay } from "./testCombat";

describe("hechizos de daño", () => {
  it.each([["fire_bolt", 5, 1, "burned"], ["inflict_wounds", 15, 4, "gangrene"]] as const)("%s cuesta cordura y causa su estado en la parte golpeada", (id, damage, cost, condition) => {
    const state = play(fightWith([id]), id, "guard-0", "torso");
    expect(getEnemy(state, "guard-0").parts.torso.current).toBe(40 - damage);
    expect(getEnemy(state, "guard-0").afflictions).toMatchObject({ torso: { conditions: [condition] }, legs: { conditions: [] } });
    expect(getMember(state)).toMatchObject({ sanity: { current: 15 - cost }, hunger: { current: 15 } });
  });

  it("sin cordura no se pueden lanzar; con menos que el coste, se paga la que haya", () => {
    const broke = fightWith(["dark_orb"], { hero: { sanity: 0, maxSanity: 15 } });
    expect(tryPlay(broke, "dark_orb", "guard-0", "torso")).toMatchObject({ succeeded: false, state: broke });
    expect(getMember(play(fightWith(["dark_orb"], { hero: { sanity: 1, maxSanity: 15 } }), "dark_orb", "guard-0", "torso")).sanity.current).toBe(0);
  });

  it("el hambre a cero no los debilita ni quita vida máxima", () => {
    const state = play(fightWith(["dark_orb"], { hero: { hunger: 0, maxHunger: 15 } }), "dark_orb", "guard-0", "torso");
    expect(getEnemy(state, "guard-0").parts.torso.current).toBe(30);
    expect(getMember(state).health.max).toBe(15);
  });

  it("ni Oculto ni la Ceguera hacen fallar al Orbe oscuro", () => {
    for (const seed of SEEDS.slice(0, 40)) {
      const state = play(fightWith(["dark_orb"], { seed, enemies: ["shadow_stalker"], hero: { conditions: ["blind"] } }), "dark_orb", "shadow_stalker-0", "torso");
      expect(getEnemy(state, "shadow_stalker-0").parts.torso.current).toBe(8);
      expect(state.rolls).toEqual([]);
    }
  });

  it("caben en un mazo con una lanza", () => {
    expect(getWeaponConflict([makeCard("spear")], ["fire_bolt", "low_kick", "devour"])).toBeNull();
  });

  it("Llamar al enjambre cura 2 solo si acierta, sin pasar del máximo", () => {
    const wounded = { health: 10, maxHealth: 15 };
    expect(getMember(play(fightWith(["call_swarm"], { hero: wounded }), "call_swarm", "guard-0", "torso")).health.current).toBe(12);
    expect(getMember(play(fightWith(["call_swarm"]), "call_swarm", "guard-0", "torso")).health.current).toBe(15);
    for (const seed of SEEDS.slice(0, 40)) {
      const state = play(fightWith(["call_swarm"], { seed, hero: { ...wounded, conditions: ["blind"] } }), "call_swarm", "guard-0", "torso");
      expect(getMember(state).health.current).toBe(getEnemy(state, "guard-0").parts.torso.current === 36 ? 12 : 10);
    }
  });
});

describe("Ceguera en los enemigos", () => {
  const blinded = (seed: number) => play(fightWith(["call_crows"], { seed, enemies: ["owl_leader"] }), "call_crows", "owl_leader-0", "torso");

  it("la causan los cuervos y hace fallar la mitad de los ataques, con su moneda", () => {
    const hits = SEEDS.filter((seed) => {
      const state = enemyTurn(blinded(seed), { "owl_leader-0": "slash" });
      const hit = getMember(state).health.current < 15;
      expect(state.rolls).toMatchObject([{ kind: "coin", ownerId: "owl_leader-0", meaning: "hit", heads: hit }]);
      expect(getEnemy(state, "owl_leader-0").conditions).toContain("blind");
      return hit;
    }).length;
    expect(hits / SEEDS.length).toBeGreaterThan(0.4);
    expect(hits / SEEDS.length).toBeLessThan(0.6);
  });

  it("no hace fallar lo que afecta a todo el grupo", () => {
    for (const seed of SEEDS.slice(0, 20)) {
      const state = enemyTurn(blinded(seed), { "owl_leader-0": "chant" });
      expect(getMember(state).sanity.current).toBe(11);
      expect(state.rolls).toEqual([]);
    }
  });

  it("también hace fallar los robos", () => {
    const results = SEEDS.slice(0, 40).map((seed) => {
      const start = play(fightWith(["call_crows", "potato", "potato", "potato", "potato"], { seed, enemies: ["guard"] , hero: { deck: ["call_crows", "potato", "potato"].map((id, index) => makeCard(id, "hero", `c${index}`)) } }), "call_crows", "guard-0", "torso");
      return getEnemy(enemyTurn(start, { "guard-0": "bribe" }), "guard-0").stealCount;
    });
    expect(new Set(results)).toEqual(new Set([0, 1]));
  });
});

describe("Llamar a la plaga", () => {
  it("golpea la parte elegida y el torso de los demás, y todos pierden su acción", () => {
    const state = play(fightWith(["call_plague"], { enemies: ["guard", "guard", "zombie"] }), "call_plague", "guard-1", "legs");
    expect(state.enemies.map(({ parts }) => [parts.torso.current, parts.legs.current])).toEqual([[38, 10], [40, 8], [4, 3]]);
    expect(state.enemies.every((enemy) => enemy.conditions.includes("confused"))).toBe(true);
    const next = enemyTurn(state, { "guard-0": "slash", "guard-1": "slash", "zombie-2": "tear" });
    expect(getMember(next).health.current).toBe(15);
    expect(next.enemies.some((enemy) => enemy.conditions.includes("confused"))).toBe(false);
  });

  it("alcanza los tentáculos del Coloso, pero no los pilares, y su cuerpo no se confunde", () => {
    const boss = startCombat([{ id: "hero", name: "Ana", sanity: 15, deck: [makeCard("call_plague")] }], getBossRoomEncounter(), 1729);
    const body = boss.enemies.find((enemy) => enemy.definitionId === "pursuer_boss")!;
    const state = play(boss, "call_plague", body.id, "torso");
    for (const enemy of state.enemies) {
      const isPillar = enemy.definitionId === "containment_pillar";
      expect(enemy.parts.torso.max - enemy.parts.torso.current, enemy.name).toBe(isPillar ? 0 : 2);
      expect(enemy.conditions.includes("confused"), enemy.name).toBe(enemy.hostId !== undefined);
    }
  });
});

describe("hechizos de apoyo", () => {
  it("Feromonas dirige a todos los enemigos contra el elegido durante una ronda", () => {
    const start = fightWith(["pheromones"], { enemies: ["guard", "guard", "guard"], allies: [ally()] });
    const lured = play(start, "pheromones", "ally");
    expect(getMember(lured).sanity.current).toBe(14);
    expect(lured.enemies.every((enemy) => enemy.intent?.targetCharacterId === "ally")).toBe(true);
    const next = enemyTurn(lured, { "guard-0": "slash", "guard-1": "slash", "guard-2": "slash" });
    expect([getMember(next).health.current, getMember(next, "ally").health.current]).toEqual([15, 3]);
    expect(getMember(next, "ally").conditions).not.toContain("lure");
  });

  it("solo atrae uno a la vez y no se repite sobre el mismo", () => {
    const first = play(fightWith(["pheromones", "pheromones"], { allies: [ally()] }), "pheromones", "ally");
    expect(tryPlay(first, "pheromones", "ally").state).toBe(first);
    const second = play(first, "pheromones", "hero");
    expect(second.party.map((member) => member.conditions.includes("lure"))).toEqual([true, false]);
  });

  it("Susurros amorosos cura 8 a uno; los curativos, 4 a cada vivo, sin pasar del máximo", () => {
    const options = { hero: { health: 13, maxHealth: 15 }, allies: [ally([], { health: 2, maxHealth: 15 })] };
    const loving = play(fightWith(["loving_whispers"], options), "loving_whispers", "ally");
    expect(loving.party.map((member) => member.health.current)).toEqual([13, 10]);
    expect(getMember(loving).sanity.current).toBe(12);
    const healing = play(fightWith(["healing_whispers"], options), "healing_whispers", "ally");
    expect(healing.party.map((member) => member.health.current)).toEqual([15, 6]);
    expect(healing.consumedCards).toEqual([]);
  });

  it("no se cura a quien está sano ni se revive a un muerto", () => {
    const state = fightWith(["loving_whispers"], { allies: [ally([], { health: 0, maxHealth: 15 })] });
    expect(getMember(state, "ally").alive).toBe(false);
    for (const target of ["hero", "ally"]) expect(tryPlay(state, "loving_whispers", target)).toMatchObject({ succeeded: false, state });
  });
});

describe("compañeros", () => {
  it("el Gólem cuesta 5 de vida, llega con la vida máxima de quien lo invoca y da dos ataques gratis", () => {
    const state = play(fightWith(["summon_elemental"], { hero: { health: 12, maxHealth: 15 } }), "summon_elemental", "hero");
    const golem = state.party[1];
    expect(getMember(state).health.current).toBe(7);
    expect(golem).toMatchObject({ companion: "blood_golem", health: { current: 15, max: 15 }, hunger: { max: 0 }, sanity: { max: 0 }, deck: [] });
    expect(state.hand.filter((card) => card.ownerId === golem.id)).toHaveLength(2);
    const attacked = play(state, "unarmed_attack", "guard-0", "torso");
    expect(getEnemy(attacked, "guard-0").parts.torso.current).toBe(37);
    expect(attacked.party[1].health.max).toBe(15);
    expect(attacked.consumedCards).toHaveLength(1);
    // La que queda se acumula con las dos del turno siguiente.
    expect(enemyTurn(attacked, {}).hand.filter((card) => card.ownerId === golem.id)).toHaveLength(3);
  });

  it("no se invoca si costaría la vida ni con el grupo completo", () => {
    const weak = fightWith(["summon_elemental"], { hero: { health: 5, maxHealth: 15 } });
    expect(tryPlay(weak, "summon_elemental", "hero")).toMatchObject({ succeeded: false, state: weak });
    const full = fightWith(["summon_elemental"], { allies: ["a", "b", "c"].map((id) => ally([], { id })) });
    expect(tryPlay(full, "summon_elemental", "hero")).toMatchObject({ succeeded: false, state: full });
  });

  it("la Nigromancia somete a un no muerto la mitad de las veces, sin botín", () => {
    const results = SEEDS.map((seed) => play(fightWith(["necromancy"], { seed, enemies: ["zombie", "guard"] }), "necromancy", "zombie-0"));
    const raised = results.filter((state) => state.party.length === 2);
    expect(raised.length / results.length).toBeGreaterThan(0.4);
    expect(raised.length / results.length).toBeLessThan(0.6);
    for (const state of results) {
      const success = state.party.length === 2;
      expect(getEnemy(state, "zombie-0").defeated).toBe(success);
      expect(state.pendingLoot).toEqual([]);
      expect(getMember(state).sanity.current).toBe(12);
      expect(state.rolls).toMatchObject([{ kind: "coin", heads: success }]);
    }
    expect(raised[0].party[1]).toMatchObject({ companion: "zombie", health: { current: 10, max: 10 }, hunger: { max: 15 }, sanity: { max: 0 } });
    const tired = play(raised[0], "unarmed_attack", "guard-1", "torso");
    expect(tired.party[1].hunger.current).toBe(14);
  });

  it("la Nigromancia no sirve con los vivos, y someter al último enemigo gana el combate", () => {
    const state = fightWith(["necromancy"]);
    expect(tryPlay(state, "necromancy", "guard-0")).toMatchObject({ succeeded: false, state });
    const results = SEEDS.slice(0, 30).map((seed) => play(fightWith(["necromancy"], { seed, enemies: ["zombie"] }), "necromancy", "zombie-0").phase);
    expect(new Set(results)).toEqual(new Set(["player", "victory"]));
  });

  it("no reciben botín y, si solo quedan ellos, el grupo está derrotado", () => {
    const state = play(fightWith(["summon_elemental"], { hero: { health: 6, maxHealth: 15 } }), "summon_elemental", "hero");
    expect(getLootRecipientError(state, state.party[1].id)).not.toBeNull();
    expect(enemyTurn(state, { "guard-0": "slash" }, "hero").phase).toBe("defeat");
  });
});

it("las habilidades sin efecto explican por qué", () => {
  const definition = getCardDefinition("defensive_stance");
  if (definition.kind !== "skill") throw new Error("tipo inesperado");
  expect(getSkillError(definition, getMember(fightWith([])), "hero")).toContain("defensas");
});
