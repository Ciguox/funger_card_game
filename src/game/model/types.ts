export type ResourceKind = "health" | "hunger" | "sanity";
export type BodyPartName = "head" | "torso" | "legs";
export type CombatPhase = "player" | "enemy" | "victory" | "defeat";
export type Difficulty = "easy" | "medium" | "hard";
export type ConsumableId = "beer" | "wine" | "whisky" | "potato" | "meat" | "stew" | "bandage" | "dagger";
export type EnemyActionId = "zombie_attack" | "lament" | "tear" | "slash" | "smash" | "bribe" | "wrath" | "panic";
export type RoomType = "hall_combat" | "hall_empty" | "pantry" | "cell_combat" | "cell_dagger" | "recruitment" | "stairs";

export interface ResourceBar {
  current: number;
  max: number;
}

export interface CardInstance {
  instanceId: string;
  definitionId: string;
  ownerId: string;
}

/** Lo que aporta una carta de bloqueo: armadura (reducción directa) o cargas de reducción porcentual. */
export interface DefenseEffect {
  armor?: number;
  charges?: number;
  percentage?: number;
}

/** Defensas activas de un personaje; caducan al final de la fase enemiga. */
export interface ActiveDefense {
  armor: number;
  charges: number;
  percentage: number;
}

export interface CharacterState {
  id: string;
  name: string;
  alive: boolean;
  health: ResourceBar;
  hunger: ResourceBar;
  sanity: ResourceBar;
  deck: CardInstance[];
  drawPile: CardInstance[];
  discardPile: CardInstance[];
  defense: ActiveDefense;
  bleeding: boolean;
  nextHandReduction: number;
  sanityZeroRooms: number;
  deathCause: "combat" | "starvation" | null;
}

export interface BodyPartState {
  current: number;
  max: number;
}

export interface EnemyState {
  id: string;
  definitionId: string;
  name: string;
  parts: Record<BodyPartName, BodyPartState>;
  defeated: boolean;
  intent: EnemyIntent | null;
  rage: boolean;
  stealCount: number;
  stolenCards: CardInstance[];
}

export interface EnemyIntent {
  action: EnemyActionId;
  icon: string;
  label: string;
  description: string;
  targetCharacterId: string;
}

export interface CombatState {
  phase: CombatPhase;
  round: number;
  seed: number;
  party: CharacterState[];
  enemies: EnemyState[];
  hand: CardInstance[];
  consumedCards: CardInstance[];
  pendingLoot: PendingLootChoice[];
  log: string[];
  roundsCompleted: number;
  bossArrived: boolean;
}

export interface PendingLootChoice {
  cardInstanceId: string;
  enemyName: string;
}

export interface RoomNode {
  id: string;
  type: RoomType;
  floor: number;
  layer: number;
  position: number;
}

export interface DungeonFloor {
  index: number;
  layers: RoomNode[][];
}

export interface RoomConnection {
  from: string;
  to: string;
}

export interface DungeonMap {
  seed: number;
  floors: DungeonFloor[];
  transitionRooms: RoomNode[];
  connections: RoomConnection[];
  entranceTargets: string[];
  bossId: string;
}

export type PendingRoomInteraction =
  | { roomId: string; kind: "pantry"; choices: ConsumableId[] }
  | { roomId: string; kind: "dagger" | "recruitment" | "empty" | "stairs" }
  | { roomId: string; kind: "whispers"; revealedRoomIds: string[] }
  | { roomId: string; kind: "stash"; choices: [ConsumableId, ConsumableId] };

export interface RunState {
  seed: number;
  dungeon: DungeonMap;
  party: CharacterState[];
  inventory: CardInstance[];
  currentRoomId: string | null;
  visitedRoomIds: string[];
  completedRoomIds: string[];
  revealedRoomIds: string[];
  pendingRoomInteraction: PendingRoomInteraction | null;
  roomsEntered: number;
  bossPursuitRounds: number;
  difficulty: Difficulty;
  fledCount: number;
  status: "exploring" | "combat" | "boss_combat" | "boss_reached" | "victory" | "defeat";
}

export interface CombatSetupCharacter {
  id: string;
  name: string;
  health?: number;
  maxHealth?: number;
  hunger?: number;
  maxHunger?: number;
  sanity?: number;
  maxSanity?: number;
  sanityZeroRooms?: number;
  deathCause?: "combat" | "starvation" | null;
  deck: CardInstance[];
}

export interface CombatSetupEnemy {
  id: string;
  definitionId: string;
  name: string;
  parts: Record<BodyPartName, number>;
}

export interface WeightedLootEntry {
  definitionId: string;
  weight: number;
}

export type CardDefinition =
  | {
      id: string;
      name: string;
      kind: "attack";
      damage: number;
      hungerCost: number;
      headBonus: number;
      consumable: boolean;
      description: string;
    }
  | {
      id: string;
      name: string;
      kind: "block";
      defense: DefenseEffect;
      consumable: boolean;
      description: string;
    }
  | {
      id: string;
      name: string;
      kind: "restore";
      resource: ResourceKind;
      amount: number;
      removeBleed?: boolean;
      consumable: boolean;
      description: string;
    };

export interface ActionResult {
  state: CombatState;
  message: string;
  succeeded: boolean;
}
