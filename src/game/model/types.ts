export type ResourceKind = "health" | "hunger" | "sanity";
export type BodyPartName = "head" | "torso" | "legs";
export type CombatPhase = "player" | "enemy" | "victory" | "defeat";
export type Difficulty = "easy" | "medium" | "hard";
export type ConsumableId = "beer" | "wine" | "whisky" | "potato" | "meat" | "stew" | "bandage" | "dagger" | "antidote" | "green_herb" | "water";
export type EnemyActionId =
  | "zombie_attack" | "lament" | "tear" | "slash" | "smash" | "bribe" | "wrath" | "hesitate"
  | "crush" | "discharge" | "corrupt_flame" | "constriction" | "overload"
  // Enemigos por región (docs/diseno/enemigos.md).
  | "hound_bite" | "hound_snap" | "hound_howl" | "snake_lash" | "stone_gaze" | "hiss"
  | "thrust" | "command_shout" | "prayer" | "anathema" | "censer"
  | "vampire_bite" | "screech" | "dive" | "colony_call" | "great_vampire_bite" | "deafening_screech"
  | "wolf_bite" | "wolf_tear" | "pack_howl" | "feral_snap"
  | "ritual_sickle" | "night_gaze" | "chant" | "ecstasy" | "ceremonial_sickle" | "owl_vision" | "leader_ecstasy"
  | "rooted_slash" | "spores" | "roots"
  | "shadow_meld" | "dark_claw" | "shadow_whisper" | "pick_strike" | "cave_in_lament" | "icy_touch"
  | "club_smash" | "dweller_stomp" | "roar" | "fury" | "yellow_sign" | "ceremonial_dagger" | "yellow_flame"
  | "red_punch" | "burning_skin" | "blinding_steam" | "venom_bite" | "tail_whip" | "regenerate"
  | "brutal_tear" | "blood_vomit" | "scalpel" | "extraction" | "plunder" | "butchery"
  | "swarm" | "infected_sting" | "rot" | "plague" | "psychic_pulse" | "absorption" | "mental_scream"
  | "grow" | "heartbeat" | "tendril" | "hydraulic_fist" | "overheat" | "judgment" | "radiance" | "hymn" | "divine_wrath";
/** Secciones de la mazmorra: el lugar físico de cada sala. El nombre visible puede repetirse entre regiones. */
export type RoomType =
  | "prisons_corridor" | "prisons_cell" | "prisons_pantry" | "prisons_armory"
  | "thicket_clearing" | "thicket_trail"
  | "caverns_grotto" | "caverns_corridor" | "caverns_cavity"
  | "mines_gallery" | "mines_quarters"
  | "laboratory_rooms" | "laboratory_corridor"
  | "core_chamber" | "core_descent"
  | "stairs";
/** Eventos: lo que ocurre dentro de una sección (content/events.ts). */
export type EventId =
  | "nothing" | "whispers" | "stash" | "descent" | "altar" | "chest" | "ritual_circle" | "deep_ritual_circle" | "forgotten_tome"
  | "prisons_zombies" | "prisons_guards" | "prisons_dagger" | "prisons_doll" | "prisons_prisoner" | "prisons_pantry"
  | "armory_equipment" | "armory_guards" | "armory_reward" | "armory_hidden"
  | "thicket_beasts" | "thicket_bushes" | "thicket_hunter" | "thicket_lake" | "thicket_green_herb"
  | "caverns_creatures" | "caverns_urns" | "caverns_dweller"
  | "mines_monsters" | "mines_knight" | "mines_knight_joins" | "mines_rations" | "mines_blue_sin"
  | "laboratory_experiments" | "laboratory_doctor" | "laboratory_supplies" | "laboratory_chest"
  | "core_guardians" | "core_hero" | "core_offerings" | "core_miasma"
  | "soul_stone";

export interface ResourceBar {
  current: number;
  max: number;
}

