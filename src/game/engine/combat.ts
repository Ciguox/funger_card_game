import { getCardDefinition } from "../content/cards";
import { ENEMY_ACTIONS, describeEnemyEffect } from "../content/enemyActions";
import { ENEMY_DEFINITIONS, getEnemyDefinition, getPartName } from "../content/enemies";
import { EQUIPMENT_COPY_LIMITS, getFoundCopies, MAX_DECK_SIZE } from "../content/items";
import { TUNING } from "../content/tuning";
import { t } from "../../i18n";
import type {
  CombatRoll,
  ActionResult,
  ActiveDefense,
  BodyPartName,
  CardDefinition,
  CardInstance,
  CharacterState,
  CombatSetupCharacter,
  CombatSetupEnemy,
  CombatState,
  DefenseEffect,
  EnemyActionEffect,
  EnemyAfflictionId,
  EnemyActionId,
  EnemyIntent,
  EnemyState,
  ResourceKind,
} from "../model/types";
import { getWeaponConflict } from "./deck";
import { nextRandom, pickWeighted, rollD20, shuffleWithSeed } from "./random";
import { applyCondition, CARD_LOCK_CONDITIONS, COMBAT_ONLY_CONDITIONS, cureEffect, hasCondition, hasCurableEffect, tickBleedAndPoison } from "./statusEffects";

export const UNASSIGNED_LOOT_OWNER_ID = "unassigned-loot";
export const NO_DEFENSE: ActiveDefense = { armor: 0, charges: 0, percentage: 0 };
const BODY_PARTS = ["head", "torso", "legs"] as const;

/** Vida de una parte con el multiplicador de la dificultad, redondeada hacia arriba. Una parte con 0 sigue sin existir. */
export function scaleEnemyHealth(health: number, multiplier: number): number {
  // Se descarta el error de coma flotante, que redondearía de más un producto exacto.
  return Math.ceil(Number((health * multiplier).toFixed(6)));
}

function makeEnemy(setup: CombatSetupEnemy, healthMultiplier: number): EnemyState {
  const [head, torso, legs] = [setup.parts.head, setup.parts.torso, setup.parts.legs].map((health) => scaleEnemyHealth(health, healthMultiplier));
  return {
    id: setup.id,
    definitionId: setup.definitionId,
    name: setup.name,
    parts: {
      head: { current: head, max: head },
      torso: { current: torso, max: torso },
      legs: { current: legs, max: legs },
    },
    defeated: false,
    intent: null,
    rage: false,
    stealCount: 0,
    stolenCards: [],
    bleed: 0,
    conditions: [...(ENEMY_DEFINITIONS[setup.definitionId]?.conditions ?? [])],
    recharge: 0,
    regeneration: 0,
  };
}

/** Los enemigos de una ficha y sus extremidades, que entran con él en combate. */
function makeEnemies(setup: CombatSetupEnemy, healthMultiplier: number): EnemyState[] {
  const limbs = (getEnemyDefinition(setup.definitionId).limbs ?? []).map((limbId) => {
    const definition = getEnemyDefinition(limbId);
    const limb = makeEnemy({ id: `${setup.id}-${limbId}`, definitionId: limbId, name: definition.name, parts: { ...definition.parts } }, healthMultiplier);
    return { ...limb, hostId: setup.id, recharge: definition.limb?.initialRecharge ?? 0 };
  });
  return [makeEnemy(setup, healthMultiplier), ...limbs];
}

/** Corta una extremidad: pierde el ataque que preparaba y sus estados, y empieza a regenerarse. */
function cutLimb(limb: EnemyState): EnemyState {
  const max = limb.parts.torso.max + (hasCondition(limb, "gangrene") ? TUNING.status.gangreneMaxHealthLoss : 0);
  return {
    ...limb,
    parts: { ...limb.parts, torso: { current: 0, max } },
    bleed: 0,
    conditions: [],
    defeated: true,
    intent: null,
    regeneration: getEnemyDefinition(limb.definitionId).limb?.regeneration ?? 0,
  };
}

/** Avanza un turno la recarga y la regeneración de las extremidades. La que vuelve tiene toda su vida y su ataque preparado. */
function advanceLimbs(state: CombatState): CombatState {
  const log = [...state.log];
  const enemies = state.enemies.map((enemy) => {
    if (!enemy.hostId) return enemy;
    if (!enemy.defeated) return { ...enemy, recharge: Math.max(0, enemy.recharge - 1) };
    if (enemy.regeneration > 1) return { ...enemy, regeneration: enemy.regeneration - 1 };
    log.push(t.combat.messages.limbRegrown(enemy.name));
    return { ...enemy, parts: { ...enemy.parts, torso: { ...enemy.parts.torso, current: enemy.parts.torso.max } }, defeated: false, recharge: 0, regeneration: 0 };
  });
  return { ...state, enemies, log };
}

function makeCharacter(setup: CombatSetupCharacter): CharacterState {
  const health = setup.health ?? 10;
  const hunger = setup.hunger ?? 10;
  const sanity = setup.sanity ?? 10;
  const maxHealth = Math.max(0, setup.maxHealth ?? health);
  const maxHunger = Math.max(0, setup.maxHunger ?? hunger);
  const maxSanity = Math.max(0, setup.maxSanity ?? sanity);
  const currentHealth = Math.max(0, Math.min(health, maxHealth));
  return {
    id: setup.id,
    name: setup.name,
    alive: currentHealth > 0,
    health: { current: currentHealth, max: maxHealth },
    hunger: { current: Math.max(0, Math.min(hunger, maxHunger)), max: maxHunger },
    sanity: { current: Math.max(0, Math.min(sanity, maxSanity)), max: maxSanity },
    deck: [...setup.deck],
    drawPile: [...setup.deck],
    discardPile: [],
    defense: NO_DEFENSE,
    bleed: setup.bleed ?? 0,
    conditions: [...(setup.conditions ?? [])],
    nextHandReduction: 0,
    sanityZeroRooms: setup.sanityZeroRooms ?? 0,
    deathCause: setup.deathCause ?? (currentHealth > 0 ? null : "combat"),
  };
}

function drawCards(
  character: CharacterState,
  hand: CardInstance[],
  count: number,
  seed: number,
): { character: CharacterState; hand: CardInstance[]; seed: number } {
  let nextCharacter = { ...character, drawPile: [...character.drawPile], discardPile: [...character.discardPile] };
  let nextHand = [...hand];
  let nextSeed = seed;

  for (let drawn = 0; drawn < count; drawn += 1) {
    if (nextCharacter.drawPile.length === 0 && nextCharacter.discardPile.length > 0) {
      const shuffled = shuffleWithSeed(nextCharacter.discardPile, nextSeed);
      nextCharacter.drawPile = shuffled.items;
      nextCharacter.discardPile = [];
      nextSeed = shuffled.seed;
    }
    const card = nextCharacter.drawPile.pop();
    if (!card) break;
    nextHand.push(card);
  }

  return { character: nextCharacter, hand: nextHand, seed: nextSeed };
}

