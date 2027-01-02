import { describe, expect, it } from "vitest";
import { pickWeighted } from "../engine/random";
import { getBossEncounter, getRoomEncounter } from "../run/run";
import { ENEMY_ACTIONS, describeEnemyEffect } from "./enemyActions";
import { BESTIARY_ENEMY_IDS, ENEMY_DEFINITIONS } from "./enemies";

describe("fichas de enemigo", () => {
  it("la elección ponderada reparte según los pesos", () => {
    const entries = [{ id: "a", weight: 1 }, { id: "b", weight: 0 }, { id: "c", weight: 3 }];
    expect([0, 0.249, 0.25, 0.999].map((roll) => pickWeighted(entries, roll).id)).toEqual(["a", "a", "c", "c"]);
  });

  it("cada evento de combate saca su enemigo y el jefe usa su propia ficha", () => {
    expect(getRoomEncounter("prisons_zombies", 0, 7).enemies.every((enemy) => enemy.definitionId === "zombie")).toBe(true);
    expect(getRoomEncounter("prisons_guards", 0, 7).enemies.every((enemy) => enemy.definitionId === "guard")).toBe(true);
    expect(getRoomEncounter("prisons_pantry", 0, 7).enemies).toEqual([]);

    const [boss] = getBossEncounter();
    expect(boss.definitionId).toBe("pursuer_boss");
    expect(boss.parts).toEqual({ head: 0, torso: 150, legs: 0 });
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

  it("las extremidades de una ficha tienen una sola parte y no salen aparte en el bestiario", () => {
    const limbs = Object.values(ENEMY_DEFINITIONS).flatMap((definition) => definition.limbs ?? []).map((id) => ENEMY_DEFINITIONS[id]);
    expect(limbs).toHaveLength(4);
    for (const limb of limbs) {
      expect(limb.limb).toBeDefined();
      expect(limb.parts).toEqual({ head: 0, torso: 12, legs: 0 });
      expect(BESTIARY_ENEMY_IDS).not.toContain(limb.id);
    }
    expect(BESTIARY_ENEMY_IDS).toContain("pursuer_boss");
  });
});