export interface CardInstance {
  instanceId: string;
  definitionId: string;
  ownerId: string;
  /** Se consume al usarla aunque su ficha no sea de un consumible: las cartas que da un compañero. */
  singleUse?: true;
  /** No cuesta hambre: la da un compañero que no tiene esa barra. */
  free?: true;
}

/** Lo que aporta una carta de bloqueo: armadura (reducción directa), cargas de reducción porcentual o protección de la cordura y de estados. */
export interface DefenseEffect {
  armor?: number;
  charges?: number;
  percentage?: number;
  /** Armadura mental: puntos que absorben la cordura que quitan los enemigos. */
  mindArmor?: number;
  /** Estados que no puede sufrir mientras dure. */
  prevents?: readonly ConditionId[];
}

/** Estados sin acumulaciones: están activos o no. */
export type ConditionId = "confused" | "broken_bones" | "poisoned" | "gangrene" | "blind" | "burned" | "paralyzed" | "hidden" | "lure" | "counter" | "stance" | "aim";
export type StatusEffectId = "bleed" | "despair" | "madness" | "panic" | "starving" | "bribe" | "armor" | "charges" | "dodge" | "mind_armor" | "clear_head" | ConditionId;
/** Efectos que una carta puede curar directamente. */
export type CurableEffectId = "bleed" | "poisoned" | "gangrene" | "burned";

/** Estados que actúan sobre la parte golpeada de un enemigo, además del sangrado. */
export type PartAfflictionId = "poisoned" | "gangrene" | "burned";
/** Estados que afectan al enemigo entero, porque actúan sobre sus acciones. */
export type WholeEnemyAfflictionId = "confused" | "blind";
/** Estados que un ataque del grupo puede causar a un enemigo. */
export type EnemyAfflictionId = WholeEnemyAfflictionId | PartAfflictionId;
/** Familias de armas, con un rasgo común (docs/diseno/cartas-y-equipo.md#familias). */
export type WeaponFamily = "sword" | "mace" | "precision";
/** Lo que se lee en el pie de un ataque: la familia de su arma, un hechizo o un golpe sin arma. */
export type AttackFamily = WeaponFamily | "spell" | "skill" | "unarmed";

/** Compañeros que se unen por un hechizo (content/companions.ts). */
export type CompanionId = "blood_golem" | "zombie";

/** Efecto de estado activo: su valor son acumulaciones, puntos o salas restantes según el efecto. */
export interface StatusEffect {
  id: StatusEffectId;
  value: number;
}

/** Lo que hace un accesorio mientras se lleva puesto (docs/diseno/cartas-y-equipo.md#accesorios-y-almas). */
export interface AccessoryEffects {
  /** Estados que no puede sufrir; los que ya tuviera siguen. */
  prevents?: readonly (ConditionId | "bleed")[];
  maxHealth?: number;
  maxSanity?: number;
  /** Repite una vez cada tirada fallida para acertar un ataque. */
  rerollsHits?: true;
  /** No le pueden robar cartas. */
  guardsDeck?: true;
  /** Vida que recupera con su primer ataque acertado de cada ronda. */
  firstHitHeal?: number;
  sanityPerRound?: number;
  /** El desgaste de las salas no le quita cordura. */
  resistsDecay?: true;
  /** Sin cordura, no pasa de Desesperación. */
  neverFlees?: true;
  /** Fichas de enemigo que no lo eligen como objetivo. */
  ignoredBy?: readonly string[];
  /** Armadura mental con la que empieza cada ronda. */
  mindArmor?: number;
  damageFactor?: number;
  damagePerRound?: number;
  /** No puede pagar un círculo ritual. */
  refusesRituals?: true;
  /** Estados que cura al ponérselo. */
  cures?: readonly CurableEffectId[];
  /** Daño de más, al azar, en la parte elegida de cada ataque. */
  bonusDamage?: { min: number; max: number };
  /** Sus ataques con armas envenenan las partes que golpean. */
  poisonsWithWeapons?: true;
  /** Cuando aparece el jefe, el accesorio se convierte en estas cartas, que se mezclan en el mazo de su dueño. */
  bossCards?: { definitionId: string; copies: number };
}