function finalPhase(party: CharacterState[], enemies: EnemyState[]): CombatState["phase"] {
  if (party.every((character) => !character.alive)) return "defeat";
  // Ni las estructuras (los pilares del jefe) ni las extremidades hace falta destruirlas para ganar.
  const fighters = enemies.filter((enemy) => !enemy.hostId && !getEnemyDefinition(enemy.definitionId).structure);
  if (fighters.length > 0 && fighters.every((enemy) => enemy.defeated)) return "victory";
  return "player";
}

/** Un enemigo cae cuando su cabeza (si la tiene) o su torso llegan a cero. */
function isDefeated(parts: EnemyState["parts"]): boolean {
  return (parts.head.max > 0 && parts.head.current === 0) || parts.torso.current === 0;
}

/** Los derrotados y las estructuras no sufren efectos de estado. */
function canBeAfflicted(enemy: EnemyState): boolean {
  return !enemy.defeated && !getEnemyDefinition(enemy.definitionId).structure;
}

/** Aplica a un enemigo el sangrado y el estado de un ataque (docs/diseno/efectos-de-estado.md#en-los-enemigos). */
function afflictEnemy(enemy: EnemyState, bleed: number, condition: EnemyAfflictionId | null): EnemyState {
  const next = bleed > 0 ? { ...enemy, bleed: enemy.bleed + bleed } : enemy;
  if (!condition || hasCondition(enemy, condition)) return next;
  // Sin acciones, como el cuerpo del Coloso, no hay nada que la confusión pueda impedir.
  if (condition === "confused" && getEnemyDefinition(enemy.definitionId).actions.length === 0) return next;
  const afflicted = { ...next, conditions: [...next.conditions, condition] };
  if (condition !== "gangrene") return afflicted;
  const max = Math.max(1, enemy.parts.torso.max - TUNING.status.gangreneMaxHealthLoss);
  return { ...afflicted, parts: { ...enemy.parts, torso: { current: Math.min(enemy.parts.torso.current, max), max } } };
}

/** Pone al enemigo en Ira y cambia ya su intención a la acción de Ira, para que el jugador lo vea venir. */
function enrage(enemy: EnemyState, party: CharacterState[]): EnemyState {
  const rageAction = getEnemyDefinition(enemy.definitionId).rageAction;
  const target = party.find((member) => member.id === enemy.intent?.targetCharacterId && member.alive) ?? party.find((member) => member.alive);
  return { ...enemy, rage: true, intent: rageAction && target ? makeIntent(rageAction, target.id) : enemy.intent };
}

/**
 * Reacciones al daño recibido: un enemigo destruido con `onDefeat` daña a otros (la Purga de los pilares), una
 * extremidad cortada empieza a regenerarse y un enemigo con `rageOnPartLoss` entra en Ira al perder una parte.
 */
function reactToEnemyDamage(state: CombatState, before: EnemyState[]): CombatState {
  let enemies = state.enemies;
  const log = [...state.log];
  for (const destroyed of enemies.filter((enemy) => enemy.defeated && !before.find((item) => item.id === enemy.id)?.defeated)) {
    const effect = getEnemyDefinition(destroyed.definitionId).onDefeat;
    if (!effect) continue;
    const hostIds = enemies.filter((enemy) => enemy.definitionId === effect.enemy && !enemy.defeated).map((enemy) => enemy.id);
    enemies = enemies.map((enemy) => {
      if (effect.cutsLimbs && enemy.hostId && hostIds.includes(enemy.hostId) && !enemy.defeated) return cutLimb(enemy);
      if (!hostIds.includes(enemy.id)) return enemy;
      const part = enemy.parts[effect.part];
      const parts = { ...enemy.parts, [effect.part]: { ...part, current: Math.max(0, part.current - effect.damage) } };
      log.push(t.combat.messages.purge(destroyed.name, enemy.name, effect.damage, effect.cutsLimbs ?? false));
      return { ...enemy, parts, defeated: isDefeated(parts) };
    });
  }
  enemies = enemies.map((enemy) => {
    const previous = before.find((item) => item.id === enemy.id);
    if (enemy.hostId && enemy.defeated && enemy.regeneration === 0) {
      const cut = cutLimb(enemy);
      log.push(t.combat.messages.limbCut(enemy.name, cut.regeneration));
      return cut;
    }
    const lostPart = previous && (["head", "torso", "legs"] as const).some((part) => previous.parts[part].current > 0 && enemy.parts[part].current === 0);
    if (!lostPart || enemy.defeated || enemy.rage || !getEnemyDefinition(enemy.definitionId).rageOnPartLoss) return enemy;
    log.push(t.combat.messages.partLossRage(enemy.name));
    return enrage(enemy, state.party);
  });
  return { ...state, enemies, log };
}

/** Los enemigos recién derrotados sueltan su botín en la mano común: el equipo, con todas sus copias. */
function dropLoot(state: CombatState, before: EnemyState[]): CombatState {
  let seed = state.seed;
  const hand = [...state.hand];
  const pendingLoot = [...state.pendingLoot];
  const log = [...state.log];
  for (const enemy of state.enemies.filter((item) => item.defeated && !before.find((previous) => previous.id === item.id)?.defeated)) {
    const pool = ENEMY_DEFINITIONS[enemy.definitionId]?.lootPool?.filter((entry) => entry.weight > 0) ?? [];
    if (pool.length === 0) continue;
    const roll = nextRandom(seed);
    seed = roll.seed;
    const { definitionId } = pickWeighted(pool, roll.value);
    for (let copy = 0; copy < getFoundCopies(definitionId); copy += 1) {
      const instanceId = `loot-${enemy.id}-${state.round}-${seed}-${copy}`;
      hand.push({ instanceId, definitionId, ownerId: UNASSIGNED_LOOT_OWNER_ID });
      pendingLoot.push({ cardInstanceId: instanceId, enemyId: enemy.id, enemyName: enemy.name });
    }
    log.push(t.combat.messages.lootAppears(getCardDefinition(definitionId).name));
  }
  return { ...state, seed, hand, pendingLoot, log };
}

function finishCombat(state: CombatState, phase: "victory" | "defeat"): CombatState {
  const party = state.party.map((character) => ({
    ...character,
    drawPile: [...character.deck],
    discardPile: [],
    defense: NO_DEFENSE,
    conditions: character.conditions.filter((id) => !COMBAT_ONLY_CONDITIONS.includes(id)),
  }));
  const enemies = state.enemies.map((enemy) => ({ ...enemy, intent: null, stolenCards: [] }));
  return { ...state, phase, party, enemies, hand: [], pendingLoot: [], illusions: [], displacedLimbs: [] };
}

function finishIfNeeded(state: CombatState): CombatState {
  const phase = finalPhase(state.party, state.enemies);
  if (phase === "victory" && state.pendingLoot.length > 0) return state;
  return phase === "victory" || phase === "defeat" ? finishCombat(state, phase) : state;
}

