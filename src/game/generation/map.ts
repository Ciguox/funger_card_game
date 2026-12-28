import type { DungeonFloor, DungeonMap, RoomConnection, RoomNode, RoomType } from "../model/types";
import { nextRandom } from "../engine/random";

const FLOOR_COUNT = 3;
const ROOM_WEIGHTS: ReadonlyArray<{ type: RoomType; weight: number }> = [
  { type: "hall_combat", weight: 25 },
  { type: "hall_empty", weight: 15 },
  { type: "pantry", weight: 15 },
  { type: "cell_combat", weight: 25 },
  { type: "cell_dagger", weight: 10 },
  { type: "recruitment", weight: 10 },
];

interface RandomCursor {
  seed: number;
}

function roll(cursor: RandomCursor): number {
  const result = nextRandom(cursor.seed);
  cursor.seed = result.seed;
  return result.value;
}

function weightedRoomType(cursor: RandomCursor): RoomType {
  const total = ROOM_WEIGHTS.reduce((sum, item) => sum + item.weight, 0);
  let choice = roll(cursor) * total;
  for (const item of ROOM_WEIGHTS) {
    choice -= item.weight;
    if (choice < 0) return item.type;
  }
  return ROOM_WEIGHTS[ROOM_WEIGHTS.length - 1].type;
}

function makeLayer(floor: number, layer: number, cursor: RandomCursor): RoomNode[] {
  const roomCount = 1 + Math.floor(roll(cursor) * 4);
  return Array.from({ length: roomCount }, (_, position) => ({
    id: `floor-${floor + 1}-layer-${layer + 1}-room-${position + 1}`,
    type: weightedRoomType(cursor),
    floor,
    layer,
    position,
  }));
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

function ensureMinimumRooms(floors: DungeonFloor[], cursor: RandomCursor): void {
  const rooms = floors.flatMap((floor) => floor.layers.flat());
  if (!rooms.some((room) => room.type === "hall_combat" || room.type === "cell_combat")) {
    rooms[Math.floor(roll(cursor) * rooms.length)].type = "hall_combat";
  }
  if (!rooms.some((room) => room.type === "pantry")) {
    const candidates = rooms.filter((room) => room.type !== "hall_combat" && room.type !== "cell_combat");
    const choices = candidates.length > 0 ? candidates : rooms;
    choices[Math.floor(roll(cursor) * choices.length)].type = "pantry";
  }
}

function avoidAdjacentRecruitment(floors: DungeonFloor[], connections: RoomConnection[], cursor: RandomCursor, transitionRooms: RoomNode[]): void {
  const roomsById = new Map([...floors.flatMap((floor) => floor.layers.flat()), ...transitionRooms].map((room) => [room.id, room]));
  const alternatives = ROOM_WEIGHTS.filter((item) => item.type !== "recruitment");
  for (const connection of connections) {
    const from = roomsById.get(connection.from);
    const to = roomsById.get(connection.to);
    if (from?.type === "recruitment" && to?.type === "recruitment") {
      to.type = alternatives[Math.floor(roll(cursor) * alternatives.length)].type;
    }
  }
}

export function generateDungeon(initialSeed: number): { dungeon: DungeonMap; nextSeed: number } {
  const cursor: RandomCursor = { seed: initialSeed >>> 0 };
  const floors: DungeonFloor[] = Array.from({ length: FLOOR_COUNT }, (_, index) => {
    const layerCount = 4 + Math.floor(roll(cursor) * 3);
    const layers = Array.from({ length: layerCount }, (_, layer) => makeLayer(index, layer, cursor));
    return { index, layers };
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
    const stairs: RoomNode = { id: `stairs-${floorIndex + 1}-${floorIndex + 2}`, type: "stairs", floor: floorIndex, layer: previousFloor.layers.length, position: 0 };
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
  switch (type) {
    case "hall_combat": return "Pasillo con combate";
    case "hall_empty": return "Pasillo vacío";
    case "pantry": return "Despensa";
    case "cell_combat": return "Celda con combate";
    case "cell_dagger": return "Celda con Daga";
    case "recruitment": return "Celda de reclutamiento";
    case "stairs": return "Escaleras";
  }
}

export function getRoomIcon(type: RoomType): string {
  switch (type) {
    case "hall_combat": return "⚔️";
    case "hall_empty": return "🚪";
    case "pantry": return "🥔";
    case "cell_combat": return "⛓️";
    case "cell_dagger": return "🔪";
    case "recruitment": return "🧍";
    case "stairs": return "🪜";
  }
}
