import { describe, expect, it } from "vitest";
import { createInitialRun, getBossEncounter, getBossRoomEncounter, moveCards } from "../run/run";
import type { CombatSetupCharacter, CombatSetupEnemy, CombatState } from "../model/types";
import { getEventEffect } from "../content/events";
import { ROOM_DEFINITIONS } from "../content/rooms";
import { endPlayerPhase, resolveEnemyPhase, startCombat } from "./combat";
import { enemyTurn, fightWith, getEnemy, getMember, makeCard, play, SEEDS, tryPlay } from "./testCombat";

const wearing = (...ids: string[]): Partial<CombatSetupCharacter> => ({ accessories: ids.map((id) => makeCard(id)) });

describe("almas", () => {
  it("el Cuervo suma de 1 a 3 de daño, solo en la parte elegida", () => {
    const damages = SEEDS.slice(0, 60).map((seed) => {
      const state = play(fightWith(["war_scythe"], { seed, enemies: ["guard", "guard"], hero: wearing("crowmauler_soul") }), "war_scythe", "guard-0", "torso");
      const lost = state.enemies.flatMap((enemy) => Object.values(enemy.parts).map((part) => part.max - part.current)).filter((amount) => amount > 0);
      expect(lost.slice(1)).toEqual([3, 3]);
      return lost[0];
    });
    expect(new Set(damages)).toEqual(new Set([4, 5, 6]));
  });

  it("el hambre también reduce a la mitad el daño del Cuervo", () => {
    for (const seed of SEEDS.slice(0, 20)) {
      const state = play(fightWith(["short_sword"], { seed, hero: { ...wearing("crowmauler_soul"), hunger: 0, maxHunger: 15 } }), "short_sword", "guard-0", "torso");
      expect([2, 3]).toContain(40 - getEnemy(state, "guard-0").parts.torso.current);
    }
  });

  it.each([["slash", 3], ["judgment", 6], ["vampire_bite", 0]] as const)("con Shakespeare, %s quita %i", (action, damage) => {
    expect(getMember(enemyTurn(fightWith([], { hero: wearing("shakespeare_soul") }), { "guard-0": action })).health.current).toBe(15 - damage);
  });

  it("la Bruja negra envenena con las armas, además de sus propios estados, pero no con hechizos ni habilidades", () => {
    const hit = (id: string) => getEnemy(play(fightWith([id], { hero: wearing("black_witch_soul") }), id, "guard-0", "torso"), "guard-0").afflictions;
    expect(hit("short_sword")).toMatchObject({ torso: { conditions: ["poisoned"] }, legs: { conditions: [] } });
    expect(hit("sergal_spear").torso.conditions).toEqual(["gangrene", "poisoned"]);
    expect(hit("ritual_spear").torso.conditions).toEqual(["poisoned"]);
    expect(hit("fire_bolt").torso.conditions).toEqual(["burned"]);
    expect(hit("devour").torso.conditions).toEqual([]);
  });

  it("la Culebra cura al ponérsela y evita después los mismos estados; se puede quitar", () => {
    const initial = createInitialRun(7);
    const [hero] = initial.party;
    const sick = { ...initial, inventory: [{ ...makeCard("salmonsnake_soul", "inventory"), instanceId: "soul" }], party: [{ ...hero, bleed: 3, conditions: ["gangrene" as const, "poisoned" as const], gangreneLoss: 2, health: { current: 9, max: 13 } }] };
    const cured = moveCards(sick, ["soul"], hero.id);
    expect(cured.party[0]).toMatchObject({ bleed: 0, conditions: ["poisoned"], gangreneLoss: 0, health: { current: 9, max: 15 } });
    expect(moveCards(cured, ["soul"], "inventory").inventory).toHaveLength(1);
    for (const action of ["rot", "censer", "tear"] as const) {
      expect(getMember(enemyTurn(fightWith([], { hero: wearing("salmonsnake_soul") }), { "guard-0": action }))).toMatchObject({ bleed: 0, conditions: [] });
    }
  });
});

describe("Muñeca extraña", () => {
  it("sale en las Celdas, no en los cofres", () => {
    expect(ROOM_DEFINITIONS.prisons_cell.events.map(({ event }) => event)).toContain("prisons_doll");
    expect(getEventEffect("prisons_doll")).toMatchObject({ pool: ["strange_doll"] });
    for (const chest of ["chest", "laboratory_chest"] as const) expect(getEventEffect(chest)).not.toMatchObject({ pool: expect.arrayContaining(["strange_doll"]) });
  });

  const owner = (deck: string[] = []): CombatSetupCharacter => ({ id: "hero", name: "Ana", health: 50, hunger: 15, sanity: 15, deck: deck.map((id, index) => makeCard(id, "hero", `c${index}`)), ...wearing("strange_doll", "glasses") });
  const memories = (state: CombatState) => getMember(state).deck.filter((card) => card.definitionId === "special_memory").length;
  const passRound = (state: CombatState) => resolveEnemyPhase(endPlayerPhase(state).state).state;

  it.each([["su sala", getBossRoomEncounter], ["una emboscada", getBossEncounter]])("se convierte en tres cartas en %s", (_, getEnemies) => {
    const state = startCombat([owner(Array(6).fill("potato"))], getEnemies(), 7, true);
    const hero = getMember(state);
    expect(hero.accessories?.map((card) => card.definitionId)).toEqual(["glasses"]);
    expect(memories(state)).toBe(3);
    expect([...state.hand, ...hero.drawPile]).toHaveLength(9);
  });

  it("no cambia en un combate normal, y sí cuando el jefe irrumpe en él", () => {
    const zombie: CombatSetupEnemy = { id: "zombie", definitionId: "guard", name: "Guardia", parts: { head: 5, torso: 40, legs: 10 } };
    const start = startCombat([owner()], [zombie], 7);
    expect(memories(start)).toBe(0);
    const arrived = resolveEnemyPhase(endPlayerPhase(start).state, { roundsElapsed: 49, roundLimit: 50, boss: getBossEncounter()[0] }).state;
    expect(arrived.bossArrived).toBe(true);
    // Con el mazo vacío, se roban en la misma mano.
    expect(arrived.hand.map((card) => card.definitionId)).toEqual(Array(3).fill("special_memory"));
  });

  it("un recuerdo quita al Coloso los ataques de la ronda y se gasta", () => {
    const start = startCombat([owner()], getBossEncounter(), 7, true);
    const doubting = play(start, "special_memory", "hero");
    expect(memories(doubting)).toBe(2);
    // Otro en la misma ronda no haría nada.
    expect(tryPlay(doubting, "special_memory", "hero")).toMatchObject({ succeeded: false, state: doubting });
    const next = passRound(doubting);
    expect(getMember(next).health.current).toBe(50);
    expect(getMember(passRound(start)).health.current).toBeLessThan(50);
    expect(getMember(passRound(next)).health.current).toBeLessThan(50);
  });

  it("no sirve contra otros enemigos", () => {
    const state = fightWith(["special_memory"]);
    expect(tryPlay(state, "special_memory", "hero")).toMatchObject({ succeeded: false, state });
  });
});
