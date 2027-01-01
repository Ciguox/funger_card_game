import { describe, expect, it } from "vitest";
import { enterDebugRoom, markDebugUsed } from "../debug/debug";
import type { RunState } from "../model/types";
import { abandonRun, createInitialRun, enterRoom, finishRoomCombat, getAvailableRoomIds, getSacrificesLeft, resolveRoomInteraction, resumeRun } from "./run";
import { calculateScore } from "./score";
import { summarizeRun } from "./summary";

const inCombat = () => enterDebugRoom(createInitialRun(7), "prisons_corridor", "prisons_zombies");

/** Pierde el combate con todo el grupo muerto por la causa indicada. */
function loseCombat(run: RunState, deathCause: "combat" | "starvation", enemyIds: string[] = []) {
  const party = run.party.map((member) => ({ ...member, alive: false, health: { ...member.health, current: 0 }, deathCause }));
  return finishRoomCombat(run, "defeat", party, run.seed, 2, false, enemyIds);
}

describe("final de la partida", () => {
  it("abandonar cuenta como la derrota de todo el grupo, también en combate, y no cambia una partida terminada", () => {
    const abandoned = abandonRun(inCombat());
    expect(abandoned).toMatchObject({ status: "defeat", party: [], deathCount: 1, pendingRoomInteraction: null, defeat: { cause: "abandoned", enemyIds: [] } });
    expect(calculateScore(abandoned).terms.find((term) => term.id === "vitals")?.value).toBe(0);
    expect(abandonRun(abandoned)).toBe(abandoned);
    const won: RunState = { ...createInitialRun(7), status: "victory" };
    expect(abandonRun(won)).toBe(won);
  });

  it("registra si se perdió en combate, y contra quién, o por inanición", () => {
    expect(loseCombat(inCombat(), "combat", ["zombie", "zombie", "hound"]).defeat).toEqual({ cause: "combat", enemyIds: ["zombie", "hound"] });
    expect(loseCombat(inCombat(), "starvation").defeat?.cause).toBe("starvation");
    const run = inCombat();
    expect(finishRoomCombat(run, "victory", run.party, run.seed).defeat).toBeUndefined();
  });

  it("registra la huida del último integrante por falta de cordura", () => {
    const start = createInitialRun(7);
    const run = { ...start, party: start.party.map((member) => ({ ...member, sanity: { ...member.sanity, current: 0 }, sanityZeroRooms: 2 })) };
    const next = enterRoom(run, getAvailableRoomIds(run)[0]);
    expect(next).toMatchObject({ status: "defeat", fledCount: 1, deathCount: 0, defeat: { cause: "fled", enemyIds: [] } });
  });
});

describe("resumen de la partida", () => {
  it("recoge el resultado, la ruta en orden y los pisos alcanzados", () => {
    const start = createInitialRun(7);
    const first = enterRoom(start, getAvailableRoomIds(start)[0]);
    const run = abandonRun({ ...first, difficulty: "hard", bossPursuitRounds: 12 });
    const room = start.dungeon.floors[0].layers[0].find((candidate) => candidate.id === first.currentRoomId)!;
    expect(summarizeRun(run)).toMatchObject({
      seed: start.dungeon.seed,
      difficulty: "hard",
      victory: false,
      defeat: { cause: "abandoned", enemyIds: [] },
      score: calculateScore(run).total,
      bossRounds: 12,
      bossRoundLimit: 40,
      regions: ["prisons"],
      route: [{ type: room.type, event: room.event, floor: 0, layer: 0 }],
      deaths: 1,
      fled: 0,
      debugUsed: false,
    });
  });

  it("una victoria no lleva causa de derrota, y las partidas de depuración quedan marcadas", () => {
    const marked = markDebugUsed({ ...createInitialRun(7), status: "victory" });
    expect(summarizeRun(marked)).toMatchObject({ victory: true, defeat: null, debugUsed: true });
    expect(markDebugUsed(marked)).toBe(marked);
  });
});

describe("continuar una partida", () => {
  it("cierra una conversación ya terminada y deja abiertos los demás eventos", () => {
    const talking = enterDebugRoom(createInitialRun(7), "prisons_cell", "prisons_prisoner");
    expect(resumeRun(talking)).toBe(talking);
    const betrayed = resolveRoomInteraction(talking, { kind: "betray" }).run;
    expect(betrayed.pendingRoomInteraction).not.toBeNull();
    expect(resumeRun(betrayed).pendingRoomInteraction).toBeNull();
  });
});

describe("sacrificios restantes", () => {
  it("descuenta las cartas ofrecidas y es cero sin un altar abierto", () => {
    const run = enterDebugRoom(createInitialRun(7), "prisons_corridor", "altar");
    expect(getSacrificesLeft(run)).toBe(3);
    expect(getSacrificesLeft(resolveRoomInteraction(run, { kind: "sacrifice", cardId: run.party[0].deck[0].instanceId }).run)).toBe(2);
    expect(getSacrificesLeft(createInitialRun(7))).toBe(0);
  });
});