function makeIntent(action: EnemyActionId, targetCharacterId: string): EnemyIntent {
  const definition = ENEMY_ACTIONS[action];
  return { action, targetCharacterId, icon: definition.icon, label: t.enemyIntents[action].label, description: describeEnemyEffect(definition.effect) };
}

function prepareEnemyIntents(state: CombatState): CombatState {
  const livingParty = state.party.filter((character) => character.alive);
  if (livingParty.length === 0) return finishCombat(state, "defeat");

  let seed = state.seed;
  const enemies = state.enemies.map((enemy) => {
    const definition = getEnemyDefinition(enemy.definitionId);
    if (enemy.defeated || definition.actions.length === 0 || enemy.recharge > 0) return { ...enemy, intent: null };

    let action: EnemyActionId;
    if (enemy.rage && definition.rageAction) {
      action = definition.rageAction;
    } else {
      const actionRoll = nextRandom(seed);
      seed = actionRoll.seed;
      action = pickWeighted(definition.actions, actionRoll.value).action;
    }

    const targetRoll = nextRandom(seed);
    seed = targetRoll.seed;
    const target = livingParty[Math.floor(targetRoll.value * livingParty.length)];
    return { ...enemy, intent: makeIntent(action, target.id) };
  });
  return { ...state, seed, enemies };
}

export function startCombat(
  partySetup: CombatSetupCharacter[],
  enemySetup: CombatSetupEnemy[],
  initialSeed = 1,
  bossArrived = false,
  enemyHealthMultiplier = 1,
): CombatState {
  let state: CombatState = {
    phase: "player",
    round: 1,
    seed: initialSeed >>> 0,
    party: partySetup.map(makeCharacter),
    enemies: enemySetup.flatMap((enemy) => makeEnemies(enemy, enemyHealthMultiplier)),
    hand: [],
    consumedCards: [],
    pendingLoot: [],
    log: [t.combat.messages.combatStarts],
    roundsCompleted: 0,
    bossArrived,
    enemyHealthMultiplier,
    illusions: [],
    displacedLimbs: [],
    rolls: [],
  };

  for (const character of state.party) {
    const shuffled = shuffleWithSeed(character.drawPile, state.seed);
    state.seed = shuffled.seed;
    const drawn = drawCards({ ...character, drawPile: shuffled.items }, state.hand, TUNING.combat.handSize, state.seed);
    state.seed = drawn.seed;
    state.hand = drawn.hand;
    state.party = state.party.map((member) => member.id === character.id ? drawn.character : member);
  }

  return placeIllusions(prepareEnemyIntents(state));
}

export const ILLUSION_PREFIX = "illusion:";

/**
 * Si hay algún integrante sin cordura, mezcla con la semilla los enemigos reales y una copia ilusoria de cada enemigo en
 * pie. Todos los que no tienen cordura ven la misma colocación, y la copia que uno desvanece desaparece para todos.
 * De un enemigo con extremidades solo se copian estas: él no se mueve, y la semilla decide si el sitio de atrás lo ocupa
 * la copia o la extremidad real. Las estructuras no se copian.
 * Va después de las intenciones para no alterar las tiradas de las partidas sin ilusiones.
 */
function placeIllusions(state: CombatState): CombatState {
  const affected = state.party.some((member) => member.alive && member.sanity.current === 0);
  if (state.phase !== "player" || !affected) return { ...state, illusions: [], displacedLimbs: [] };
  const placed = state.enemies.filter((enemy) => !enemy.hostId).map((enemy) => enemy.id);
  const limbs = state.enemies.filter((enemy) => enemy.hostId);
  const copies = state.enemies.filter((enemy) => {
    const definition = getEnemyDefinition(enemy.definitionId);
    return !enemy.defeated && !enemy.hostId && !definition.limbs && !definition.structure;
  }).map((enemy) => `${ILLUSION_PREFIX}${enemy.id}`);
  // Sin copias no hay nada que mezclar: cada uno se queda en su sitio.
  const shuffled = copies.length > 0 ? shuffleWithSeed([...placed, ...copies], state.seed) : { items: placed, seed: state.seed };
  let seed = shuffled.seed;
  const displacedLimbs: string[] = [];
  const limbSlots = limbs.flatMap((limb) => {
    if (limb.defeated) return [limb.id];
    const roll = nextRandom(seed);
    seed = roll.seed;
    const copy = `${ILLUSION_PREFIX}${limb.id}`;
    if (roll.value < 0.5) return [limb.id, copy];
    displacedLimbs.push(limb.id);
    return [copy, limb.id];
  });
  return { ...state, seed, illusions: [...shuffled.items, ...limbSlots], displacedLimbs };
}

/**
 * Enemigos que ve un integrante al seleccionar uno de sus ataques, en orden, o null si no tiene ilusiones
 * (tiene cordura o no hay colocación). Las copias de un enemigo derrotado desaparecen; las demás no se mueven.
 */
export function getIllusionLayout(state: CombatState, characterId: string): string[] | null {
  const member = state.party.find((item) => item.id === characterId);
  if (!member?.alive || member.sanity.current > 0 || state.illusions.length === 0) return null;
  return state.illusions.filter((id) => !id.startsWith(ILLUSION_PREFIX) || !state.enemies.find((enemy) => `${ILLUSION_PREFIX}${enemy.id}` === id)?.defeated);
}

/** Si esa extremidad, real o copia, se ve en el sitio de atrás mientras hay ilusiones. */
export function isLimbBehind(state: CombatState, slotId: string): boolean {
  const illusion = slotId.startsWith(ILLUSION_PREFIX);
  const displaced = state.displacedLimbs.includes(illusion ? slotId.slice(ILLUSION_PREFIX.length) : slotId);
  return illusion ? !displaced : displaced;
}

function fail(state: CombatState, message: string): ActionResult {
  return { state, message, succeeded: false };
}

function moveCardToDiscard(state: CombatState, card: CardInstance, consumable: boolean): CombatState {
  const hand = state.hand.filter((item) => item.instanceId !== card.instanceId);
  const party = state.party.map((character) => {
    if (character.id !== card.ownerId) return character;
    const deck = consumable ? character.deck.filter((item) => item.instanceId !== card.instanceId) : character.deck;
    const discardPile = consumable ? character.discardPile : [...character.discardPile, card];
    return { ...character, deck, discardPile };
  });
  const consumedCards = consumable ? [...state.consumedCards, card] : state.consumedCards;
  return { ...state, hand, party, consumedCards };
}

function changeResource(character: CharacterState, resource: ResourceKind, amount: number): CharacterState {
  const bar = character[resource];
  const current = Math.max(0, Math.min(bar.max, bar.current + amount));
  return {
    ...character,
    [resource]: { ...bar, current },
    alive: resource === "health" && current === 0 ? false : character.alive,
    deathCause: resource === "health" && current === 0 ? "combat" : character.deathCause,
  };
}

export function applyRestoreCard(character: CharacterState, definition: Extract<CardDefinition, { kind: "restore" }>): CharacterState {
  const restored = definition.resource ? changeResource(character, definition.resource, definition.amount ?? 0) : character;
  return definition.cures ? cureEffect(restored, definition.cures.effect, definition.cures.stacks) : restored;
}

