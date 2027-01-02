import { describe, expect, it } from "vitest";
import { enterDebugRoom } from "../game/debug/debug";
import type { RunState } from "../game/model/types";
import { abandonRun, createInitialRun } from "../game/run/run";
import { getSavedRun, reloadSavedRun, savePlayTime, saveRun } from "./savedRun";

const KEY = "funger.run";

function savedGame() {
  const saved = getSavedRun();
  if (!saved || saved === "unreadable") throw new Error("No hay partida guardada");
  return saved;
}

/** Guarda la partida, la altera en el almacenamiento y la vuelve a leer, como al abrir el juego. */
function reloadWith(change: (stored: { version: number; run: RunState; playedMs?: number }) => void) {
  saveRun(createInitialRun(7), 500);
  const stored = JSON.parse(localStorage.getItem(KEY)!);
  change(stored);
  localStorage.setItem(KEY, JSON.stringify(stored));
  reloadSavedRun();
}

describe("partida guardada", () => {
  it("conserva la partida y el tiempo jugado al volver a abrir el juego", () => {
    const run = enterDebugRoom(createInitialRun(7), "prisons_corridor", "altar");
    saveRun(run, 1200);
    reloadSavedRun();
    expect(savedGame()).toMatchObject({ run, playedMs: 1200 });
  });

  it.each(["ritual_circle", "forgotten_tome"] as const)("conserva la oferta de %s y rechaza una carta que ya no existe", (event) => {
    const run = enterDebugRoom(createInitialRun(7), "prisons_corridor", event);
    saveRun(run, 0);
    reloadSavedRun();
    expect(savedGame().run.pendingRoomInteraction).toEqual(run.pendingRoomInteraction);
    reloadWith((stored) => {
      const pending = run.pendingRoomInteraction;
      stored.run = { ...run, pendingRoomInteraction: pending?.kind === "ritual" ? { ...pending, choices: ["carta_borrada"] } : pending?.kind === "tome" ? { ...pending, itemId: "carta_borrada" } : pending };
    });
    expect(getSavedRun()).toBe("unreadable");
  });

  it("conserva las copias desactivadas y los accesorios, y los comprueba", () => {
    const initial = createInitialRun(7);
    const [hero] = initial.party;
    const run = { ...initial, party: [{ ...hero, inactive: [{ instanceId: "s", definitionId: "shield", ownerId: hero.id }], accessories: [{ instanceId: "g", definitionId: "glasses", ownerId: hero.id }] }] };
    saveRun(run, 0);
    reloadSavedRun();
    expect(savedGame().run.party).toEqual(run.party);
    for (const key of ["inactive", "accessories"] as const) {
      reloadWith((stored) => { stored.run.party[0][key] = [{ instanceId: "x", definitionId: "carta_borrada", ownerId: hero.id }]; });
      expect(getSavedRun()).toBe("unreadable");
    }
  });

  it("un combate se guarda solo al empezar: lo que pasa dentro no cambia la partida guardada, salvo el tiempo", () => {
    const run = enterDebugRoom(createInitialRun(7), "prisons_corridor", "prisons_zombies");
    saveRun(run, 1000);
    saveRun({ ...run, inventory: [{ instanceId: "loot", definitionId: "potato", ownerId: "inventory" }] }, 2000);
    expect(savedGame().run.inventory).toEqual([]);
    savePlayTime(3000);
    expect(savedGame()).toMatchObject({ run, playedMs: 3000 });
  });

  it("al terminar la partida se borra, y el tiempo no la recupera", () => {
    const run = createInitialRun(7);
    saveRun(run, 0);
    saveRun(abandonRun(run), 10);
    savePlayTime(20);
    reloadSavedRun();
    expect(getSavedRun()).toBeNull();
  });

  it("marca como ilegible una partida de otra versión, incompleta o con contenido que ya no existe", () => {
    reloadWith((stored) => { stored.version = 99; });
    expect(getSavedRun()).toBe("unreadable");
    reloadWith((stored) => { stored.run.party[0].deck[0].definitionId = "carta_borrada"; });
    expect(getSavedRun()).toBe("unreadable");
    reloadWith((stored) => { stored.run.currentRoomId = "sala-inexistente"; });
    expect(getSavedRun()).toBe("unreadable");
    reloadWith((stored) => { delete (stored.run as Partial<RunState>).dungeon; });
    expect(getSavedRun()).toBe("unreadable");
  });

  it("sin tiempo guardado empieza a contar desde cero", () => {
    reloadWith((stored) => { delete stored.playedMs; });
    expect(savedGame().playedMs).toBe(0);
  });
});
