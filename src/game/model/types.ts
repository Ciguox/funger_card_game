export type ResourceKind = "health" | "hunger" | "sanity";
export type BodyPartName = "head" | "torso" | "legs";
export type CombatPhase = "player" | "enemy" | "victory" | "defeat";
export type EnemyActionId = "zombie_attack" | "lament" | "tear" | "slash" | "smash" | "bribe" | "wrath" | "panic";

export interface ResourceBar {
  current: number;
  max: number;
}

export interface CardInstance {
  instanceId: string;
  definitionId: string;
  ownerId: string;
}

export interface DefenseEffect {
  percentage?: number;
  flat?: number;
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
  defense: DefenseEffect[];
  bleeding: boolean;
  nextHandReduction: number;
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
  log: string[];
}

export interface CombatSetupCharacter {
  id: string;
  name: string;
  health?: number;
  hunger?: number;
  sanity?: number;
  deck: CardInstance[];
}

export interface CombatSetupEnemy {
  id: string;
  definitionId: string;
  name: string;
  parts: Record<BodyPartName, number>;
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
