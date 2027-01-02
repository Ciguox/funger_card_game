import { describe, expect, it } from "vitest";
import { getEnemyDefinition } from "../content/enemies";
import { CHEST_WEAPONS, EQUIPMENT_COPY_LIMITS } from "../content/items";
import type { CardInstance, CombatSetupCharacter, CombatState, EnemyState } from "../model/types";
import { getBossRoomEncounter } from "../run/run";
import { assignLootCard, endPlayerPhase, getLootRecipientError, playCard, resolveEnemyPhase, startCombat, storeUnassignedLoot } from "./combat";
import { getWeaponConflict } from "./deck";

const PARTS = { head: 5, torso: 40, legs: 10 };
const SEEDS = Array.from({ length: 300 }, (_, index) => index * 7919 + 1);

function makeCard(definitionId: string, instanceId = `card-${definitionId}`): CardInstance {
  return { instanceId, definitionId, ownerId: "hero" };
}

function fight(weapon: string, { seed = 1729, parts = PARTS, hero = {}, enemies = 1, definitionId = "guard" }: {
  seed?: number; parts?: typeof PARTS; hero?: Partial<CombatSetupCharacter>; enemies?: number; definitionId?: string;
} = {}): CombatState {
  return startCombat(
    [{ id: "hero", name: "Explorador", health: 30, deck: [makeCard(weapon)], ...hero }],
    Array.from({ length: enemies }, (_, index) => ({ id: `enemy-${index}`, definitionId, name: `Guardia ${index}`, parts })),
    seed,
  );
}

const strike = (state: CombatState, weapon: string, part: "head" | "torso" | "legs" = "torso", enemyId = "enemy-0") => playCard(state, `card-${weapon}`, enemyId, part).state;
const passRound = (state: CombatState) => resolveEnemyPhase(endPlayerPhase(state).state).state;
const withEnemy = (state: CombatState, change: Partial<EnemyState>): CombatState => ({ ...state, enemies: state.enemies.map((enemy, index) => index === 0 ? { ...enemy, ...change } : enemy) });
const lostHealth = (state: CombatState, before: CombatState) => state.enemies.flatMap((enemy, index) => (["head", "torso", "legs"] as const)
  .map((part) => before.enemies[index].parts[part].current - enemy.parts[part].current)).filter((lost) => lost > 0);

describe("daño y coste de las armas", () => {
  it("el coste de hambre es el del arma y, si no alcanza, gasta lo que queda con el daño entero", () => {
    expect(strike(fight("blue_sin"), "blue_sin").party[0].hunger.current).toBe(7);
    const short = strike(fight("blue_sin", { hero: { hunger: 1, maxHunger: 10 } }), "blue_sin");
    expect(short.party[0].hunger.current).toBe(0);
    expect(short.enemies[0].parts.torso.current).toBe(28);
    expect(short.party[0].health.max).toBe(30);
  });

  it("la Espada del Este hace de 6 a 12 y la semilla decide cuánto", () => {
    const damages = SEEDS.map((seed) => 40 - strike(fight("eastern_sword", { seed }), "eastern_sword").enemies[0].parts.torso.current);
    expect([...new Set(damages)].sort((a, b) => a - b)).toEqual([6, 7, 8, 9, 10, 11, 12]);
    expect(strike(fight("eastern_sword"), "eastern_sword")).toEqual(strike(fight("eastern_sword"), "eastern_sword"));
  });

  it("las Tijeras de hueso fallan la mitad de las veces, con su moneda", () => {
    const results = SEEDS.map((seed) => strike(fight("bone_shears", { seed }), "bone_shears"));
    for (const state of results) {
      expect(state.rolls).toHaveLength(1);
      expect(state.rolls[0]).toMatchObject({ kind: "coin", meaning: "hit", heads: state.enemies[0].parts.torso.current === 28 });
    }
    const hits = results.filter((state) => state.enemies[0].parts.torso.current === 28).length;
    expect(hits / SEEDS.length).toBeGreaterThan(0.4);
    expect(hits / SEEDS.length).toBeLessThan(0.6);
  });

  it("el Arco corto suma 5 a la tirada de la cabeza", () => {
    for (const seed of SEEDS.slice(0, 60)) {
      const state = strike(fight("short_bow", { seed }), "short_bow", "head");
      const [roll] = state.rolls;
      expect(roll).toMatchObject({ kind: "d20", bonus: 5, success: roll.kind === "d20" && roll.value >= 15 });
      expect(state.enemies[0].parts.head.current).toBe(roll.kind === "d20" && roll.success ? 3 : 5);
    }
  });

  it("Miasma cura a quien la usa sin pasar del máximo", () => {
    expect(strike(fight("miasma", { hero: { health: 10, maxHealth: 15 } }), "miasma").party[0].health.current).toBe(12);
    expect(strike(fight("miasma", { hero: { health: 14, maxHealth: 15 } }), "miasma").party[0].health.current).toBe(15);
  });

  it("el Brazo esquelético roba una carta de su dueño, aunque falle", () => {
    const deck = [makeCard("skeletal_arm"), ...["a", "b", "c", "d"].map((id) => makeCard("potato", id))];
    const seed = SEEDS.find((candidate) => fight("skeletal_arm", { seed: candidate, hero: { deck } }).hand.some((card) => card.definitionId === "skeletal_arm"))!;
    const state = fight("skeletal_arm", { seed, hero: { deck } });
    for (const part of ["torso", "head"] as const) {
      const after = strike(state, "skeletal_arm", part);
      expect(after.hand).toHaveLength(state.hand.length);
      expect(after.party[0].drawPile).toHaveLength(state.party[0].drawPile.length - 1);
      expect(after.party[0].discardPile.map((card) => card.definitionId)).toEqual(["skeletal_arm"]);
    }
  });
});

