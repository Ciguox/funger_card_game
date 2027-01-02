import { describe, expect, it } from "vitest";
import { createCharacterState } from "../run/run";
import type { CombatSetupCharacter } from "../model/types";
import { getLootRecipientError, resolveEnemyPhase, endPlayerPhase } from "./combat";
import { withAccessories } from "./accessories";
import { ally, enemyTurn, fightWith, getEnemy, getMember, makeCard, play, SEEDS, tryPlay } from "./testCombat";

const wearing = (...ids: string[]): Partial<CombatSetupCharacter> => ({ accessories: ids.map((id) => makeCard(id)) });

describe("accesorios en combate", () => {
  it("las Gafas repiten una vez la tirada fallida de la cabeza, y solo esa", () => {
    for (const seed of SEEDS.slice(0, 80)) {
      const { rolls } = play(fightWith(["spear"], { seed, hero: wearing("glasses") }), "spear", "guard-0", "head");
      const successes = rolls.map((roll) => roll.kind === "d20" && roll.success);
      expect([[true], [false, true], [false, false]]).toContainEqual(successes);
    }
  });

  it("las Gafas también repiten la moneda de la Ceguera: falla una de cada cuatro", () => {
    const misses = SEEDS.filter((seed) => getEnemy(play(fightWith(["short_sword"], { seed, hero: { ...wearing("glasses"), conditions: ["blind"] } }), "short_sword", "guard-0", "torso"), "guard-0").parts.torso.current === 40).length;
    expect(misses / SEEDS.length).toBeGreaterThan(0.17);
    expect(misses / SEEDS.length).toBeLessThan(0.33);
  });

  it("con Brazales no le roban cartas ni el enemigo entra en Ira", () => {
    const state = enemyTurn(fightWith(["potato"], { hero: wearing("bracers") }), { "guard-0": "bribe" });
    expect(getEnemy(state, "guard-0")).toMatchObject({ stealCount: 0, rage: false });
    expect(getMember(state).nextHandReduction).toBe(0);
  });

  it.each([["greaves", "constriction", "broken_bones"], ["thorn_ring", "venom_bite", "poisoned"], ["penance_armor", "rot", "gangrene"]] as const)("%s evita el estado de %s, no su daño", (accessory, action, condition) => {
    for (const seed of SEEDS.slice(0, 20)) {
      const member = getMember(enemyTurn(fightWith([], { seed, hero: wearing(accessory) }), { "guard-0": action }));
      expect(member.conditions).not.toContain(condition);
      expect(member.health.current).toBeLessThan(15);
      expect(member.health.max).toBe(15);
    }
  });

  it("el Anillo de la sangre quieta evita el sangrado nuevo, pero no cura el que ya tenía", () => {
    expect(getMember(enemyTurn(fightWith([], { hero: wearing("still_blood_ring") }), { "guard-0": "tear" }))).toMatchObject({ bleed: 0, health: { current: 13 } });
    expect(getMember(fightWith([], { hero: { ...wearing("still_blood_ring"), bleed: 2 } })).bleed).toBe(2);
  });

  it("el Anillo de la ira cura 1 con el primer acierto de cada ronda", () => {
    const start = fightWith(["short_sword", "short_sword", "short_sword"], { hero: { ...wearing("wrath_ring"), health: 5, maxHealth: 15 } });
    const twice = play(play(start, "short_sword", "guard-0", "torso"), "short_sword", "guard-0", "torso");
    expect(getMember(twice).health.current).toBe(6);
    expect(getMember(play(enemyTurn(twice, {}), "short_sword", "guard-0", "torso")).health.current).toBe(7);
  });

  it("la Piedra de mago recupera 1 de cordura por ronda sin pasar del máximo", () => {
    const start = (sanity: number) => fightWith([], { hero: { ...wearing("mage_stone"), sanity, maxSanity: 15 } });
    expect(getMember(start(5)).sanity.current).toBe(5);
    expect(getMember(enemyTurn(start(5), {})).sanity.current).toBe(6);
    expect(getMember(enemyTurn(start(15), {})).sanity.current).toBe(15);
  });

  it("los Habitantes no atacan a quien lleva la Corona, salvo con una Provocación", () => {
    for (const seed of SEEDS.slice(0, 40)) {
      const pair = fightWith(["pheromones"], { seed, enemies: ["cave_dweller"], hero: wearing("stone_crown"), allies: [ally()] });
      expect(pair.enemies[0].intent?.targetCharacterId).toBe("ally");
      expect(play(pair, "pheromones", "hero").enemies[0].intent?.targetCharacterId).toBe("hero");
      // Solo, únicamente le queda el Rugido, que absorbe la armadura mental de la Corona.
      const alone = fightWith([], { seed, enemies: ["cave_dweller"], hero: wearing("stone_crown") });
      expect(["roar", "hesitate"]).toContain(alone.enemies[0].intent?.action);
      expect(getMember(resolveEnemyPhase(endPlayerPhase(alone).state).state)).toMatchObject({ health: { current: 15 }, sanity: { current: 15 }, defense: { mindArmor: 1 } });
    }
  });

  it("la Penitencia reduce el golpe a la mitad antes que las defensas y cobra 1 de vida por ronda", () => {
    const start = fightWith(["cloth_wraps"], { hero: wearing("penance_armor") });
    expect(getMember(enemyTurn(start, { "guard-0": "hydraulic_fist" })).health.current).toBe(11);
    expect(getMember(enemyTurn(play(start, "cloth_wraps", "hero"), { "guard-0": "hydraulic_fist" })).health.current).toBe(14);
    const dying = enemyTurn(fightWith([], { hero: { ...wearing("penance_armor"), health: 1, maxHealth: 15 } }), {});
    expect(dying.phase).toBe("defeat");
  });

  it("no se juega ni se asigna durante el combate", () => {
    const state = fightWith(["glasses"]);
    expect(tryPlay(state, "glasses", "hero")).toMatchObject({ succeeded: false, state });
    expect(getLootRecipientError(state, "hero", "glasses")).not.toBeNull();
  });
});

describe("vida y cordura máximas", () => {
  it("ponérselo no cura y quitárselo baja lo actual al nuevo máximo", () => {
    const bare = createCharacterState("hero", "Ana", []);
    const worn = withAccessories(bare, [makeCard("still_blood_ring"), makeCard("greaves")]);
    expect(worn).toMatchObject({ health: { current: 15, max: 19 }, sanity: { current: 15, max: 17 } });
    expect(withAccessories({ ...worn, health: { current: 18, max: 19 } }, [])).toMatchObject({ health: { current: 15, max: 15 }, sanity: { current: 15, max: 15 } });
    expect(withAccessories({ ...worn, health: { current: 2, max: 2 } }, []).health).toEqual({ current: 1, max: 1 });
  });
});