export function canRestoreCharacter(character: CharacterState, definition: Extract<CardDefinition, { kind: "restore" }>): boolean {
  const restoresBar = definition.resource !== undefined && character[definition.resource].current < character[definition.resource].max;
  return restoresBar || Boolean(definition.cures && hasCurableEffect(character, definition.cures.effect));
}

/** Mensaje para una carta de recuperación que no tendría efecto sobre el objetivo. */
export function getUselessRestoreMessage(character: CharacterState, definition: Extract<CardDefinition, { kind: "restore" }>): string {
  return definition.resource
    ? t.combat.messages.noResourceNeeded(character.name, t.resources[definition.resource])
    : t.combat.messages.nothingToCure(character.name, t.statusEffects[definition.cures!.effect].name);
}

function hurtCharacter(state: CombatState, characterId: string, rawDamage: number): { state: CombatState; damage: number } {
  const target = state.party.find((member) => member.id === characterId && member.alive);
  if (!target) return { state, damage: 0 };
  const { armor, charges, percentage } = target.defense;
  let damage = Math.max(0, rawDamage);
  if (charges > 0) damage = Math.floor(damage * (1 - percentage));
  const absorbed = Math.min(armor, damage);
  damage -= absorbed;
  const defense = { armor: armor - absorbed, charges: Math.max(0, charges - 1), percentage: charges > 1 ? percentage : 0 };
  const updatedTarget = changeResource(target, "health", -damage);
  const party = state.party.map((member) => member.id === target.id ? { ...updatedTarget, defense } : member);
  return { state: { ...state, party }, damage };
}

/** Por qué un integrante no puede usar ninguna de sus cartas ahora (Confuso, Paralizado), o null si puede. */
export function getCardLockMessage(character: CharacterState): string | null {
  const lock = CARD_LOCK_CONDITIONS.find((id) => hasCondition(character, id));
  return lock ? t.combat.messages.cardsLocked(character.name, t.statusEffects[lock].name) : null;
}

