import { describe, expect, it } from "vitest";
import { createInitialRun, enterRoom, finishRoomCombat, getAvailableRoomIds } from "./run";
import { calculateScore } from "./score";
import type { RunState } from "../model/types";

describe("puntuación final", () => {
  it("suma barras, cartas conservadas, capas y victoria, y aplica el multiplicador de dificultad", () => {
    const base = createInitialRun(7);
    const [first, second] = base.dungeon.floors[0].layers.map((layer) => layer[0]);
    const run: RunState = {
      ...base,
      status: "victory",
      difficulty: "medium",
      completedRoomIds: [first.id, second.id],
      inventory: [{ instanceId: "inv-shield", definitionId: "shield", ownerId: "inventory" }, { instanceId: "inv-beer", definitionId: "beer", ownerId: "inventory" }],
    };
    const score = calculateScore(run);
    // 45 de barras; 4 consumibles del mazo + 1 del inventario + 2 piezas equipadas (espada corta y bloqueo) + 1 escudo guardado.
    expect(score.terms.map(({ id, value }) => [id, value])).toEqual([["vitals", 45], ["cards", 8], ["layers", 20], ["victory", 50]]);
    expect(score.subtotal).toBe(123);
    expect(score.multiplier).toBe(1.5);
    expect(score.total).toBe(185);
    expect(calculateScore({ ...run, status: "defeat", party: [], inventory: [], difficulty: "hard" }).total).toBe(40);
  });
});

describe("equipo guardado", () => {
  it("cada juego de copias vale un punto, también incompleto, y los consumibles cuentan de uno en uno", () => {
    const points = (...stored: [string, number][]) => {
      const inventory = stored.flatMap(([definitionId, count]) => Array.from({ length: count }, (_, index) => ({ instanceId: `${definitionId}-${index}`, definitionId, ownerId: "inventory" })));
      return calculateScore({ ...createInitialRun(7), party: [], inventory }).terms.find(({ id }) => id === "cards")!.value;
    };
    expect([1, 4, 5, 8].map((copies) => points(["shield", copies]))).toEqual([1, 1, 2, 2]);
    expect(points(["shield", 4], ["blue_sin", 1], ["spear", 3])).toBe(3);
    expect(points(["potato", 4])).toBe(4);
  });
});

describe("muertes", () => {
  it("los muertos en combate salen del grupo con sus cartas y se cuentan", () => {
    const run = createInitialRun(11);
    const ally = { ...run.party[0], id: "ally", alive: false };
    const finished = finishRoomCombat(run, "victory", [run.party[0], ally], run.seed);
    expect(finished.party.map((member) => member.id)).toEqual(["explorer"]);
    expect(finished.deathCount).toBe(1);
  });

  it("un muerto fuera de combate sale del grupo al entrar en la siguiente sala, y sin supervivientes la partida termina", () => {
    const run = createInitialRun(11);
    const roomId = getAvailableRoomIds(run)[0];
    const withDead = { ...run, party: [...run.party, { ...run.party[0], id: "ally", alive: false }] };
    const next = enterRoom(withDead, roomId);
    expect(next.party.map((member) => member.id)).toEqual(["explorer"]);
    expect(next.deathCount).toBe(1);
    const allDead = enterRoom({ ...run, party: [{ ...run.party[0], alive: false }] }, roomId);
    expect(allDead.party).toEqual([]);
    expect(allDead.status).toBe("defeat");
  });
});