/** Defensas activas de un personaje; caducan al final de la fase enemiga. */
export interface ActiveDefense {
  armor: number;
  charges: number;
  percentage: number;
  /** Golpes que esquivará. */
  dodges?: number;
  mindArmor?: number;
  prevents?: readonly ConditionId[];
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
  /** Copias de equipo desactivadas: son suyas, pero no se roban ni cuentan para el límite del mazo. */
  inactive?: CardInstance[];
  /** Puestos, fuera del mazo. */
  accessories?: CardInstance[];
  /** Ya ha recuperado vida con su primer golpe de la ronda. */
  firstHitHealed?: boolean;
  defense: ActiveDefense;
  bleed: number;
  conditions: ConditionId[];
  /** Vida máxima que ha quitado la gangrena; vuelve al curarla. */
  gangreneLoss: number;
  nextHandReduction: number;
  sanityZeroRooms: number;
  /** Solo en un compañero invocado. No lleva mazo, y el grupo está perdido si solo quedan compañeros. Una barra con máximo 0 es una que no tiene. */
  companion?: CompanionId;
  deathCause: "combat" | "starvation" | null;
}

export interface BodyPartState {
  current: number;
  max: number;
}

/** Efectos de estado de una parte del cuerpo de un enemigo. */
export interface PartAfflictions {
  /** Acumulaciones de sangrado. */
  bleed: number;
  conditions: PartAfflictionId[];
  /** Vida máxima que ha quitado la gangrena a la parte. */
  gangreneLoss: number;
}

export interface EnemyState {
  id: string;
  definitionId: string;
  name: string;
  parts: Record<BodyPartName, BodyPartState>;
  defeated: boolean;
  /** Ya le han robado el botín: no lo suelta al caer. */
  robbed?: boolean;
  intent: EnemyIntent | null;
  rage: boolean;
  stealCount: number;
  stolenCards: CardInstance[];
  /** Efectos de cada parte: actúan sobre ella al empezar la fase enemiga. Los de una parte destruida no cuentan. */
  afflictions: Record<BodyPartName, PartAfflictions>;
  /** Estados del enemigo entero, como Confuso u Oculto. */
  conditions: ConditionId[];
  /** Solo en una extremidad: el enemigo al que pertenece. */
  hostId?: string;
  /** Turnos que le faltan a una extremidad para volver a atacar; con 0 tiene su ataque preparado. */
  recharge: number;
  /** Turnos que le faltan a una extremidad cortada para volver al combate; 0 si está en pie. */
  regeneration: number;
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
  /** Multiplicador de vida de la dificultad; también se aplica a los enemigos invocados y al jefe si irrumpe. */
  enemyHealthMultiplier: number;
  /**
   * Orden de los enemigos que ven los integrantes sin cordura al seleccionar un ataque, el mismo para todos: los reales mezclados con
   * una copia ilusoria (`illusion:<id>`) de cada enemigo en pie. De un enemigo con extremidades solo se copian estas, y
   * de las estructuras, nada. Se coloca al empezar cada fase del jugador.
   */
  illusions: string[];
  /** Extremidades reales que se ven en el sitio de atrás, con su copia en el suyo. */
  displacedLimbs: string[];
  /** Tiradas que han decidido un resultado, en orden, para mostrarlas (interfaz/combate.md#tiradas-visibles). */
  rolls: CombatRoll[];
}

/**
 * Tirada visible: un d20 (apuntar a la cabeza) o una moneda (probabilidades del 50%). `ownerId` es el integrante o
 * enemigo que tira. En la moneda, `heads` es acertar (`hit`) o la primera rama de una probabilidad (`chance`).
 */
export type CombatRoll =
  | { kind: "d20"; ownerId: string; value: number; bonus: number; success: boolean }
  | { kind: "coin"; ownerId: string; meaning: "hit" | "chance"; heads: boolean };