export function playCard(
  state: CombatState,
  cardInstanceId: string,
  targetId: string,
  targetPart?: BodyPartName,
): ActionResult {
  if (state.phase !== "player") return fail(state, t.combat.messages.phasePlayerOnly);
  const card = state.hand.find((item) => item.instanceId === cardInstanceId);
  if (!card) return fail(state, t.combat.messages.cardNotInHand);
  if (card.ownerId === UNASSIGNED_LOOT_OWNER_ID) return fail(state, t.combat.messages.assignLootFirst);
  const actor = state.party.find((member) => member.id === card.ownerId);
  if (!actor?.alive) return fail(state, t.combat.messages.ownerCannotAct);
  const lockMessage = getCardLockMessage(actor);
  if (lockMessage) return fail(state, lockMessage);
  const definition = getCardDefinition(card.definitionId);

  if (definition.kind === "attack") {
    if (!targetPart) return fail(state, t.combat.messages.chooseEnemyPart);
    // Una ilusión copia al enemigo real: se apunta a sus partes, pero el ataque siempre falla y la ilusión desaparece.
    const illusion = targetId.startsWith(ILLUSION_PREFIX);
    const layout = getIllusionLayout(state, actor.id);
    if (illusion && !layout?.includes(targetId)) return fail(state, t.combat.messages.enemyUnavailable);
    const enemyId = illusion ? targetId.slice(ILLUSION_PREFIX.length) : targetId;
    const enemy = state.enemies.find((item) => item.id === enemyId && !item.defeated);
    if (!enemy) return fail(state, t.combat.messages.enemyUnavailable);
    if (enemy.parts[targetPart].current <= 0) return fail(state, t.combat.messages.partDestroyed);

    let nextState = state;
    let nextActor = actor;
    const starving = definition.hungerCost > 0 && actor.hunger.current === 0;
    if (definition.hungerCost > 0) {
      if (nextActor.hunger.current > 0) {
        nextActor = changeResource(nextActor, "hunger", -definition.hungerCost);
      } else {
        const maxHealth = Math.max(0, nextActor.health.max - 1);
        const currentHealth = Math.min(maxHealth, nextActor.health.current);
        nextActor = { ...nextActor, health: { current: currentHealth, max: maxHealth }, alive: currentHealth > 0, deathCause: currentHealth === 0 ? "starvation" : nextActor.deathCause };
      }
      nextState = { ...nextState, party: nextState.party.map((member) => member.id === actor.id ? nextActor : member) };
      if (!nextActor.alive && nextActor.deathCause === "starvation") {
        const survivor = nextState.party.find((member) => member.id !== actor.id && member.alive);
        if (survivor) {
          const meat: CardInstance = { instanceId: `meat-death-${actor.id}-${state.round}-${card.instanceId}`, definitionId: "meat", ownerId: survivor.id };
          nextState = { ...nextState, hand: [...nextState.hand, meat], party: nextState.party.map((member) => member.id === survivor.id ? { ...member, deck: [...member.deck, meat] } : member) };
        }
      }
    }

    let seed = nextState.seed;
    const rolls: CombatRoll[] = [];
    const draw = () => {
      const random = nextRandom(seed);
      seed = random.seed;
      return random.value;
    };
    /** Una probabilidad de fallar; las del 50% se ven como una moneda. */
    const flipToHit = (missChance: number) => {
      const heads = draw() >= missChance;
      if (missChance === 0.5) rolls.push({ kind: "coin", ownerId: actor.id, meaning: "hit", heads });
      return heads;
    };
    /** Si el golpe acierta en esa parte: la moneda de un enemigo oculto y el d20 de la cabeza. */
    const strikes = (target: EnemyState, part: BodyPartName) => {
      if (hasCondition(target, "hidden") && !flipToHit(0.5)) return false;
      if (part !== "head" || target.parts.legs.current <= 0) return true;
      const result = rollD20(seed);
      seed = result.seed;
      const success = result.roll + definition.headBonus >= 20;
      rolls.push({ kind: "d20", ownerId: actor.id, value: result.roll, bonus: definition.headBonus, success });
      return success;
    };
    // La Ceguera y el fallo propio del arma deciden el ataque entero; lo demás, cada parte golpeada.
    const swings = !illusion && (!hasCondition(actor, "blind") || flipToHit(0.5)) && (!definition.missChance || flipToHit(definition.missChance));
    const hits = swings && strikes(enemy, targetPart) ? [{ enemy, part: targetPart }] : [];
    const primaryHit = hits.length > 0;
    if (swings && definition.extraTargets) {
      // Al azar no se busca la cabeza de quien sigue en pie: necesitaría su propia tirada.
      const others = nextState.enemies.filter((item) => !item.defeated).flatMap((item) => BODY_PARTS
        .filter((part) => item.parts[part].current > 0 && !(item.id === enemy.id && part === targetPart) && !(part === "head" && item.parts.legs.current > 0))
        .map((part) => ({ enemy: item, part })));
      const shuffled = shuffleWithSeed(others, seed);
      seed = shuffled.seed;
      hits.push(...shuffled.items.slice(0, definition.extraTargets).filter((other) => strikes(other.enemy, other.part)));
    }

    let damage = definition.damage;
    if (definition.maxDamage !== undefined && hits.length > 0) damage += Math.floor(draw() * (definition.maxDamage - definition.damage + 1));
    if (starving) damage = Math.floor(damage / 2);

    let enemies = nextState.enemies;
    let reactionLog: string[] = [];
    if (hits.length > 0) {
      enemies = enemies.map((item) => {
        const struck = hits.filter((other) => other.enemy.id === item.id);
        if (struck.length === 0) return item;
        const parts = struck.reduce<EnemyState["parts"]>((current, { part }) => ({ ...current, [part]: { ...current[part], current: Math.max(0, current[part].current - damage) } }), item.parts);
        return { ...item, parts, defeated: isDefeated(parts) };
      });
      const exposed = enemies.filter((item) => canBeAfflicted(item) && hits.some((other) => other.enemy.id === item.id)).map((item) => item.id);
      const { condition } = definition;
      let afflicts = condition !== undefined && exposed.length > 0;
      if (afflicts && condition?.chance !== undefined) {
        afflicts = draw() < condition.chance;
        if (condition.chance === 0.5) rolls.push({ kind: "coin", ownerId: actor.id, meaning: "chance", heads: afflicts });
      }
      const afflictionLog: string[] = [];
      enemies = enemies.map((item) => {
        if (!exposed.includes(item.id)) return item;
        const afflicted = afflictEnemy(item, definition.bleed ?? 0, afflicts && condition ? condition.id : null);
        if (afflicted.bleed > item.bleed) afflictionLog.push(t.combat.messages.enemyAfflicted(item.name, t.statusEffects.bleed.name));
        if (condition && afflicted.conditions.length > item.conditions.length) afflictionLog.push(t.combat.messages.enemyAfflicted(item.name, t.statusEffects[condition.id].name));
        return afflicted;
      });
      const reacted = reactToEnemyDamage({ ...nextState, enemies }, nextState.enemies);
      enemies = reacted.enemies;
      reactionLog = [...afflictionLog, ...reacted.log.slice(nextState.log.length)];
      if (definition.heal && nextActor.alive) {
        const healed = changeResource(nextActor, "health", definition.heal);
        const amount = healed.health.current - nextActor.health.current;
        nextState = { ...nextState, party: nextState.party.map((member) => member.id === actor.id ? healed : member) };
        if (amount > 0) reactionLog.push(t.combat.messages.playerAttackHeals(actor.name, amount));
      }
    }

    nextState = moveCardToDiscard(dropLoot({
      ...nextState,
      seed,
      enemies,
      rolls: [...nextState.rolls, ...rolls],
      illusions: illusion ? nextState.illusions.filter((id) => id !== targetId) : nextState.illusions,
    }, state.enemies), card, definition.consumable);
    const drawer = nextState.party.find((member) => member.id === actor.id);
    if (definition.drawCards && drawer?.alive) {
      const drawn = drawCards(drawer, nextState.hand, definition.drawCards, nextState.seed);
      const count = drawn.hand.length - nextState.hand.length;
      nextState = { ...nextState, seed: drawn.seed, hand: drawn.hand, party: nextState.party.map((member) => member.id === drawer.id ? drawn.character : member) };
      if (count > 0) reactionLog.push(t.combat.messages.playerDraws(actor.name, count));
    }
    const message = illusion
      ? t.combat.messages.playerAttackIllusion(actor.name, enemy.name)
      : [
        ...(primaryHit ? [] : [t.combat.messages.playerAttackMiss(actor.name, rolls.some((roll) => roll.kind === "d20"))]),
        ...hits.map((other) => t.combat.messages.playerAttackHit(actor.name, definition.name, damage, other.enemy.name, getPartName(getEnemyDefinition(other.enemy.definitionId), other.part))),
      ].join(" ");
    nextState = finishIfNeeded({ ...nextState, log: [...nextState.log, message, ...reactionLog] });
    return { state: nextState, message, succeeded: true };
  }

  if (definition.kind === "block") {
    const target = state.party.find((member) => member.id === targetId && member.alive);
    if (!target) return fail(state, t.combat.messages.chooseLivingBlockTarget);
    const added: DefenseEffect = definition.defense;
    const current = target.defense;
    const defense: ActiveDefense = {
      armor: current.armor + (added.armor ?? 0),
      charges: current.charges + (added.charges ?? 0),
      percentage: Math.max(current.percentage, added.charges ? added.percentage ?? 0 : 0),
    };
    const party = state.party.map((member) => member.id === target.id ? { ...member, defense } : member);
    const nextState = moveCardToDiscard({ ...state, party }, card, definition.consumable);
    const message = t.combat.messages.playerBlocks(actor.name, definition.name, target.name);
    return { state: { ...nextState, log: [...nextState.log, message] }, message, succeeded: true };
  }

  const target = state.party.find((member) => member.id === targetId && member.alive);
  if (!target) return fail(state, t.combat.messages.chooseLivingRestoreTarget);
  if (!canRestoreCharacter(target, definition)) return fail(state, getUselessRestoreMessage(target, definition));
  const party = state.party.map((member) => {
    if (member.id !== target.id) return member;
    return applyRestoreCard(member, definition);
  });
  const nextState = moveCardToDiscard({ ...state, party }, card, definition.consumable);
  const message = t.combat.messages.playerRestores(actor.name, definition.name, target.name);
  return { state: { ...nextState, log: [...nextState.log, message] }, message, succeeded: true };
}

export function endPlayerPhase(state: CombatState): ActionResult {
  if (state.phase !== "player") return fail(state, t.combat.messages.notPlayerPhase);
  if (state.hand.some((card) => card.ownerId === UNASSIGNED_LOOT_OWNER_ID)) return fail(state, t.combat.messages.assignLootBeforeEnding);
  // La confusión de un integrante dura su fase: al terminarla, desaparece.
  const party = state.party.map((member) => hasCondition(member, "confused") ? { ...member, conditions: member.conditions.filter((id) => id !== "confused") } : member);
  const nextState = { ...state, party, phase: "enemy" as const, log: [...state.log, t.combat.messages.enemyPhase] };
  return { state: nextState, message: t.combat.messages.enemyPhase, succeeded: true };
}