describe("Hoz de guerra", () => {
  it("golpea la parte elegida y otras dos, nunca la cabeza de quien conserva las piernas", () => {
    for (const seed of SEEDS.slice(0, 80)) {
      const before = fight("war_scythe", { seed, enemies: 3 });
      const after = strike(before, "war_scythe");
      expect(lostHealth(after, before)).toEqual([3, 3, 3]);
      expect(after.enemies[0].parts.torso.current).toBe(37);
      expect(after.enemies.every((enemy) => enemy.parts.head.current === 5)).toBe(true);
    }
  });

  it("con un solo enemigo alcanza las partes que le queden, sin repetir", () => {
    const whole = fight("war_scythe");
    expect(lostHealth(strike(whole, "war_scythe"), whole)).toEqual([3, 3]);
    const legless = withEnemy(whole, { parts: { ...whole.enemies[0].parts, legs: { current: 0, max: 10 } } });
    expect(lostHealth(strike(legless, "war_scythe"), legless)).toEqual([3, 3]);
  });
});

describe("estados en los enemigos", () => {
  it("el sangrado se acumula, daña el torso al empezar la fase enemiga y pierde una acumulación", () => {
    const hit = strike(fight("morning_star", { hero: { deck: [makeCard("morning_star"), makeCard("scimitar")] } }), "morning_star");
    const twice = strike(hit, "scimitar");
    expect(twice.enemies[0].bleed).toBe(5);
    const next = passRound(twice);
    expect(next.enemies[0].parts.torso.current).toBe(40 - 12 - 5);
    expect(next.enemies[0].bleed).toBe(4);
  });

  it("el veneno de la Lanza ritual hace 2 de daño cada ronda y no se acumula", () => {
    const hit = strike(fight("ritual_spear", { hero: { deck: [makeCard("ritual_spear"), makeCard("ritual_spear", "other")] } }), "ritual_spear");
    const twice = playCard(hit, "other", "enemy-0", "torso").state;
    expect(twice.enemies[0].conditions).toEqual(["poisoned"]);
    expect(passRound(passRound(twice)).enemies[0].parts.torso.current).toBe(40 - 16 - 4);
  });

  it("la gangrena quita 3 de vida máxima al torso una sola vez, sin bajar de 1", () => {
    const hit = strike(fight("sergal_spear", { hero: { deck: [makeCard("sergal_spear"), makeCard("sergal_spear", "other")] } }), "sergal_spear", "legs");
    expect(hit.enemies[0].parts.torso).toEqual({ current: 37, max: 37 });
    expect(playCard(hit, "other", "enemy-0", "torso").state.enemies[0].parts.torso).toEqual({ current: 29, max: 37 });
    const weak = strike(fight("sergal_spear", { parts: { head: 5, torso: 2, legs: 10 } }), "sergal_spear", "legs");
    expect(weak.enemies[0].parts.torso).toEqual({ current: 1, max: 1 });
    expect(weak.enemies[0].defeated).toBe(false);
  });

  it("la Maza confunde cerca del 25% de las veces y el Cuchillo gangrena cerca del 50%, con moneda", () => {
    const rate = (weapon: string, id: "confused" | "gangrene") => SEEDS.filter((seed) => strike(fight(weapon, { seed }), weapon).enemies[0].conditions.includes(id)).length / SEEDS.length;
    expect(rate("iron_mace", "confused")).toBeGreaterThan(0.17);
    expect(rate("iron_mace", "confused")).toBeLessThan(0.33);
    expect(rate("butcher_knife", "gangrene")).toBeGreaterThan(0.4);
    expect(rate("butcher_knife", "gangrene")).toBeLessThan(0.6);
    expect(strike(fight("butcher_knife"), "butcher_knife").rolls).toMatchObject([{ kind: "coin", meaning: "chance" }]);
    expect(strike(fight("iron_mace"), "iron_mace").rolls).toEqual([]);
  });

  it("un enemigo confuso no actúa y deja de estarlo", () => {
    const seed = SEEDS.find((candidate) => strike(fight("iron_mace", { seed: candidate }), "iron_mace").enemies[0].conditions.includes("confused"))!;
    const next = passRound(strike(fight("iron_mace", { seed }), "iron_mace"));
    expect(next.log).toContain("Guardia 0 está confuso y no actúa.");
    expect(next.enemies[0].conditions).toEqual([]);
    expect(next.party[0].health.current).toBe(30);
  });

  it("un ataque fallido no causa estados", () => {
    const seed = SEEDS.find((candidate) => strike(fight("scimitar", { seed: candidate, hero: { conditions: ["blind"] } }), "scimitar").enemies[0].parts.torso.current === 40)!;
    const missed = strike(fight("scimitar", { seed, hero: { conditions: ["blind"] } }), "scimitar");
    expect(missed.enemies[0].bleed).toBe(0);
    expect(missed.party[0].hunger.current).toBe(9);
  });

  it("no afectan a los pilares, no confunden al cuerpo del Coloso y un tentáculo cortado los pierde", () => {
    const hero: CombatSetupCharacter = { id: "hero", name: "Explorador", health: 30, deck: [makeCard("ritual_spear")] };
    const boss = startCombat([hero], getBossRoomEncounter(), 7, true);
    const pillar = boss.enemies.find((enemy) => getEnemyDefinition(enemy.definitionId).structure)!;
    expect(strike(boss, "ritual_spear", "torso", pillar.id).enemies.find((enemy) => enemy.id === pillar.id)?.conditions).toEqual([]);

    const body = boss.enemies.find((enemy) => getEnemyDefinition(enemy.definitionId).limbs)!;
    for (const seed of SEEDS.slice(0, 40)) {
      const maced = startCombat([{ ...hero, deck: [makeCard("iron_mace")] }], getBossRoomEncounter(), seed, true);
      expect(strike(maced, "iron_mace", "torso", body.id).enemies.find((enemy) => enemy.id === body.id)?.conditions).toEqual([]);
    }

    const limb = boss.enemies.find((enemy) => enemy.hostId)!;
    const sick = { ...boss, enemies: boss.enemies.map((enemy) => enemy.id === limb.id ? { ...enemy, bleed: 2, conditions: ["gangrene" as const], parts: { ...enemy.parts, torso: { current: 2, max: 9 } } } : enemy) };
    const cut = passRound(sick).enemies.find((enemy) => enemy.id === limb.id)!;
    expect(cut).toMatchObject({ defeated: true, bleed: 0, conditions: [], parts: { torso: { current: 0, max: 12 } } });
  });
});