export interface PendingLootChoice {
  cardInstanceId: string;
  /** Quien la soltó: las copias de una misma pieza de equipo comparten enemigo y se reparten juntas. */
  enemyId: string;
  enemyName: string;
}

export interface RoomNode {
  id: string;
  type: RoomType;
  /** Evento sorteado al generar el mapa entre los de su sección. */
  event: EventId;
  floor: number;
  layer: number;
  position: number;
}

export interface DungeonFloor {
  index: number;
  /** Región del piso: decide qué salas y enemigos aparecen en él y su fondo. */
  region: RegionId;
  layers: RoomNode[][];
}

/** Términos de la puntuación final (content/score.ts). */
export type ScoreTermId = "vitals" | "cards" | "layers" | "victory";

export type RegionId = "prisons" | "thicket" | "caverns" | "mines" | "laboratory" | "core";

export interface RoomDefinition {
  type: RoomType;
  /** Peso al generar las salas de un piso; 0 para las salas que no se sortean (Escaleras). */
  weight: number;
  icon: string;
  /** Regiones en las que puede aparecer. */
  regions: RegionId[];
  /** Eventos que puede traer, con su peso. */
  events: WeightedEvent[];
}

export interface WeightedEvent {
  event: EventId;
  weight: number;
}

/** Clases de evento reutilizables; cada evento concreto aporta sus parámetros y sus textos. */
export type EventEffect =
  /** Combate; `reward` es el evento que queda en la sala al vencer (equipo garantizado, un personaje que se une…). */
  | { kind: "combat"; encounters: WeightedEncounter[]; reward?: EventId }
  /** Comida: (1–2) × piso objetos al azar de la lista, más `extra`. */
  | { kind: "food"; pool: ConsumableId[]; extra: number }
  /** Un objeto al azar de la lista. Solo los círculos rituales dan a elegir. */
  | { kind: "item"; pool: string[] }
  /** Sacrificar cartas para retrasar al jefe: sus valores están en content/tuning.ts. */
  | { kind: "altar" }
  /** Círculo ritual: un integrante paga cordura por uno de los `offered` hechizos distintos de la lista. Su coste está en content/tuning.ts. */
  | { kind: "ritual"; pool: string[]; offered: number }
  /** Tomo olvidado: una habilidad al azar de la lista, para el integrante que pierda cordura por ella. */
  | { kind: "tome"; pool: string[] }
  /** Un personaje reclutable, elegido entre los de la lista. */
  | { kind: "recruit"; characters: string[] }
  | { kind: "whispers" }
  | { kind: "nothing" };

export interface EventDefinition {
  id: EventId;
  icon: string;
  effect: EventEffect;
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
  | { roomId: string; kind: "food"; event: EventId; choices: ConsumableId[] }
  | { roomId: string; kind: "empty" | "stairs" }
  /** Un objeto: equipo, una Daga, un alijo o la recompensa tras el combate de la sala. */
  | { roomId: string; kind: "item"; event: EventId; itemId: string }
  /** `nodeId` es el punto actual del diálogo; null cuando la conversación ya terminó. */
  | { roomId: string; kind: "recruitment"; characterId: string; nodeId: string | null }
  | { roomId: string; kind: "whispers"; revealedRoomIds: string[] }
  | { roomId: string; kind: "ritual"; event: EventId; choices: string[] }
  | { roomId: string; kind: "tome"; event: EventId; itemId: string }
  | { roomId: string; kind: "altar"; sacrificed: number };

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
  /** Pasos que ha avanzado el jefe: rondas de combate, salas y opciones de eventos (docs/diseno/jefe.md). */
  bossPursuitRounds: number;
  difficulty: Difficulty;
  fledCount: number;
  /** Integrantes muertos: salen del grupo con sus cartas. */
  deathCount: number;
  /** Veces que se ha presentado cada personaje reclutable sin unirse, por id de ficha. */
  characterEncounters: Record<string, number>;
  recruitedCharacterIds: string[];
  /** Personajes traicionados (devorados por el jefe): no vuelven a aparecer. */
  betrayedCharacterIds: string[];
  /** `boss_ambush`: el jefe ha alcanzado al grupo fuera de un combate y lo ataca en la sala en la que está. */
  status: "exploring" | "combat" | "boss_combat" | "boss_ambush" | "boss_reached" | "victory" | "defeat";
  /** Cómo se perdió la partida; solo en las derrotas. */
  defeat?: RunDefeat;
  /** Se usaron herramientas de depuración: el resultado no cuenta para el balance. */
  debugUsed?: boolean;
}

