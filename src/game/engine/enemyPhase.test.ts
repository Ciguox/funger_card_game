import { describe, expect, it } from "vitest";
import { ENEMY_DEFINITIONS } from "../content/enemies";
import type { BodyPartName, CombatState } from "../model/types";
import { assignLootCard, discardUnassignedLoot, endPlayerPhase, resolveEnemyPhase, storeUnassignedLoot } from "./combat";
import { ally, enemyTurn, fightWith, getEnemy, getMember, makeCard, play, SEEDS } from "./testCombat";

const wound = (state: CombatState, id: string, part: BodyPartName, lost: number): CombatState => ({
  ...state,
  enemies: state.enemies.map((enemy) => enemy.id === id ? { ...enemy, parts: { ...enemy.parts, [part]: { ...enemy.parts[part], current: enemy.parts[part].max - lost } } } : enemy),
});
const kill = (state: CombatState, id: string): CombatState => ({ ...state, party: state.party.map((member) => member.id === id ? { ...member, alive: false, health: { ...member.health, current: 0 } } : member) });

describe("robo de cartas del mazo", () => {
  it("al vaciarse el mazo de robo se barajan los descartes, sin perder ni repetir cartas", () => {
    let state = fightWith(Array(4).fill("short_sword"));
    for (let used = 0; used < 3; used += 1) state = play(state, "short_sword", "guard-0", "torso");
    const next = enemyTurn(state, {});
    const hero = getMember(next);
    expect([next.hand.length, hero.drawPile.length, hero.discardPile.length]).toEqual([3, 1, 0]);
    expect(new Set([...next.hand, ...hero.drawPile].map((card) => card.instanceId)).size).toBe(4);
  });
});

describe("Ira", () => {
  it("perder una parte enfurece solo a quien reacciona a ello, y su ataque se ve ya", () => {
    const { rageAction } = ENEMY_DEFINITIONS.sergeant;
    expect(getEnemy(play(fightWith(["low_kick"], { enemies: ["sergeant"] }), "low_kick", "sergeant-0", "legs"), "sergeant-0")).toMatchObject({ rage: true, intent: { action: rageAction } });
    expect(getEnemy(play(fightWith(["low_kick"]), "low_kick", "guard-0", "legs"), "guard-0").rage).toBe(false);
  });

  it("el ataque de Ira falla la mitad de las veces, según su moneda, y la termina", () => {
    const results = SEEDS.map((seed) => {
      const start = fightWith([], { seed });
      const state = enemyTurn({ ...start, enemies: start.enemies.map((enemy) => ({ ...enemy, rage: true })) }, { "guard-0": "wrath" });
      const hit = getMember(state).health.current === 7;
      if (!hit) expect(getMember(state).health.current).toBe(15);
      expect(state.rolls).toMatchObject([{ kind: "coin", meaning: "hit", heads: hit }]);
      expect(getEnemy(state, "guard-0").rage).toBe(false);
      return hit;
    });
    const rate = results.filter(Boolean).length / results.length;
    expect(rate).toBeGreaterThan(0.4);
    expect(rate).toBeLessThan(0.6);
  });

  it("si su objetivo ha muerto, un Habitante enfurecido tampoco elige a quien lleva la Corona", () => {
    const start = fightWith(["low_kick"], { enemies: ["cave_dweller"], hero: { accessories: [makeCard("stone_crown")] }, allies: [ally(), ally([], { id: "third", name: "Eva" })] });
    const state = kill({ ...start, enemies: start.enemies.map((enemy) => ({ ...enemy, intent: { ...enemy.intent!, targetCharacterId: "ally" } })) }, "ally");
    expect(getEnemy(play(state, "low_kick", "cave_dweller-0", "legs"), "cave_dweller-0").intent?.targetCharacterId).toBe("third");
  });
});

describe("Regenerar", () => {
  it("cura solo a quien lo usa y no devuelve las partes destruidas", () => {
    const start = fightWith([], { enemies: ["lizard_man", "guard"] });
    const { legs } = ENEMY_DEFINITIONS.lizard_man.parts;
    const state = enemyTurn(wound(wound(wound(start, "lizard_man-0", "torso", 8), "lizard_man-0", "legs", legs), "guard-1", "torso", 20), { "lizard_man-0": "regenerate" });
    const lizard = getEnemy(state, "lizard_man-0").parts;
    expect(lizard.torso.max - lizard.torso.current).toBe(2);
    expect(lizard.legs.current).toBe(0);
    expect(getEnemy(state, "guard-1").parts.torso.current).toBe(20);
  });
});

describe("cartas robadas por los enemigos", () => {
  it("roba hasta tres y cada robo deja una carta menos en la siguiente mano", () => {
    let state = fightWith(Array(15).fill("potato"));
    const hands: number[] = [];
    for (let round = 0; round < 4; round += 1) {
      const held = state.hand.length;
      state = enemyTurn(state, { "guard-0": "bribe" });
      // La mano se conserva entre rondas: se cuenta lo robado.
      hands.push(state.hand.length - held);
    }
    expect(hands).toEqual([2, 2, 2, 3]);
    expect(getEnemy(state, "guard-0")).toMatchObject({ stealCount: 3, rage: false });
  });

  it("sin cartas en el mazo de robo toma una del descarte; sin ninguna, entra en Ira", () => {
    const robbed = enemyTurn(play(fightWith(["short_sword"]), "short_sword", "guard-0", "torso"), { "guard-0": "bribe" });
    expect(getEnemy(robbed, "guard-0").stolenCards.map((card) => card.definitionId)).toEqual(["short_sword"]);
    expect(getEnemy(enemyTurn(fightWith([]), { "guard-0": "bribe" }), "guard-0").rage).toBe(true);
  });
});

describe("integrantes caídos", () => {
  it("quien iba a atacar a un caído golpea a otro, y a los caídos no les afecta nada", () => {
    const state = enemyTurn(fightWith([], { enemies: ["guard", "guard"], allies: [ally([], { health: 4 })] }), { "guard-0": "slash", "guard-1": "slash" }, "ally");
    expect(getMember(state, "ally").alive).toBe(false);
    expect(getMember(state).health.current).toBe(11);
    const howled = enemyTurn(state, { "guard-0": "hound_howl" });
    expect(getMember(howled).sanity.current).toBe(14);
    expect(getMember(howled, "ally").sanity.current).toBe(15);
  });

  it("quien muere de inanición deja su carne a otro integrante", () => {
    const state = play(fightWith(["short_sword"], { hero: { health: 1, maxHealth: 1, hunger: 0 }, allies: [ally()] }), "short_sword", "guard-0", "torso");
    expect(state.phase).toBe("player");
    expect(state.hand).toMatchObject([{ definitionId: "meat", ownerId: "ally" }]);
    expect(getMember(state, "ally").deck).toEqual(state.hand);
  });
});

it("rechaza sin cambios lo que no toca en cada fase y el botín que no existe", () => {
  const player = fightWith(["potato"]);
  const enemy = endPlayerPhase(player).state;
  expect(resolveEnemyPhase(player)).toMatchObject({ succeeded: false, state: player });
  for (const state of [player, enemy]) {
    for (const result of [assignLootCard(state, "nada", "hero"), discardUnassignedLoot(state, "nada"), storeUnassignedLoot(state, "nada").result, ...(state === enemy ? [endPlayerPhase(state)] : [])]) {
      expect(result.succeeded).toBe(false);
      expect(result.state).toBe(state);
    }
  }
});
