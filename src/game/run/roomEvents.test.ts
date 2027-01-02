import { describe, expect, it } from "vitest";
import { isCombatEvent, isFoodEvent } from "../content/rooms";
import { getEventEffect } from "../content/events";
import { MAX_INVENTORY_SIZE } from "../content/items";
import { generateDungeon } from "../generation/map";
import type { CardInstance, EventId, RoomNode, RunState } from "../model/types";
import { createInitialRun, enterRoom, getCardMoveError, moveCards, reachBoss, resolveRoomInteraction, setRunDifficulty } from "./run";

const potatoes = (count: number): CardInstance[] => Array.from({ length: count }, (_, index) => ({ instanceId: `potato-${index}`, definitionId: "potato", ownerId: "inventory" }));

/** Entra en una sala del primer piso, de la primera capa o de la última, con ese evento dentro. */
function enterEvent(event: EventId, { last = false, change = {} }: { last?: boolean; change?: Partial<RunState> } = {}): { run: RunState; room: RoomNode } {
  const base = { ...createInitialRun(7), ...change };
  const layers = base.dungeon.floors[0].layers;
  const target = layers[last ? layers.length - 1 : 0][0];
  const from = base.dungeon.connections.find((connection) => connection.to === target.id)?.from ?? null;
  const floors = base.dungeon.floors.map((floor) => ({ ...floor, layers: floor.layers.map((layer) => layer.map((room) => room.id === target.id ? { ...room, event } : room)) }));
  const before: RunState = { ...base, dungeon: { ...base.dungeon, floors }, ...(last && from ? { currentRoomId: from, completedRoomIds: [from] } : {}) };
  const run = enterRoom(before, target.id);
  if (run === before) throw new Error("no se ha podido entrar");
  return { run, room: target };
}

describe("mapas generados", () => {
  const dungeons = Array.from({ length: 150 }, (_, index) => generateDungeon(index * 7919 + 1).dungeon);

  it("siempre hay combate y comida, y nunca dos reclutamientos seguidos", () => {
    const isRecruit = (room: RoomNode) => getEventEffect(room.event).kind === "recruit";
    for (const dungeon of dungeons) {
      const rooms = dungeon.floors.flatMap((floor) => floor.layers.flat());
      const byId = new Map([...rooms, ...dungeon.transitionRooms].map((room) => [room.id, room]));
      expect(rooms.some((room) => isCombatEvent(room.event)), `semilla ${dungeon.seed}`).toBe(true);
      expect(rooms.some((room) => isFoodEvent(room.event)), `semilla ${dungeon.seed}`).toBe(true);
      expect(dungeon.connections.filter(({ from, to }) => isRecruit(byId.get(from)!) && isRecruit(byId.get(to)!))).toEqual([]);
    }
  });

  it("toda sala se alcanza y tiene salida: una o dos, salvo que sea la única de su capa", () => {
    for (const { floors, transitionRooms, connections, seed } of dungeons) {
      const reached = new Set(connections.map(({ to }) => to));
      for (const floor of floors) {
        for (const [index, layer] of floor.layers.entries()) {
          for (const room of layer) {
            if (floor.index > 0 || index > 0) expect(reached, `semilla ${seed}`).toContain(room.id);
            if (index === floor.layers.length - 1) continue;
            const exits = connections.filter(({ from }) => from === room.id).length;
            expect(exits, `semilla ${seed}, ${room.id}`).toBeGreaterThanOrEqual(1);
            if (layer.length > 1) expect(exits, `semilla ${seed}, ${room.id}`).toBeLessThanOrEqual(2);
          }
        }
      }
      for (const stairs of transitionRooms) expect(reached).toContain(stairs.id);
    }
  });
});

describe("comida", () => {
  it("se recogen todas las provisiones, o ninguna si no caben", () => {
    const { run } = enterEvent("prisons_pantry");
    const choices = run.pendingRoomInteraction?.kind === "food" ? run.pendingRoomInteraction.choices : [];
    expect(choices.length).toBeGreaterThanOrEqual(2);
    const claimed = resolveRoomInteraction(run, { kind: "claim_food" });
    expect(claimed.run.inventory.map((card) => card.definitionId)).toEqual(choices);
    expect(new Set(claimed.run.inventory.map((card) => card.instanceId)).size).toBe(choices.length);
    expect(claimed.run.pendingRoomInteraction).toBeNull();

    const full = { ...run, inventory: potatoes(MAX_INVENTORY_SIZE - choices.length + 1) };
    expect(resolveRoomInteraction(full, { kind: "claim_food" })).toMatchObject({ succeeded: false, run: full });
  });
});