/** "fled": los últimos integrantes huyeron por falta de cordura. */
export type DefeatCause = "combat" | "starvation" | "fled" | "abandoned";

export interface RunDefeat {
  cause: DefeatCause;
  /** Enemigos en pie en el combate perdido, por id de ficha y sin repetir. */
  enemyIds: string[];
}

/** Resumen de una partida terminada (run/summary.ts). */
export interface RunSummary {
  contentVersion: number;
  seed: number;
  difficulty: Difficulty;
  victory: boolean;
  defeat: RunDefeat | null;
  score: number;
  /** Puntos que aportó cada término, antes del multiplicador. */
  scoreTerms: Partial<Record<ScoreTermId, number>>;
  bossRounds: number;
  bossRoundLimit: number;
  /** Región de cada piso alcanzado. */
  regions: RegionId[];
  route: Pick<RoomNode, "type" | "event" | "floor" | "layer">[];
  recruitedIds: string[];
  betrayedIds: string[];
  deaths: number;
  fled: number;
  debugUsed: boolean;
}

/** Condiciones para reclutar. Las de entrega consumen la carta elegida; las demás solo se comprueban. */
export type RecruitRequirement =
  /** Un consumible de hambre o cordura; sin `amount`, el mínimo por piso (requisito por defecto). */
  | { kind: "giveRestore"; amount?: number }
  | { kind: "giveCard"; definitionId: string }
  /** Piso con índice desde 0. */
  | { kind: "floor"; floor: number }
  /** Encuentros con el personaje, contando el actual. */
  | { kind: "encounters"; count: number };

/** Intercambios que provoca una respuesta del diálogo. */
export type DialogueEffect =
  | { kind: "give"; definitionId: string }
  | { kind: "steal"; count: number };

export interface DialogueOption {
  text: string;
  effects?: DialogueEffect[];
  /** Nodo siguiente; sin él, la respuesta termina la conversación. */
  next?: string;
  /** La respuesta intenta reclutar: exige los requisitos y, si se cumplen, el personaje se une. */
  recruit?: boolean;
}

export interface DialogueNode {
  text: string;
  options: DialogueOption[];
}

