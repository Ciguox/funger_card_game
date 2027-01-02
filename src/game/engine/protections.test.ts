import { describe, expect, it } from "vitest";
import { ally, enemyTurn, fightWith, getMember, play } from "./testCombat";

describe("protecciones", () => {
  it("la armadura mental absorbe la cordura que quitan los enemigos y se gasta", () => {
    const warded = play(play(fightWith(["cloth_tunic", "trench_coat"], { enemies: ["owl_cultist", "owl_cultist"], allies: [ally()] }), "cloth_tunic", "hero"), "trench_coat", "hero");
    expect(getMember(warded).defense).toMatchObject({ armor: 6, mindArmor: 2 });
    // Cada canto quita 1 a todos.
    const chanted = enemyTurn(warded, { "owl_cultist-0": "chant", "owl_cultist-1": "chant" });
    expect(chanted.party.map((member) => member.sanity.current)).toEqual([15, 13]);
    const gazed = enemyTurn(warded, { "owl_cultist-0": "night_gaze", "owl_cultist-1": "night_gaze" }, "hero");
    expect(getMember(gazed).sanity.current).toBe(13);
    expect(getMember(gazed).defense.mindArmor ?? 0).toBe(0);
  });

  it("no abarata los hechizos ni la duplica Postura defensiva", () => {
    const warded = play(fightWith(["soul_eater_necklace", "fire_bolt", "defensive_stance"]), "soul_eater_necklace", "hero");
    expect(getMember(play(warded, "fire_bolt", "guard-0", "torso"))).toMatchObject({ sanity: { current: 14 }, defense: { mindArmor: 2 } });
    expect(() => play(warded, "defensive_stance", "hero")).toThrow("defensas");
  });

  it("la Armadura de acero aplica primero sus cargas y luego su armadura", () => {
    const state = play(fightWith(["steel_armor"]), "steel_armor", "hero");
    // 8 × 0,75 = 6, menos 4 de armadura.
    expect(getMember(enemyTurn(state, { "guard-0": "judgment" })).health.current).toBe(13);
  });

  it("el Casco de acero evita Confuso, pero no el resto del golpe, y solo esa ronda", () => {
    const state = play(fightWith(["steel_helmet"]), "steel_helmet", "hero");
    const shocked = enemyTurn(state, { "guard-0": "discharge" });
    expect(getMember(shocked)).toMatchObject({ health: { current: 15 }, conditions: [] });
    expect(getMember(enemyTurn(shocked, { "guard-0": "discharge" })).conditions).toEqual(["confused"]);
  });
});