describe("Susurros", () => {
  it("por 1 de cordura de uno, revelan las salas de la capa siguiente", () => {
    const { run } = enterEvent("whispers");
    const [hero] = run.party;
    const heard = resolveRoomInteraction(run, { kind: "whisper", characterId: hero.id }).run;
    expect(heard.party[0].sanity.current).toBe(hero.sanity.current - 1);
    expect(heard.revealedRoomIds).toEqual(expect.arrayContaining(run.dungeon.floors[0].layers[1].map((room) => room.id)));
    expect(heard.pendingRoomInteraction).toBeNull();
  });

  it("en la última capa revelan las Escaleras", () => {
    const { run } = enterEvent("whispers", { last: true });
    expect(run.pendingRoomInteraction).toMatchObject({ kind: "whispers", revealedRoomIds: [run.dungeon.transitionRooms[0].id] });
  });

  it("no los oye quien no tiene cordura, e ignorarlos no cuesta nada", () => {
    const { run } = enterEvent("whispers");
    const mad = { ...run, party: run.party.map((member) => ({ ...member, sanity: { ...member.sanity, current: 0 } })) };
    expect(resolveRoomInteraction(mad, { kind: "whisper", characterId: mad.party[0].id })).toMatchObject({ succeeded: false, run: mad });
    expect(resolveRoomInteraction(run, { kind: "ignore" }).run).toEqual({ ...run, pendingRoomInteraction: null });
  });
});

describe("personajes únicos", () => {
  it("quien ya se ha unido no vuelve a aparecer, salvo el Aliado", () => {
    expect(enterEvent("thicket_hunter").run.pendingRoomInteraction).toMatchObject({ kind: "recruitment", characterId: "hunter" });
    expect(enterEvent("thicket_hunter", { change: { recruitedCharacterIds: ["hunter"] } }).run.pendingRoomInteraction?.kind).toBe("empty");
    expect(enterEvent("prisons_prisoner", { change: { recruitedCharacterIds: ["ally"] } }).run.pendingRoomInteraction).toMatchObject({ kind: "recruitment", characterId: "ally" });
  });
});

describe("inventario lleno", () => {
  it("no admite hechizos de un círculo ni cartas de un mazo", () => {
    const { run } = enterEvent("ritual_circle", { change: { inventory: potatoes(MAX_INVENTORY_SIZE) } });
    const itemId = run.pendingRoomInteraction?.kind === "ritual" ? run.pendingRoomInteraction.choices[0] : "";
    expect(resolveRoomInteraction(run, { kind: "ritual", itemId, characterId: run.party[0].id })).toMatchObject({ succeeded: false, run });

    const exploring = { ...run, pendingRoomInteraction: null };
    const card = exploring.party[0].deck[0].instanceId;
    expect(getCardMoveError(exploring, [card], "inventory")).not.toBeNull();
    expect(moveCards(exploring, [card], "inventory")).toBe(exploring);
  });
});

describe("camino al jefe", () => {
  it("solo se llega tras completar una sala de la última capa del último piso", () => {
    const start = createInitialRun(7);
    const at = (floor: number, layer: number, completed = true): RunState => {
      const { id } = start.dungeon.floors[floor].layers.at(layer)![0];
      return { ...start, currentRoomId: id, completedRoomIds: completed ? [id] : [] };
    };
    expect(reachBoss(at(4, -1)).status).toBe("boss_combat");
    for (const run of [start, at(4, -1, false), at(4, -2), at(3, -1), { ...at(4, -1), status: "defeat" as const }]) expect(reachBoss(run)).toBe(run);
  });

  it("la dificultad solo se cambia antes de entrar en la primera sala", () => {
    const start = createInitialRun(7);
    expect(setRunDifficulty(start, "hard").difficulty).toBe("hard");
    const started = { ...start, roomsEntered: 1 };
    expect(setRunDifficulty(started, "hard")).toBe(started);
  });
});