export interface CharacterDefinition {
  id: string;
  name: string;
  story: string;
  /** Diálogo al encontrarlo; empieza en el nodo `start`. */
  dialogue: Record<string, DialogueNode>;
  recruitedText: string;
  rejectedText: string;
  startingDeck: string[];
  /** Sin requisitos propios usa el requisito por defecto. */
  requirements?: RecruitRequirement[];
  /** Peso base en la elección de la sala de reclutamiento. */
  weight: number;
  /** Equipo que queda para el grupo al traicionarlo. */
  betrayalReward?: string;
  /** Puede volver a aparecer después de unirse (solo el aliado genérico del MVP). */
  repeatable?: boolean;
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
  bleed?: number;
  conditions?: ConditionId[];
  gangreneLoss?: number;
  companion?: CompanionId;
  deathCause?: "combat" | "starvation" | null;
  deck: CardInstance[];
  inactive?: CardInstance[];
  accessories?: CardInstance[];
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

export type EnemyCategory = "undead" | "human" | "beast" | "cultist" | "spirit" | "monster" | "experiment" | "construct" | "pursuer" | "structure";

/** Comportamientos que el motor sabe ejecutar; cada acción enemiga combina uno con sus parámetros. */
export type EnemyActionEffect =
  /** `sanity` y `hunger` se restan solo al integrante golpeado; con `damage` 0 la acción no hiere. */
  | { kind: "attack"; damage: number; missChance?: number; bleed?: number; condition?: ConditionId; sanity?: number; hunger?: number }
  | { kind: "chance"; chance: number; then: EnemyActionEffect; else: EnemyActionEffect }
  | { kind: "destroyOwnPart"; part: BodyPartName }
  | { kind: "stealCard"; max: number; onEmpty?: "rage" }
  /** Quita cordura a todos los integrantes vivos. */
  | { kind: "sanityAll"; amount: number }
  /** Cura la parte más dañada (sin devolver las destruidas) de sí mismo o del enemigo más herido, él incluido. */
  | { kind: "heal"; amount: number; target: "self" | "mostWounded" }
  /** Grito de mando: los demás enemigos con acción de Ira entran en Ira. */
  | { kind: "enrageAllies" }
  /** Añade un enemigo si hay menos de tres en pie; si no, resuelve `otherwise`. */
  | { kind: "summon"; enemy: string; otherwise: EnemyActionEffect }
  /** El enemigo queda Oculto hasta que ataque. */
  | { kind: "hide" }
  | { kind: "nothing" };

export interface EnemyActionDefinition {
  icon: string;
  effect: EnemyActionEffect;
  /** La acción termina la Ira del enemigo antes de resolverse. */
  endsRage?: boolean;
}

export interface WeightedEnemyAction {
  action: EnemyActionId;
  weight: number;
}

export interface EnemyDefinition {
  id: string;
  name: string;
  category: EnemyCategory;
  /** Ilustración provisional del bestiario hasta que haya arte. */
  icon: string;
  /** Estados con los que empieza cada combate, como el Oculto del Acechante. */
  conditions?: ConditionId[];
  /** Vida de cada parte; una parte con 0 no existe (no se puede apuntar ni cuenta para derrotarlo). */
  parts: Record<BodyPartName, number>;
  /** Acciones que elige en cada fase enemiga, con su peso relativo. */
  actions: WeightedEnemyAction[];
  /** Acción forzada mientras está en Ira. */
  rageAction?: EnemyActionId;
  /** Entra en Ira al perder una parte sin ser derrotado. */
  rageOnPartLoss?: boolean;
  /** Estructura (como los pilares del jefe): no actúa y no hace falta destruirla para ganar el combate. */
  structure?: boolean;
  /** Al ser destruido, daña una parte de los enemigos con esa ficha y opcionalmente les corta todas las extremidades. */
  onDefeat?: { enemy: string; part: BodyPartName; damage: number; cutsLimbs?: boolean };
  /**
   * Fichas de sus extremidades, como los tentáculos del Coloso: entran con él en combate y cada una tiene su vida y sus
   * ataques. Cortarlas no lo derrota, y caen con él.
   */
  limbs?: string[];
  /**
   * Solo en la ficha de una extremidad, en turnos: lo que recarga tras atacar, lo que le falta al empezar el combate y
   * lo que tarda en regenerarse si la cortan.
   */
  limb?: { recharge: number; initialRecharge: number; regeneration: number };
  lootPool?: WeightedLootEntry[];
}

export interface WeightedEncounter {
  enemy: string;
  weight: number;
}

export type SkillEffect =
  /** Duplica la armadura y el porcentaje de las cargas de un integrante, una vez por ronda. */
  | { kind: "doubleDefense" }
  /** Su dueño roba cartas. */
  | { kind: "draw"; cards: number }
  /** Descarta las demás cartas de la mano, de todos los integrantes, y cada uno roba tantas como haya descartado. */
  | { kind: "redraw" }
  /** Su dueño esquiva un golpe más esta ronda. */
  | { kind: "dodge" }
  /** El jefe pierde los ataques que preparaba esta ronda. */
  | { kind: "stallBoss" }
  /** Con `selfOnly`, solo sobre su dueño. */
  | { kind: "condition"; condition: "counter" | "aim"; selfOnly?: boolean };

export type CardDefinition =
  | {
      id: string;
      name: string;
      kind: "attack";
      family: AttackFamily;
      damage: number;
      /** Con él, una moneda decide el daño: este valor con cara o `damage` con cruz. */
      maxDamage?: number;
      hungerCost: number;
      /** Solo en los hechizos. */
      sanityCost?: number;
      /** Ni Oculto ni la Ceguera lo hacen fallar. */
      unerring?: boolean;
      headBonus: number;
      /** Probabilidad de fallar el ataque entero. */
      missChance?: number;
      /** Acumulaciones de sangrado que causa al acertar. */
      bleed?: number;
      /** Estado que causa al acertar; sin `chance`, siempre. */
      condition?: { id: EnemyAfflictionId; chance?: number };
      /** Partes al azar, de cualquier enemigo, que golpea además de la elegida. */
      extraTargets?: number;
      /** Golpea también el torso de los demás enemigos, sin contar las estructuras. */
      allEnemies?: boolean;
      /** Solo apunta a esa parte y, si acierta, la destruye; no usa `damage`. */
      destroys?: BodyPartName;
      /** Cartas que roba su dueño al jugarla, acierte o no. */
      drawCards?: number;
      /** Vida que recupera su dueño al acertar. */
      heal?: number;
      /** Hambre que recupera su dueño al acertar. */
      feeds?: number;
      /** No admite otras armas en el mismo mazo; los ataques consumibles no cuentan. */
      exclusive?: boolean;
      consumable: boolean;
      description: string;
    }
  /** Invoca un compañero con la vida máxima de quien lo llama, a cambio de su vida actual. */
  | {
      id: string;
      name: string;
      kind: "summon";
      companion: CompanionId;
      healthCost: number;
      consumable: boolean;
      description: string;
    }
  /** Convierte en compañero a un enemigo de esa categoría. */
  | {
      id: string;
      name: string;
      kind: "raise";
      companion: CompanionId;
      category: EnemyCategory;
      chance: number;
      sanityCost: number;
      consumable: boolean;
      description: string;
    }
  /** Quita a un enemigo su botín y se lo da a su dueño. */
  | {
      id: string;
      name: string;
      kind: "steal";
      consumable: boolean;
      description: string;
    }
  /** Dirige hacia un integrante las acciones enemigas de esta ronda. */
  | {
      id: string;
      name: string;
      kind: "lure";
      family: "spell" | "skill";
      sanityCost?: number;
      /** Solo sobre su dueño. */
      selfOnly?: boolean;
      consumable: boolean;
      description: string;
    }
  /** Habilidad sin objetivo enemigo. Sus efectos duran como mucho hasta el final de la fase enemiga. */
  | {
      id: string;
      name: string;
      kind: "skill";
      effect: SkillEffect;
      /** Está siempre en la primera mano de su dueño. */
      innate?: boolean;
      /** Se aparta al usarla y vuelve al mazo al acabar el combate. */
      oncePerCombat?: boolean;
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
  /** No va al mazo: ocupa un hueco de accesorio. */
  | {
      id: string;
      name: string;
      kind: "accessory";
      effects: AccessoryEffects;
      /** Es un alma: se muestra como una gema. */
      soul?: true;
      consumable: false;
      description: string;
    }
  | {
      id: string;
      name: string;
      kind: "restore";
      resource?: ResourceKind;
      amount?: number;
      /** Efecto que cura; sin stacks, elimina todas las acumulaciones. */
      cures?: { effect: CurableEffectId; stacks?: number };
      /** Solo en los hechizos. */
      sanityCost?: number;
      /** Actúa sobre todos los integrantes vivos, se use sobre quien se use. */
      wholeParty?: boolean;
      consumable: boolean;
      description: string;
    };

export interface ActionResult {
  state: CombatState;
  message: string;
  succeeded: boolean;
}