export function assignLootCard(state: CombatState, cardInstanceId: string, characterId: string): ActionResult {
  if (state.phase !== "player") return fail(state, t.combat.messages.lootPlayerPhaseOnly);
  const isPendingLoot = state.pendingLoot.some((loot) => loot.cardInstanceId === cardInstanceId);
  const card = isPendingLoot ? state.hand.find((item) => item.instanceId === cardInstanceId && item.ownerId === UNASSIGNED_LOOT_OWNER_ID) : undefined;
  if (!card) return fail(state, t.combat.messages.staleLoot);
  const recipientError = getLootRecipientError(state, characterId, card.definitionId);
  if (recipientError) return fail(state, recipientError);
  const character = state.party.find((member) => member.id === characterId)!;
  const ownedCard = { ...card, ownerId: character.id };
  const nextState = finishIfNeeded({
    ...state,
    hand: state.hand.map((item) => item.instanceId === card.instanceId ? ownedCard : item),
    party: state.party.map((member) => member.id === character.id ? { ...member, deck: [...member.deck, ownedCard] } : member),
    pendingLoot: state.pendingLoot.filter((loot) => loot.cardInstanceId !== card.instanceId),
    log: [...state.log, t.combat.messages.lootAssignedLog(character.name, getCardDefinition(card.definitionId).name)],
  });
  return { state: nextState, message: t.combat.messages.cardReceived(character.name, getCardDefinition(card.definitionId).name), succeeded: true };
}

/** Con definitionId comprueba también las reglas del equipo (copias y armas exclusivas), que el botín puede incluir. */
export function getLootRecipientError(state: CombatState, characterId: string, definitionId?: string): string | null {
  if (state.phase !== "player") return t.combat.messages.lootPlayerPhaseOnly;
  const character = state.party.find((member) => member.id === characterId && member.alive);
  if (!character) return t.combat.messages.chooseLivingMember;
  if (character.deck.length >= MAX_DECK_SIZE) return t.combat.messages.deckFull(character.name);
  const copyLimit = definitionId ? EQUIPMENT_COPY_LIMITS[definitionId] : undefined;
  if (copyLimit !== undefined && character.deck.filter((card) => card.definitionId === definitionId).length >= copyLimit) {
    return t.runMessages.equipmentCopyLimit(getCardDefinition(definitionId!).name, copyLimit);
  }
  const exclusive = definitionId ? getWeaponConflict(character.deck, [definitionId]) : null;
  return exclusive ? t.runMessages.exclusiveWeapon(exclusive) : null;
}

export function discardUnassignedLoot(state: CombatState, cardInstanceId: string): ActionResult {
  if (state.phase !== "player") return fail(state, t.combat.messages.lootPhaseOnly);
  const card = state.hand.find((item) => item.instanceId === cardInstanceId && item.ownerId === UNASSIGNED_LOOT_OWNER_ID);
  if (!card) return fail(state, t.combat.messages.staleLoot);
  const nextState = finishIfNeeded({
    ...state,
    hand: state.hand.filter((item) => item.instanceId !== cardInstanceId),
    pendingLoot: state.pendingLoot.filter((loot) => loot.cardInstanceId !== cardInstanceId),
    log: [...state.log, t.combat.messages.lootLeftLog(getCardDefinition(card.definitionId).name)],
  });
  return { state: nextState, message: t.combat.messages.lootLeft, succeeded: true };
}

export function storeUnassignedLoot(state: CombatState, cardInstanceId: string): { result: ActionResult; card: CardInstance | null } {
  if (state.phase !== "player") return { result: fail(state, t.combat.messages.storeLootPhaseOnly), card: null };
  const isPendingLoot = state.pendingLoot.some((loot) => loot.cardInstanceId === cardInstanceId);
  const card = isPendingLoot ? state.hand.find((item) => item.instanceId === cardInstanceId && item.ownerId === UNASSIGNED_LOOT_OWNER_ID) : undefined;
  if (!card) return { result: fail(state, t.combat.messages.staleLoot), card: null };
  const nextState = finishIfNeeded({
    ...state,
    hand: state.hand.filter((item) => item.instanceId !== cardInstanceId),
    pendingLoot: state.pendingLoot.filter((loot) => loot.cardInstanceId !== cardInstanceId),
    log: [...state.log, t.combat.messages.lootStoredLog(getCardDefinition(card.definitionId).name)],
  });
  return { result: { state: nextState, message: t.combat.messages.lootStored, succeeded: true }, card: { ...card, ownerId: "inventory" } };
}

export function applyEnemyDamage(state: CombatState, characterId: string, rawDamage: number): ActionResult {
  if (state.phase !== "enemy") return fail(state, t.combat.messages.enemyDamagePhaseOnly);
  const target = state.party.find((member) => member.id === characterId && member.alive);
  if (!target) return fail(state, t.combat.messages.targetUnavailable);
  const hurt = hurtCharacter(state, characterId, rawDamage);
  const message = t.combat.messages.targetTakesDamage(target.name, hurt.damage);
  const nextState = finishIfNeeded({ ...hurt.state, log: [...hurt.state.log, message] });
  return { state: nextState, message, succeeded: true };
}

interface EnemyActionContext {
  enemyId: string;
  enemyName: string;
  action: EnemyActionId;
  label: string;
  target: CharacterState | undefined;
}

/** Los efectos que actúan sobre un integrante necesitan uno vivo; si no queda ninguno, el combate está perdido. */
function needsTarget(effect: EnemyActionEffect): boolean {
  return effect.kind === "attack" || effect.kind === "stealCard";
}

/** Solo las probabilidades del 50% se muestran con una moneda; las demás aún no tienen tirada visible. */
function withCoin(state: CombatState, ownerId: string, chance: number, meaning: "hit" | "chance", heads: boolean): CombatRoll[] {
  return chance === 0.5 ? [...state.rolls, { kind: "coin", ownerId, meaning, heads }] : state.rolls;
}

function withLog(state: CombatState, message: string): CombatState {
  return { ...state, log: [...state.log, message] };
}

