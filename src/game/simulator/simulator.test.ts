import { describe, expect, it } from "vitest";
import { MAX_DECK_SIZE } from "../content/items";
import { addSimulatorCard, buildSimulatorEnemies, buildSimulatorParty, createSimulatorMember } from "./simulator";

describe("simulador de combates", () => {
  it("crea integrantes con su mazo inicial y los recursos elegidos, sin empezar a 0 de vida", () => {
    const explorer = { ...createSimulatorMember("explorer"), resources: { health: 0, hunger: 4, sanity: 7 } };
    const [state] = buildSimulatorParty([explorer, createSimulatorMember("ally")]);
    expect(state.deck.map((card) => card.definitionId)).toEqual(createSimulatorMember("explorer").deck);
    expect([state.health.current, state.hunger.current, state.sanity.current]).toEqual([1, 4, 7]);
    expect(new Set(buildSimulatorParty([explorer, explorer]).flatMap((member) => member.deck.map((card) => card.instanceId))).size).toBe(explorer.deck.length * 2);
  });

  it("no deja pasar el mazo de su límite", () => {
    const full = { ...createSimulatorMember("explorer"), deck: Array.from({ length: MAX_DECK_SIZE }, () => "potato") };
    expect(addSimulatorCard(full, "beer")).toBe(full);
    expect(addSimulatorCard(createSimulatorMember("ally"), "beer").deck.at(-1)).toBe("beer");
  });

  it("los accesorios respetan sus dos huecos, sin repetir", () => {
    const deck = ["glasses", "glasses", "greaves", "bracers"].reduce(addSimulatorCard, createSimulatorMember("ally")).deck;
    expect(deck.slice(-2)).toEqual(["glasses", "greaves"]);
    expect(deck).toHaveLength(createSimulatorMember("ally").deck.length + 2);
  });

  it("prepara hasta tres enemigos, y el Coloso siempre entre sus pilares", () => {
    expect(buildSimulatorEnemies(["zombie", "zombie", "guard", "guard"]).map((enemy) => enemy.definitionId)).toEqual(["zombie", "zombie", "guard"]);
    expect(buildSimulatorEnemies(["pursuer_boss"]).map((enemy) => enemy.definitionId)).toEqual(["containment_pillar", "pursuer_boss", "containment_pillar"]);
  });
});