describe("botín", () => {
  /** El enemigo muere por sangrado al empezar su fase y suelta una pieza de equipo. */
  function bleedOut(enemies = 1): CombatState {
    for (const seed of SEEDS) {
      const state = fight("axe", { seed, enemies });
      const after = passRound(withEnemy(state, { bleed: 3, parts: { ...state.enemies[0].parts, torso: { current: 3, max: 40 } } }));
      const loot = after.hand.find((card) => card.instanceId === after.pendingLoot[0]?.cardInstanceId);
      if (loot && ["long_sword", "shield"].includes(loot.definitionId)) return after;
    }
    throw new Error("ninguna semilla suelta equipo");
  }

  it("morir por sangrado suelta el botín, con todas las copias del equipo, y repartirlo acaba el combate", () => {
    const state = bleedOut();
    expect(state.enemies[0].defeated).toBe(true);
    expect(state.phase).toBe("player");
    expect(state.pendingLoot).toHaveLength(4);
    expect(new Set(state.pendingLoot.map((loot) => loot.cardInstanceId)).size).toBe(4);
    const assigned = state.pendingLoot.slice(0, 3).reduce((current, loot) => assignLootCard(current, loot.cardInstanceId, "hero").state, state);
    expect(assigned.phase).toBe("player");
    const stored = storeUnassignedLoot(assigned, state.pendingLoot[3].cardInstanceId);
    expect(stored.card?.ownerId).toBe("inventory");
    expect(stored.result.state.phase).toBe("victory");
    expect(stored.result.state.party[0].deck).toHaveLength(4);
  });

  it("si queda otro enemigo, el combate sigue y el botín espera en la fase del jugador", () => {
    const state = bleedOut(2);
    expect(state.round).toBe(2);
    expect(state.pendingLoot).toHaveLength(4);
    expect(endPlayerPhase(state).succeeded).toBe(false);
  });

  it("sin botín que repartir, morir por sangrado gana el combate", () => {
    const boss = startCombat([{ id: "hero", name: "Explorador", deck: [makeCard("axe")] }], getBossRoomEncounter(), 7, true);
    const dying = { ...boss, enemies: boss.enemies.map((enemy) => getEnemyDefinition(enemy.definitionId).limbs ? { ...enemy, bleed: 5, parts: { ...enemy.parts, torso: { current: 5, max: 150 } } } : enemy) };
    expect(passRound(dying).phase).toBe("victory");
  });
});