/** Ejecuta un efecto de acción enemiga. Cada acción puede sustituir los textos del registro en i18n (enemyIntents). */
function applyEnemyEffect(state: CombatState, context: EnemyActionContext, effect: EnemyActionEffect): CombatState {
  const texts = t.enemyIntents[context.action];
  const { enemyId, enemyName, target } = context;
  switch (effect.kind) {
    case "nothing":
      return withLog(state, texts.idle?.(enemyName) ?? t.combat.messages.enemyIdle(enemyName));
    case "sanityAll": {
      const party = state.party.map((member) => member.alive ? changeResource(member, "sanity", -effect.amount) : member);
      return withLog({ ...state, party }, t.combat.messages.enemySanityAll(enemyName, context.label, effect.amount));
    }
    case "chance": {
      const roll = nextRandom(state.seed);
      const heads = roll.value < effect.chance;
      return applyEnemyEffect({ ...state, seed: roll.seed, rolls: withCoin(state, enemyId, effect.chance, "chance", heads) }, context, heads ? effect.then : effect.else);
    }
    case "destroyOwnPart": {
      const enemies = state.enemies.map((item) => item.id === enemyId
        ? { ...item, parts: { ...item.parts, [effect.part]: { ...item.parts[effect.part], current: 0 } } }
        : item);
      return withLog({ ...state, enemies }, texts.selfHarm?.(enemyName) ?? t.combat.messages.enemyDestroysOwnPart(enemyName, context.label, t.bodyParts[effect.part]));
    }
    case "attack": {
      let nextState = state;
      if (effect.missChance !== undefined) {
        const roll = nextRandom(nextState.seed);
        nextState = { ...nextState, seed: roll.seed, rolls: withCoin(nextState, enemyId, effect.missChance, "hit", roll.value >= effect.missChance) };
        if (roll.value < effect.missChance) return withLog(nextState, texts.miss?.(enemyName) ?? t.combat.messages.enemyMiss(enemyName, context.label));
      }
      const result = effect.damage > 0 ? hurtCharacter(nextState, target!.id, effect.damage) : { state: nextState, damage: 0 };
      const party = result.state.party.map((member) => {
        if (member.id !== target!.id) return member;
        let hit = effect.bleed ? { ...member, bleed: member.bleed + effect.bleed } : member;
        if (effect.sanity) hit = changeResource(hit, "sanity", -effect.sanity);
        if (effect.hunger) hit = changeResource(hit, "hunger", -effect.hunger);
        return effect.condition ? applyCondition(hit, effect.condition) : hit;
      });
      const message = effect.damage === 0
        ? t.combat.messages.enemyAffects(enemyName, context.label, target!.name)
        : texts.hit?.(enemyName, target!.name, result.damage) ?? t.combat.messages.enemyAttack(enemyName, context.label, target!.name, result.damage);
      return withLog({ ...result.state, party }, message);
    }
    case "heal": {
      const missing = (enemy: EnemyState, part: BodyPartName) => enemy.parts[part].current > 0 ? enemy.parts[part].max - enemy.parts[part].current : 0;
      const wounds = (enemy: EnemyState) => BODY_PARTS.reduce((total, part) => total + missing(enemy, part), 0);
      const healed = state.enemies
        .filter((item) => !item.defeated && (effect.target === "mostWounded" || item.id === enemyId))
        .reduce<EnemyState | null>((best, item) => wounds(item) > (best ? wounds(best) : 0) ? item : best, null);
      if (!healed) return withLog(state, t.combat.messages.enemyHealsNothing(enemyName, context.label));
      const part = BODY_PARTS.reduce((best, item) => missing(healed, item) > missing(healed, best) ? item : best);
      const amount = Math.min(effect.amount, missing(healed, part));
      const enemies = state.enemies.map((item) => item.id === healed.id
        ? { ...item, parts: { ...item.parts, [part]: { ...item.parts[part], current: item.parts[part].current + amount } } }
        : item);
      return withLog({ ...state, enemies }, t.combat.messages.enemyHeals(enemyName, context.label, healed.name, amount, t.bodyParts[part]));
    }
    case "enrageAllies": {
      const allies = state.enemies.filter((item) => item.id !== enemyId && !item.defeated && !item.rage && getEnemyDefinition(item.definitionId).rageAction);
      const enemies = state.enemies.map((item) => allies.includes(item) ? enrage(item, state.party) : item);
      return withLog({ ...state, enemies }, t.combat.messages.enemyEnragesAllies(enemyName, context.label, allies.length));
    }
    case "summon": {
      const standing = state.enemies.filter((item) => !item.defeated && !item.hostId && !getEnemyDefinition(item.definitionId).structure).length;
      if (standing >= TUNING.combat.maxStandingEnemies) return applyEnemyEffect(state, context, effect.otherwise);
      const definition = getEnemyDefinition(effect.enemy);
      const summoned = makeEnemy({ id: `${enemyId}-summon-${state.round}`, definitionId: definition.id, name: definition.name, parts: { ...definition.parts } }, state.enemyHealthMultiplier);
      return withLog({ ...state, enemies: [...state.enemies, summoned] }, t.combat.messages.enemySummons(enemyName, context.label, definition.name));
    }
    case "hide": {
      const enemies = state.enemies.map((item) => item.id === enemyId && !hasCondition(item, "hidden") ? { ...item, conditions: [...item.conditions, "hidden" as const] } : item);
      return withLog({ ...state, enemies }, t.combat.messages.enemyHides(enemyName, context.label));
    }
    case "stealCard": {
      const enemy = state.enemies.find((item) => item.id === enemyId)!;
      if (enemy.stealCount >= effect.max) return withLog(state, t.combat.messages.stealLimit(enemyName, context.label));
      const currentVictim = state.party.find((member) => member.id === target!.id)!;
      let victim = { ...currentVictim, drawPile: [...currentVictim.drawPile], discardPile: [...currentVictim.discardPile] };
      let seed = state.seed;
      if (victim.drawPile.length === 0 && victim.discardPile.length > 0) {
        const shuffled = shuffleWithSeed(victim.discardPile, seed);
        seed = shuffled.seed;
        victim = { ...victim, drawPile: shuffled.items, discardPile: [] };
      }
      const stolen = victim.drawPile.pop();
      if (!stolen) {
        const enraged = effect.onEmpty === "rage";
        return withLog({
          ...state,
          seed,
          enemies: enraged ? state.enemies.map((item) => item.id === enemyId ? { ...item, rage: true } : item) : state.enemies,
        }, enraged ? t.combat.messages.stealEmptyRage(enemyName) : t.combat.messages.stealEmpty(enemyName));
      }
      const party = state.party.map((member) => member.id === victim.id
        ? { ...victim, nextHandReduction: Math.min(TUNING.combat.handSize, victim.nextHandReduction + 1) }
        : member);
      const enemies = state.enemies.map((item) => item.id === enemyId
        ? { ...item, stealCount: item.stealCount + 1, stolenCards: [...item.stolenCards, stolen] }
        : item);
      return withLog({ ...state, seed, party, enemies }, t.combat.messages.stealSuccess(enemyName, context.label, getCardDefinition(stolen.definitionId).name, victim.name));
    }
  }
}

function applyEnemyAction(state: CombatState, enemyId: string, intent: EnemyIntent): CombatState {
  let nextState = state;
  const enemy = nextState.enemies.find((item) => item.id === enemyId);
  if (!enemy || enemy.defeated) return nextState;
  const action = ENEMY_ACTIONS[intent.action];
  let target = nextState.party.find((member) => member.id === intent.targetCharacterId && member.alive);
  if (!target) target = nextState.party.find((member) => member.alive);
  if (!target && needsTarget(action.effect)) return finishCombat(nextState, "defeat");

  if (action.endsRage) nextState = { ...nextState, enemies: nextState.enemies.map((item) => item.id === enemyId ? { ...item, rage: false } : item) };
  nextState = applyEnemyEffect(nextState, { enemyId, enemyName: enemy.name, action: intent.action, label: intent.label, target }, action.effect);
  // Atacar delata a un enemigo oculto.
  if (needsTarget(action.effect)) nextState = { ...nextState, enemies: nextState.enemies.map((item) => item.id === enemyId ? { ...item, conditions: item.conditions.filter((id) => id !== "hidden") } : item) };

  // Se suma el turno en curso, que se descuenta al empezar la siguiente fase del jugador.
  const limb = getEnemyDefinition(enemy.definitionId).limb;
  if (limb) nextState = { ...nextState, enemies: nextState.enemies.map((item) => item.id === enemyId ? { ...item, recharge: limb.recharge + 1 } : item) };

  const currentEnemy = nextState.enemies.find((item) => item.id === enemyId);
  if (currentEnemy && !currentEnemy.rage) {
    nextState = { ...nextState, enemies: nextState.enemies.map((item) => item.id === enemyId ? { ...item, intent: null } : item) };
  }
  return finishIfNeeded(nextState);
}

