import type { DungeonFloor, DungeonMap, EventId, RegionId, RoomConnection, RoomNode, RoomType } from "../model/types";
import { getEventEffect } from "../content/events";
import { FLOOR_REGIONS } from "../content/regions";
import { getRegionRooms, isCombatEvent, isFoodEvent, ROOM_DEFINITIONS } from "../content/rooms";
import { TUNING } from "../content/tuning";
import { nextRandom, pickWeighted } from "../engine/random";
import { t } from "../../i18n";

const FLOOR_COUNT = FLOOR_REGIONS.length;

interface RandomCursor {
  seed: number;
}

function roll(cursor: RandomCursor): number {
  const result = nextRandom(cursor.seed);
  cursor.seed = result.seed;
  return result.value;
}

/** Sortea la región de un piso; con una sola región activa no gasta tirada, para conservar los mapas de cada semilla. */
function pickRegion(floor: number, cursor: RandomCursor): RegionId {
  const candidates = FLOOR_REGIONS[floor];
  return candidates.length === 1 ? candidates[0] : candidates[Math.floor(roll(cursor) * candidates.length)];
}

function makeLayer(floor: number, region: RegionId, layer: number, cursor: RandomCursor): RoomNode[] {
  const roomCount = 1 + Math.floor(roll(cursor) * TUNING.dungeon.maxRoomsPerLayer);
  return Array.from({ length: roomCount }, (_, position) => {
    const section = pickWeighted(getRegionRooms(region), roll(cursor));
    return {
      id: `floor-${floor + 1}-layer-${layer + 1}-room-${position + 1}`,
      type: section.type,
      event: pickWeighted(section.events, roll(cursor)).event,
      floor,
      layer,
      position,
    };
  });
}

function connectLayers(from: RoomNode[], to: RoomNode[], cursor: RandomCursor): RoomConnection[] {
  if (from.length === 1) {
    return to.map((room) => ({ from: from[0].id, to: room.id }));
  }

  const connections: RoomConnection[] = [];
  const outgoingCounts = new Map(from.map((room) => [room.id, 0]));
  for (const target of to) {
    const sources = from.filter((room) => (outgoingCounts.get(room.id) ?? 0) < 2);
    const source = sources[Math.floor(roll(cursor) * sources.length)];
    connections.push({ from: source.id, to: target.id });
    outgoingCounts.set(source.id, (outgoingCounts.get(source.id) ?? 0) + 1);
  }

  for (const source of from) {
    if ((outgoingCounts.get(source.id) ?? 0) > 0) continue;
    const target = to[Math.floor(roll(cursor) * to.length)];
    connections.push({ from: source.id, to: target.id });
    outgoingCounts.set(source.id, 1);
  }
  return connections;
}

/** Convierte la sala elegida en la primera sección de su región con un evento que cumpla la condición, con ese evento. */
function replaceRoom(room: RoomNode, floors: DungeonFloor[], matches: (event: EventId) => boolean): void {
  for (const section of getRegionRooms(floors[room.floor].region)) {
    const event = section.events.find((candidate) => matches(candidate.event));
    if (!event) continue;
    room.type = section.type;
    room.event = event.event;
    return;
  }
}

/** Garantiza al menos un combate y una comida en toda la mazmorra, en salas de regiones que tengan ese evento. */
function ensureMinimumRooms(floors: DungeonFloor[], cursor: RandomCursor): void {
  const rooms = floors.flatMap((floor) => floor.layers.flat());
  const canHold = (room: RoomNode, matches: (event: EventId) => boolean) =>
    getRegionRooms(floors[room.floor].region).some((section) => section.events.some(({ event }) => matches(event)));
  if (!rooms.some((room) => isCombatEvent(room.event))) {
    const choices = rooms.filter((room) => canHold(room, isCombatEvent));
    replaceRoom(choices[Math.floor(roll(cursor) * choices.length)], floors, isCombatEvent);
  }
  if (!rooms.some((room) => isFoodEvent(room.event))) {
    const able = rooms.filter((room) => canHold(room, isFoodEvent));
    const candidates = able.filter((room) => !isCombatEvent(room.event));
    const choices = candidates.length > 0 ? candidates : able;
    replaceRoom(choices[Math.floor(roll(cursor) * choices.length)], floors, isFoodEvent);
  }
}

const isRecruitEvent = (event: EventId) => getEventEffect(event).kind === "recruit";

/** Evita dos reclutamientos seguidos en una ruta: el segundo cambia a otro evento de su sección, si lo tiene. */
function avoidAdjacentRecruitment(floors: DungeonFloor[], connections: RoomConnection[], cursor: RandomCursor, transitionRooms: RoomNode[]): void {
  const roomsById = new Map([...floors.flatMap((floor) => floor.layers.flat()), ...transitionRooms].map((room) => [room.id, room]));
  for (const connection of connections) {
    const from = roomsById.get(connection.from);
    const to = roomsById.get(connection.to);
    if (!from || !to || !isRecruitEvent(from.event) || !isRecruitEvent(to.event)) continue;
    const alternatives = ROOM_DEFINITIONS[to.type].events.filter((candidate) => !isRecruitEvent(candidate.event));
    if (alternatives.length > 0) to.event = pickWeighted(alternatives, roll(cursor)).event;
  }
}

export function generateDungeon(initialSeed: number): { dungeon: DungeonMap; nextSeed: number } {
  const cursor: RandomCursor = { seed: initialSeed >>> 0 };
  const floors: DungeonFloor[] = Array.from({ length: FLOOR_COUNT }, (_, index) => {
    const region = pickRegion(index, cursor);
    const { minLayers, maxLayers } = TUNING.dungeon;
    const layerCount = minLayers + Math.floor(roll(cursor) * (maxLayers - minLayers + 1));
    const layers = Array.from({ length: layerCount }, (_, layer) => makeLayer(index, region, layer, cursor));
    return { index, region, layers };
  });

  const allLayers = floors.flatMap((floor) => floor.layers);
  const connections: RoomConnection[] = [];
  for (let layer = 0; layer < allLayers.length - 1; layer += 1) {
    const fromFloor = floors.findIndex((floor) => floor.layers.includes(allLayers[layer]));
    const toFloor = floors.findIndex((floor) => floor.layers.includes(allLayers[layer + 1]));
    if (fromFloor !== toFloor) continue;
    connections.push(...connectLayers(allLayers[layer], allLayers[layer + 1], cursor));
  }
  const transitionRooms: RoomNode[] = [];
  for (let floorIndex = 0; floorIndex < floors.length - 1; floorIndex += 1) {
    const previousFloor = floors[floorIndex];
    const nextFloor = floors[floorIndex + 1];
    const stairs: RoomNode = { id: `stairs-${floorIndex + 1}-${floorIndex + 2}`, type: "stairs", event: "descent", floor: floorIndex, layer: previousFloor.layers.length, position: 0 };
    transitionRooms.push(stairs);
    connections.push(...connectLayers(previousFloor.layers[previousFloor.layers.length - 1], [stairs], cursor));
    connections.push(...connectLayers([stairs], nextFloor.layers[0], cursor));
  }
  ensureMinimumRooms(floors, cursor);
  avoidAdjacentRecruitment(floors, connections, cursor, transitionRooms);

  const dungeon: DungeonMap = {
    seed: initialSeed >>> 0,
    floors,
    transitionRooms,
    connections,
    entranceTargets: floors[0].layers[0].map((room) => room.id),
    bossId: "boss",
  };
  return { dungeon, nextSeed: cursor.seed };
}

export function getRoomTypeName(type: RoomType): string {
  return t.rooms[type];
}