describe("armas exclusivas", () => {
  const deck = (...ids: string[]) => ids.map((id, index) => makeCard(id, `${id}-${index}`));

  it("una lanza no convive con otras armas, pero sí con sus copias, bloqueos y Dagas", () => {
    expect(getWeaponConflict(deck("short_sword"), ["spear"])).toBe("Lanza");
    expect(getWeaponConflict(deck("spear"), ["axe"])).toBe("Lanza");
    expect(getWeaponConflict(deck("spear"), ["ritual_spear"])).not.toBeNull();
    expect(getWeaponConflict([], ["spear", "axe"])).toBe("Lanza");
    expect(getWeaponConflict(deck("spear", "basic_block"), ["spear", "dagger", "shield", "potato"])).toBeNull();
    expect(getWeaponConflict(deck("dagger", "shield"), ["spear"])).toBeNull();
    expect(getWeaponConflict(deck("short_sword", "axe"), ["long_sword"])).toBeNull();
  });

  it("el botín tampoco puede saltarse la regla", () => {
    expect(getLootRecipientError(fight("spear"), "hero", "long_sword")).toContain("Lanza");
    expect(getLootRecipientError(fight("spear"), "hero", "shield")).toBeNull();
  });

  it("todas las armas de los cofres son equipo con límite de copias", () => {
    for (const id of CHEST_WEAPONS) expect(EQUIPMENT_COPY_LIMITS[id], id).toBeGreaterThan(0);
  });
});