/** `arriving`: el jefe que irrumpe al acabar la ronda. Ocupa el sitio de los enemigos y el grupo actúa antes que él. */
function beginPlayerPhase(state: CombatState, arriving: CombatSetupEnemy | null = null): CombatState {
  let nextState: CombatState = { ...state, phase: "player", round: state.round + 1 };
  const party = nextState.party.map((member) => {
    const tick = tickBleedAndPoison({ ...member, defense: NO_DEFENSE }, true);
    const messages = [
      ...(tick.bleedDamage > 0 ? [t.combat.messages.bleedDamage(member.name, tick.bleedDamage)] : []),
      ...(tick.poisonDamage > 0 ? [t.combat.messages.poisonDamage(member.name, tick.poisonDamage)] : []),
    ];
    nextState = { ...nextState, log: [...nextState.log, ...messages] };
    return tick.character;
  });
  nextState = { ...nextState, party };
  const outcome = finalPhase(party, nextState.enemies);
  if (outcome === "defeat" || outcome === "victory") return finishCombat(nextState, outcome);

  for (const character of [...nextState.party]) {
    if (!character.alive) continue;
    const count = Math.max(0, TUNING.combat.handSize - character.nextHandReduction);
    const readyCharacter = { ...character, nextHandReduction: 0 };
    const drawn = drawCards(readyCharacter, nextState.hand, count, nextState.seed);
    nextState = {
      ...nextState,
      seed: drawn.seed,
      hand: drawn.hand,
      party: nextState.party.map((member) => member.id === character.id ? drawn.character : member),
    };
  }
  nextState = arriving
    ? { ...nextState, enemies: makeEnemies(arriving, state.enemyHealthMultiplier), bossArrived: true, log: [...nextState.log, t.combat.messages.bossArrives] }
    : advanceLimbs(nextState);
  return placeIllusions(prepareEnemyIntents(nextState));
}

/** Las quemaduras causan un daño al azar (content/tuning.ts) a cada integrante afectado al comenzar la fase enemiga. */
function applyBurns(state: CombatState): CombatState {
  let seed = state.seed;
  const log = [...state.log];
  const party = state.party.map((member) => {
    if (!member.alive || !hasCondition(member, "burned")) return member;
    const roll = nextRandom(seed);
    seed = roll.seed;
    const { burnMinDamage, burnMaxDamage } = TUNING.status;
    const damage = burnMinDamage + Math.floor(roll.value * (burnMaxDamage - burnMinDamage + 1));
    log.push(t.combat.messages.burnDamage(member.name, damage));
    return changeResource(member, "health", -damage);
  });
  return finishIfNeeded({ ...state, seed, party, log });
}

/** El sangrado y el veneno dañan el torso de cada enemigo afectado al comenzar la fase enemiga, y pueden derrotarlo. */
function tickEnemyAfflictions(state: CombatState): CombatState {
  const before = state.enemies;
  if (!before.some((enemy) => !enemy.defeated && (enemy.bleed > 0 || hasCondition(enemy, "poisoned")))) return state;
  const log = [...state.log];
  const enemies = before.map((enemy) => {
    const poison = hasCondition(enemy, "poisoned") ? TUNING.status.poisonDamage : 0;
    if (enemy.defeated || enemy.bleed + poison === 0) return enemy;
    if (enemy.bleed > 0) log.push(t.combat.messages.enemyBleedDamage(enemy.name, enemy.bleed));
    if (poison > 0) log.push(t.combat.messages.enemyPoisonDamage(enemy.name, poison));
    const parts = { ...enemy.parts, torso: { ...enemy.parts.torso, current: Math.max(0, enemy.parts.torso.current - enemy.bleed - poison) } };
    return { ...enemy, bleed: Math.max(0, enemy.bleed - 1), parts, defeated: isDefeated(parts) };
  });
  const nextState = dropLoot(reactToEnemyDamage({ ...state, enemies, log }, before), before);
  if (finalPhase(nextState.party, nextState.enemies) !== "victory") return nextState;
  // El botín se reparte en la fase del jugador; al asignarlo todo, el combate termina.
  return nextState.pendingLoot.length > 0 ? { ...nextState, phase: "player" } : finishCombat(nextState, "victory");
}

export interface BossPursuitSetup {
  /** Pasos del contador al empezar el combate. */
  roundsElapsed: number;
  roundLimit: number;
  boss: CombatSetupEnemy;
}

export function resolveEnemyPhase(state: CombatState, pursuit?: BossPursuitSetup): ActionResult {
  if (state.phase !== "enemy") return fail(state, t.combat.messages.enemyPhaseOnly);
  let nextState = applyBurns(state);
  if (nextState.phase === "enemy") nextState = tickEnemyAfflictions(nextState);
  if (nextState.phase !== "enemy") return { state: nextState, message: t.combat.messages.enemyPhaseEnded, succeeded: true };
  for (const enemy of [...nextState.enemies]) {
    const currentEnemy = nextState.enemies.find((item) => item.id === enemy.id);
    if (!currentEnemy || currentEnemy.defeated || !currentEnemy.intent) continue;
    if (hasCondition(currentEnemy, "confused")) {
      nextState = {
        ...nextState,
        enemies: nextState.enemies.map((item) => item.id === currentEnemy.id ? { ...item, conditions: item.conditions.filter((id) => id !== "confused") } : item),
        log: [...nextState.log, t.combat.messages.enemyConfused(currentEnemy.name)],
      };
      continue;
    }
    nextState = applyEnemyAction(nextState, currentEnemy.id, currentEnemy.intent);
    if (nextState.phase === "defeat" || nextState.phase === "victory") break;
  }
  if (nextState.phase === "enemy") {
    const roundsCompleted = nextState.roundsCompleted + 1;
    const arrives = pursuit && !state.bossArrived && pursuit.roundsElapsed + roundsCompleted >= pursuit.roundLimit;
    nextState = beginPlayerPhase({ ...nextState, roundsCompleted }, arrives ? pursuit.boss : null);
  }
  return { state: nextState, message: t.combat.messages.enemyPhaseEnded, succeeded: true };
}

/** Retira de la mano las cartas de los integrantes muertos, que ya no pueden jugarse. */
export function discardDeadHands(state: CombatState): CombatState {
  const dead = new Set(state.party.filter((member) => !member.alive).map((member) => member.id));
  const hand = state.hand.filter((card) => !dead.has(card.ownerId));
  return hand.length === state.hand.length ? state : { ...state, hand };
}

export function endEnemyPhase(state: CombatState): ActionResult {
  return resolveEnemyPhase(state);
}
