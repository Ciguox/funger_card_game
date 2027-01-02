import { describe, expect, it } from "vitest";
import type { CharacterState } from "../model/types";
import { NO_DEFENSE } from "./combat";
import { applyCondition, cureEffect, getStatusEffects, tickStatusEffects } from "./statusEffects";

function makeCharacter(overrides: Partial<CharacterState> = {}): CharacterState {
  return {
    id: "hero",
    name: "Explorador",
    alive: true,
    health: { current: 10, max: 10 },
    hunger: { current: 10, max: 10 },
    sanity: { current: 10, max: 10 },
    deck: [],
    drawPile: [],
    discardPile: [],
    defense: NO_DEFENSE,
    bleed: 0,
    conditions: [],
    gangreneLoss: 0,
    nextHandReduction: 0,
    sanityZeroRooms: 0,
    deathCause: null,
    ...overrides,
  };
}

describe("efectos de estado", () => {
  it("huesos rotos quita un tercio de la vida máxima redondeando hacia arriba y no se acumula", () => {
    const broken = applyCondition(makeCharacter(), "broken_bones");
    expect(broken.health).toEqual({ current: 6, max: 6 });
    expect(applyCondition(broken, "broken_bones")).toBe(broken);
  });

  it("la gangrena quita 1 de vida actual y máxima por ronda de combate y la Hierba verde la devuelve", () => {
    const gangrene = applyCondition(makeCharacter(), "gangrene");
    expect(gangrene.health).toEqual({ current: 10, max: 10 });
    expect(tickStatusEffects(gangrene, false).character.health).toEqual({ current: 10, max: 10 });
    const twice = tickStatusEffects(tickStatusEffects(gangrene, true).character, true).character;
    expect(twice).toMatchObject({ health: { current: 8, max: 8 }, gangreneLoss: 2 });
    const hurt = makeCharacter({ health: { current: 2, max: 10 }, conditions: ["gangrene"] });
    const dying = tickStatusEffects(hurt, true).character;
    expect(dying).toMatchObject({ alive: true, health: { current: 1, max: 9 } });
    expect(tickStatusEffects(dying, true).character).toMatchObject({ alive: false, health: { current: 0 } });

    const cured = cureEffect(twice, "gangrene");
    expect(cured).toMatchObject({ conditions: [], gangreneLoss: 0, health: { current: 8, max: 10 } });
  });

  it("el sangrado y el veneno causan su daño y el sangrado pierde una acumulación", () => {
    const tick = tickStatusEffects(makeCharacter({ bleed: 2, conditions: ["poisoned"] }), true);
    expect(tick.bleedDamage).toBe(2);
    expect(tick.poisonDamage).toBe(2);
    expect(tick.character.health.current).toBe(6);
    expect(tick.character.bleed).toBe(1);
  });

  it("fuera de combate el veneno no causa daño, pero sigue activo", () => {
    const tick = tickStatusEffects(makeCharacter({ bleed: 1, conditions: ["poisoned"] }), false);
    expect(tick.poisonDamage).toBe(0);
    expect(tick.character.health.current).toBe(9);
    expect(tick.character.conditions).toEqual(["poisoned"]);
  });

  it("fuera de combate el sangrado no mata: deja al menos 1 de vida", () => {
    const tick = tickStatusEffects(makeCharacter({ bleed: 3, health: { current: 2, max: 10 } }), false);
    expect(tick.character.health.current).toBe(1);
    expect(tick.character.alive).toBe(true);
    expect(tickStatusEffects(makeCharacter({ bleed: 3, health: { current: 2, max: 10 } }), true).character.alive).toBe(false);
  });

  it("muestra Hambre con la barra a cero y los estados sin acumulaciones", () => {
    const effects = getStatusEffects(makeCharacter({ hunger: { current: 0, max: 10 }, conditions: ["blind"] }));
    expect(effects).toEqual([{ id: "starving", value: 1 }, { id: "blind", value: 1 }]);
  });
});
