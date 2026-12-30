import { describe, expect, it } from "vitest";
import { pickWeighted } from "../engine/random";
import { getBossEncounter, getRoomEncounter } from "../run/run";
import { ENEMY_ACTIONS, describeEnemyEffect } from "./enemyActions";
import { ENEMY_DEFINITIONS } from "./enemies";

describe("fichas de enemigo", () => {
  it("la elección ponderada reproduce los umbrales 33/66/99 que usaba el motor", () => {
    const legacy = (roll: number, actions: [string, string, string]) => roll < 33 ? actions[0] : roll < 66 ? actions[1] : roll < 99 ? actions[2] : "hesitate";
    for (let index = 0; index < 1000; index += 1) {
      const value = index / 1000;
      const roll = Math.floor(value * 100);
      expect(pickWeighted(ENEMY_DEFINITIONS.zombie.actions, value).action).toBe(legacy(roll, ["zombie_attack", "lament", "tear"]));
      expect(pickWeighted(ENEMY_DEFINITIONS.guard.actions, value).action).toBe(legacy(roll, ["slash", "smash", "bribe"]));
    }
  });

  it("cada sala de combate saca su enemigo y el jefe usa su propia ficha", () => {
    expect(getRoomEncounter("hall_combat", 0, 7, "prisons").enemies.every((enemy) => enemy.definitionId === "zombie")).toBe(true);
    expect(getRoomEncounter("cell_combat", 0, 7, "prisons").enemies.every((enemy) => enemy.definitionId === "guard")).toBe(true);
    expect(getRoomEncounter("pantry", 0, 7, "prisons").enemies).toEqual([]);

    const [boss] = getBossEncounter();
    expect(boss.definitionId).toBe("pursuer_boss");
    expect(boss.parts).toEqual({ head: 15, torso: 120, legs: 30 });
  });

  it("genera la descripción de cada acción a partir de sus parámetros", () => {
    expect(describeEnemyEffect(ENEMY_ACTIONS.tear.effect)).toBe("Inflige 2 de daño a un integrante; añade 2 acumulaciones de sangrado.");
    expect(describeEnemyEffect(ENEMY_ACTIONS.wrath.effect)).toBe("Inflige 8 de daño a un integrante; tiene un 50% de probabilidad de fallar.");
    expect(describeEnemyEffect(ENEMY_ACTIONS.smash.effect)).toBe("50%: Inflige 6 de daño a un integrante. Si no: Se destruye su propia parte: piernas.");
  });

  it("todas las acciones de las fichas existen en el catálogo", () => {
    for (const definition of Object.values(ENEMY_DEFINITIONS)) {
      for (const { action } of definition.actions) expect(ENEMY_ACTIONS[action]).toBeDefined();
      if (definition.rageAction) expect(ENEMY_ACTIONS[definition.rageAction]).toBeDefined();
    }
  });
});
