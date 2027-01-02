import { getCardDefinition } from "../content/cards";
import { COMPANIONS, hasLivingMember } from "../content/companions";
import { ENEMY_ACTIONS, describeEnemyEffect } from "../content/enemyActions";
import { ENEMY_DEFINITIONS, getEnemyDefinition, getPartName } from "../content/enemies";
import { EQUIPMENT_COPY_LIMITS, getFoundCopies, isEquipment, MAX_DECK_SIZE, MAX_PARTY_SIZE } from "../content/items";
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
  CompanionId,
  CombatState,
  DefenseEffect,
  EnemyActionEffect,
  EnemyActionId,
  EnemyIntent,
  EnemyState,
  PartAfflictionId,
  PartAfflictions,
  ResourceKind,
  WholeEnemyAfflictionId,
} from "../model/types";
import { getAccessoryTotal, getBonusDamage, getBossCards, getDeckCards, hasAccessoryEffect, isIgnoredBy, preventsEffect, reduceDamage } from "./accessories";
import { getWeaponConflict } from "./deck";
import { nextRandom, pickWeighted, rollD20, shuffleWithSeed } from "./random";
import { applyCondition, CARD_LOCK_CONDITIONS, COMBAT_ONLY_CONDITIONS, cureEffect, getGangreneLoss, hasCondition, hasCurableEffect, isOutOfSanity, ROUND_CONDITIONS, tickStatusEffects } from "./statusEffects";

export const UNASSIGNED_LOOT_OWNER_ID = "unassigned-loot";
export const NO_DEFENSE: ActiveDefense = { armor: 0, charges: 0, percentage: 0 };
/** Defensas con las que empieza cada ronda: ninguna, salvo lo que den los accesorios. */
function getRoundDefense(member: Pick<CharacterState, "accessories">): ActiveDefense {
  const mindArmor = getAccessoryTotal(member, "mindArmor");
  return mindArmor > 0 ? { ...NO_DEFENSE, mindArmor } : NO_DEFENSE;
}
const BODY_PARTS = ["head", "torso", "legs"] as const;
const NO_AFFLICTIONS: PartAfflictions = { bleed: 0, conditions: [], gangreneLoss: 0 };
const makeAfflictions = (): EnemyState["afflictions"] => ({ head: NO_AFFLICTIONS, torso: NO_AFFLICTIONS, legs: NO_AFFLICTIONS });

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
    afflictions: makeAfflictions(),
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
  const max = limb.parts.torso.max + limb.afflictions.torso.gangreneLoss;
  return {
    ...limb,
    parts: { ...limb.parts, torso: { current: 0, max } },
    afflictions: makeAfflictions(),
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
    ...(setup.inactive ? { inactive: [...setup.inactive] } : {}),
    ...(setup.accessories ? { accessories: [...setup.accessories] } : {}),
    defense: getRoundDefense(setup),
    bleed: setup.bleed ?? 0,
    conditions: [...(setup.conditions ?? [])],
    gangreneLoss: setup.gangreneLoss ?? 0,
    nextHandReduction: 0,
    sanityZeroRooms: setup.sanityZeroRooms ?? 0,
    ...(setup.companion ? { companion: setup.companion } : {}),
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

/** Si usar esa carta la gasta para siempre: las consumibles y las de un solo uso de los compañeros. */
export function isSpentOnUse(card: CardInstance): boolean {
  return card.singleUse === true || getCardDefinition(card.definitionId).consumable;
}

/** Si usar esa carta la aparta hasta el final del combate, vuelva o no después. */
export function leavesCombatOnUse(card: CardInstance): boolean {
  const definition = getCardDefinition(card.definitionId);
  return isSpentOnUse(card) || (definition.kind === "skill" && definition.oncePerCombat === true);
}

/** Pone encima del mazo de robo las cartas que siempre salen en la primera mano. */
function placeInnateCards(drawPile: CardInstance[]): CardInstance[] {
  const isInnate = (card: CardInstance) => {
    const definition = getCardDefinition(card.definitionId);
    return definition.kind === "skill" && definition.innate === true;
  };
  return [...drawPile.filter((card) => !isInnate(card)), ...drawPile.filter(isInnate)];
}

/** El jefe o una de sus extremidades. */
function isBoss(enemy: { definitionId: string }): boolean {
  return getEnemyDefinition(enemy.definitionId).category === "pursuer";
}

/** Al aparecer el jefe, la Muñeca extraña se convierte en sus cartas y se mezcla en el mazo de robo de su dueño. */
function awakenKeepsakes(state: CombatState): CombatState {
  return state.party.reduce<CombatState>((current, member) => {
    const keepsakes = member.alive ? (member.accessories ?? []).filter((card) => getBossCards(card)) : [];
    if (keepsakes.length === 0) return current;
    const cards = keepsakes.flatMap((keepsake) => {
      const { definitionId, copies } = getBossCards(keepsake)!;
      return Array.from({ length: copies }, (_, copy): CardInstance => ({ instanceId: `${keepsake.instanceId}-${definitionId}-${copy}`, definitionId, ownerId: member.id }));
    });
    const shuffled = shuffleWithSeed([...member.drawPile, ...cards], current.seed);
    const changed = { ...member, accessories: member.accessories!.filter((card) => !keepsakes.includes(card)), deck: [...member.deck, ...cards], drawPile: shuffled.items };
    return {
      ...current,
      seed: shuffled.seed,
      party: current.party.map((item) => item.id === member.id ? changed : item),
      log: [...current.log, ...keepsakes.map((card) => t.combat.messages.keepsakeAwakens(getCardDefinition(card.definitionId).name, member.name))],
    };
  }, state);
}

/** Cada compañero vivo (o solo el indicado) da sus cartas de un solo uso. */
function dealCompanionCards(state: CombatState, onlyId?: string): CombatState {
  const cards = state.party.filter((member) => member.alive && (onlyId === undefined || member.id === onlyId)).flatMap((member) => {
    if (!member.companion) return [];
    const { card, cardsPerTurn } = COMPANIONS[member.companion];
    return Array.from({ length: cardsPerTurn }, (_, index): CardInstance => ({
      instanceId: `${member.id}-${card}-${state.round}-${index}`,
      definitionId: card,
      ownerId: member.id,
      singleUse: true,
      ...(member.hunger.max === 0 ? { free: true as const } : {}),
    }));
  });
  return cards.length > 0 ? { ...state, hand: [...state.hand, ...cards] } : state;
}

/** Une un compañero al grupo con la vida entera y sus primeras cartas. */
function addCompanion(state: CombatState, companion: CompanionId, name: string, summonerHealth: number, cardId: string): CombatState {
  const definition = COMPANIONS[companion];
  const health = definition.health ?? summonerHealth;
  const id = `${companion}-${cardId}-${state.round}-${state.seed}`;
  const member = makeCharacter({ id, name, health, hunger: definition.hunger, sanity: 0, deck: [], companion });
  return dealCompanionCards({ ...state, party: [...state.party, member] }, id);
}

/** Si ese hechizo puede convertir a ese enemigo. */
export function canRaiseEnemy(definition: Extract<CardDefinition, { kind: "raise" }>, enemy: EnemyState): boolean {
  return !enemy.defeated && getEnemyDefinition(enemy.definitionId).category === definition.category;
}

/** Si lleva un botín que aún no le han quitado. */
export function canStealFrom(enemy: EnemyState): boolean {
  return !enemy.defeated && !enemy.robbed && getLootPool(enemy).length > 0;
}

function hasPartySpace(state: CombatState): boolean {
  return state.party.filter((member) => member.alive).length < MAX_PARTY_SIZE;
}

function finalPhase(party: CharacterState[], enemies: EnemyState[]): CombatState["phase"] {
  if (!hasLivingMember(party)) return "defeat";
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

/** Estados del enemigo entero. Sin acciones, como el cuerpo del Coloso, no hay nada que puedan impedir. */
const isWholeAffliction = (id: string): id is WholeEnemyAfflictionId => id === "confused" || id === "blind";

function afflictWholeEnemy(enemy: EnemyState, id: WholeEnemyAfflictionId): EnemyState {
  if (hasCondition(enemy, id) || getEnemyDefinition(enemy.definitionId).actions.length === 0) return enemy;
  return { ...enemy, conditions: [...enemy.conditions, id] };
}

/** Aplica el sangrado y los estados de un ataque a las partes golpeadas que siguen en pie (docs/diseno/efectos-de-estado.md#en-los-enemigos). */
function afflictParts(enemy: EnemyState, parts: readonly BodyPartName[], bleed: number, conditions: readonly PartAfflictionId[]): EnemyState {
  const afflictions = { ...enemy.afflictions };
  for (const part of parts) {
    const current = afflictions[part];
    afflictions[part] = {
      ...current,
      bleed: current.bleed + bleed,
      conditions: [...new Set([...current.conditions, ...conditions])],
    };
  }
  return { ...enemy, afflictions };
}

/** Pone al enemigo en Ira y cambia ya su intención a la acción de Ira, para que el jugador lo vea venir. */
function enrage(enemy: EnemyState, party: CharacterState[]): EnemyState {
  const rageAction = getEnemyDefinition(enemy.definitionId).rageAction;
  const target = party.find((member) => member.id === enemy.intent?.targetCharacterId && member.alive)
    ?? party.find((member) => member.alive && !isIgnoredBy(member, enemy.definitionId)) ?? party.find((member) => member.alive);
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

function getLootPool(enemy: EnemyState) {
  return ENEMY_DEFINITIONS[enemy.definitionId]?.lootPool?.filter((entry) => entry.weight > 0) ?? [];
}

/** El botín de un enemigo, con todas sus copias si es equipo y sin dueño todavía. */
function rollLoot(enemy: EnemyState, round: number, seed: number): { cards: CardInstance[]; definitionId: string; seed: number } {
  const roll = nextRandom(seed);
  const { definitionId } = pickWeighted(getLootPool(enemy), roll.value);
  const cards = Array.from({ length: getFoundCopies(definitionId) }, (_, copy) => ({ instanceId: `loot-${enemy.id}-${round}-${roll.seed}-${copy}`, definitionId, ownerId: UNASSIGNED_LOOT_OWNER_ID }));
  return { cards, definitionId, seed: roll.seed };
}

/** Si esa copia entra desactivada porque el mazo ya está lleno; solo puede pasar con el equipo. */
function arrivesInactive(member: CharacterState, definitionId: string): boolean {
  return isEquipment(definitionId) && member.deck.length >= MAX_DECK_SIZE;
}

/**
 * Da a un integrante el botín de un enemigo: una copia a su mano y las demás a su descarte, todas en su mazo. Las que
 * pasen del tamaño del mazo llegan desactivadas, y las que superen el límite de copias quedan como botín por repartir.
 */
function stealLoot(state: CombatState, thiefId: string, enemy: EnemyState): { state: CombatState; definitionId: string } {
  const { cards, definitionId, seed } = rollLoot(enemy, state.round, state.seed);
  const robbed: CombatState = { ...state, seed, enemies: state.enemies.map((item) => item.id === enemy.id ? { ...item, robbed: true } : item) };
  const nextState = cards.reduce<CombatState>((current, loot, index) => {
    if (getLootRecipientError(current, thiefId, definitionId)) {
      return { ...current, hand: [...current.hand, loot], pendingLoot: [...current.pendingLoot, { cardInstanceId: loot.instanceId, enemyId: enemy.id, enemyName: enemy.name }] };
    }
    const card = { ...loot, ownerId: thiefId };
    if (arrivesInactive(current.party.find((member) => member.id === thiefId)!, definitionId)) {
      return { ...current, party: current.party.map((member) => member.id === thiefId ? { ...member, inactive: [...(member.inactive ?? []), card] } : member) };
    }
    return {
      ...current,
      hand: index === 0 ? [...current.hand, card] : current.hand,
      party: current.party.map((member) => member.id === thiefId
        ? { ...member, deck: [...member.deck, card], discardPile: index === 0 ? member.discardPile : [...member.discardPile, card] }
        : member),
    };
  }, robbed);
  return { state: nextState, definitionId };
}

/** Los enemigos recién derrotados sueltan su botín en la mano común: el equipo, con todas sus copias. */
function dropLoot(state: CombatState, before: EnemyState[]): CombatState {
  let seed = state.seed;
  const hand = [...state.hand];
  const pendingLoot = [...state.pendingLoot];
  const log = [...state.log];
  for (const enemy of state.enemies.filter((item) => item.defeated && !before.find((previous) => previous.id === item.id)?.defeated)) {
    if (enemy.robbed || getLootPool(enemy).length === 0) continue;
    const loot = rollLoot(enemy, state.round, seed);
    seed = loot.seed;
    hand.push(...loot.cards);
    pendingLoot.push(...loot.cards.map((card) => ({ cardInstanceId: card.instanceId, enemyId: enemy.id, enemyName: enemy.name })));
    log.push(t.combat.messages.lootAppears(getCardDefinition(loot.definitionId).name));
  }
  return { ...state, seed, hand, pendingLoot, log };
}

function finishCombat(state: CombatState, phase: "victory" | "defeat"): CombatState {
  const party = state.party.map((character) => ({
    ...character,
    drawPile: [...character.deck],
    discardPile: [],
    firstHitHealed: undefined,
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
    const candidates = livingParty.filter((member) => !isIgnoredBy(member, enemy.definitionId));
    // Si no ataca a nadie de los que quedan, pierde la acción que necesitaba objetivo.
    if (candidates.length === 0 && canTarget(ENEMY_ACTIONS[action].effect)) action = "hesitate";
    const targets = candidates.length > 0 ? candidates : livingParty;
    const target = targets[Math.floor(targetRoll.value * targets.length)];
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

  if (state.enemies.some(isBoss)) state = awakenKeepsakes(state);
  for (const character of state.party) {
    const shuffled = shuffleWithSeed(character.drawPile, state.seed);
    state.seed = shuffled.seed;
    const drawn = drawCards({ ...character, drawPile: placeInnateCards(shuffled.items) }, state.hand, TUNING.combat.handSize, state.seed);
    state.seed = drawn.seed;
    state.hand = drawn.hand;
    state.party = state.party.map((member) => member.id === character.id ? drawn.character : member);
  }

  return placeIllusions(prepareEnemyIntents(dealCompanionCards(state)));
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
  const affected = state.party.some((member) => member.alive && isOutOfSanity(member));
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
  if (!member?.alive || !isOutOfSanity(member) || state.illusions.length === 0) return null;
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

function moveCardToDiscard(state: CombatState, card: CardInstance): CombatState {
  const consumable = isSpentOnUse(card);
  const setAside = leavesCombatOnUse(card);
  const hand = state.hand.filter((item) => item.instanceId !== card.instanceId);
  const party = state.party.map((character) => {
    if (character.id !== card.ownerId) return character;
    const deck = consumable ? character.deck.filter((item) => item.instanceId !== card.instanceId) : character.deck;
    const discardPile = setAside ? character.discardPile : [...character.discardPile, card];
    return { ...character, deck, discardPile };
  });
  const consumedCards = setAside ? [...state.consumedCards, card] : state.consumedCards;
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

/**
 * Descarta la mano común, salvo la carta usada, el botín sin repartir y las de un solo uso de los compañeros, que se
 * perderían. Cada integrante roba tantas como haya descartado. Devuelve el mismo estado si no hay nada que cambiar.
 */
function redrawHand(state: CombatState, played: CardInstance): CombatState {
  const redrawable = (card: CardInstance) => card.instanceId !== played.instanceId && !card.singleUse && state.party.some((member) => member.alive && member.id === card.ownerId);
  const discarded = state.hand.filter(redrawable);
  if (discarded.length === 0) return state;
  return state.party.reduce<CombatState>((current, member) => {
    const own = discarded.filter((card) => card.ownerId === member.id);
    if (own.length === 0) return current;
    const drawn = drawCards({ ...member, discardPile: [...member.discardPile, ...own] }, current.hand, own.length, current.seed);
    return { ...current, seed: drawn.seed, hand: drawn.hand, party: current.party.map((item) => item.id === member.id ? drawn.character : item) };
  }, { ...state, hand: state.hand.filter((card) => !redrawable(card)) });
}

/** Por qué esa habilidad no tendría efecto sobre ese integrante, o null si se puede usar. */
export function getSkillError(definition: Extract<CardDefinition, { kind: "skill" }>, character: CharacterState, ownerId: string | undefined): string | null {
  const { effect } = definition;
  switch (effect.kind) {
    case "doubleDefense":
      if (hasCondition(character, "stance")) return t.combat.messages.alreadyAffected(character.name, t.statusEffects.stance.name);
      return character.defense.armor > 0 || character.defense.charges > 0 ? null : t.combat.messages.noDefense(character.name);
    case "draw":
      if (character.id !== ownerId) return t.combat.messages.chooseCardOwner;
      return character.drawPile.length + character.discardPile.length > 0 ? null : t.combat.messages.nothingToDraw(character.name);
    case "redraw":
    case "stallBoss":
    case "dodge": return character.id === ownerId ? null : t.combat.messages.chooseCardOwner;
    case "condition":
      if (effect.selfOnly && character.id !== ownerId) return t.combat.messages.chooseCardOwner;
      return hasCondition(character, effect.condition) ? t.combat.messages.alreadyAffected(character.name, t.statusEffects[effect.condition].name) : null;
  }
}

function hurtCharacter(state: CombatState, characterId: string, rawDamage: number): { state: CombatState; damage: number } {
  const target = state.party.find((member) => member.id === characterId && member.alive);
  if (!target) return { state, damage: 0 };
  const { armor, charges, percentage } = target.defense;
  let damage = reduceDamage(target, Math.max(0, rawDamage));
  if (charges > 0) damage = Math.floor(damage * (1 - percentage));
  const absorbed = Math.min(armor, damage);
  damage -= absorbed;
  const defense = { ...target.defense, armor: armor - absorbed, charges: Math.max(0, charges - 1), percentage: charges > 1 ? percentage : 0 };
  const updatedTarget = changeResource(target, "health", -damage);
  const party = state.party.map((member) => member.id === target.id ? { ...updatedTarget, defense } : member);
  return { state: { ...state, party }, damage };
}

/** Quita cordura por la acción de un enemigo: la armadura mental absorbe lo que pueda y se gasta. */
function hurtMind(member: CharacterState, amount: number): CharacterState {
  const mindArmor = member.defense.mindArmor ?? 0;
  const absorbed = Math.min(mindArmor, amount);
  const hit = changeResource(member, "sanity", absorbed - amount);
  return absorbed > 0 ? { ...hit, defense: { ...hit.defense, mindArmor: mindArmor - absorbed } } : hit;
}

/** Por qué un integrante no puede usar esa carta ahora (Confuso, Paralizado o un hechizo que no puede pagar), o null si puede. */
export function getCardLockMessage(character: CharacterState, definition: CardDefinition): string | null {
  const lock = CARD_LOCK_CONDITIONS.find((id) => hasCondition(character, id));
  if (lock) return t.combat.messages.cardsLocked(character.name, t.statusEffects[lock].name);
  if ("sanityCost" in definition && definition.sanityCost && character.sanity.current === 0) return t.combat.messages.noSanityForSpell(character.name);
  if (definition.kind === "summon" && character.health.current <= definition.healthCost) return t.combat.messages.noHealthForSpell(character.name);
  return null;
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
  const definition = getCardDefinition(card.definitionId);
  const lockMessage = getCardLockMessage(actor, definition);
  if (lockMessage) return fail(state, lockMessage);

  if (definition.kind === "accessory") return fail(state, t.combat.messages.accessoryNotPlayable(definition.name));

  if (definition.kind === "summon") {
    if (targetId !== actor.id) return fail(state, t.combat.messages.chooseSummoner);
    if (!hasPartySpace(state)) return fail(state, t.combat.messages.noCompanionSpace);
    const party = state.party.map((member) => member.id === actor.id ? changeResource(member, "health", -definition.healthCost) : member);
    const { name } = COMPANIONS[definition.companion];
    const nextState = addCompanion(moveCardToDiscard({ ...state, party }, card), definition.companion, name, actor.health.max, card.instanceId);
    const message = t.combat.messages.companionSummoned(actor.name, name);
    return { state: { ...nextState, log: [...nextState.log, message] }, message, succeeded: true };
  }

  if (definition.kind === "raise") {
    const enemy = state.enemies.find((item) => item.id === targetId && !item.defeated);
    if (!enemy) return fail(state, t.combat.messages.enemyUnavailable);
    if (!canRaiseEnemy(definition, enemy)) return fail(state, t.combat.messages.cannotRaise(t.enemies.categories[definition.category]));
    if (!hasPartySpace(state)) return fail(state, t.combat.messages.noCompanionSpace);
    const roll = nextRandom(state.seed);
    const raised = roll.value < definition.chance;
    const rolls = withCoin(state, actor.id, definition.chance, "hit", raised);
    const party = state.party.map((member) => member.id === actor.id ? changeResource(member, "sanity", -definition.sanityCost) : member);
    let nextState = moveCardToDiscard({ ...state, seed: roll.seed, rolls, party }, card);
    if (raised) {
      // Deja de ser un enemigo: no suelta botín.
      const { head, torso, legs } = enemy.parts;
      const parts = { head: { ...head, current: 0 }, torso: { ...torso, current: 0 }, legs: { ...legs, current: 0 } };
      const enemies = nextState.enemies.map((item) => item.id === enemy.id ? { ...item, parts, defeated: true, intent: null } : item);
      nextState = addCompanion({ ...nextState, enemies }, definition.companion, enemy.name, actor.health.max, card.instanceId);
    }
    const message = raised ? t.combat.messages.enemyRaised(actor.name, enemy.name) : t.combat.messages.raiseFailed(enemy.name);
    return { state: finishIfNeeded({ ...nextState, log: [...nextState.log, message] }), message, succeeded: true };
  }

  if (definition.kind === "steal") {
    // Robar a una ilusión la desvanece y gasta la carta, como atacarla.
    if (targetId.startsWith(ILLUSION_PREFIX) && getIllusionLayout(state, actor.id)?.includes(targetId)) {
      const copied = state.enemies.find((item) => item.id === targetId.slice(ILLUSION_PREFIX.length))!;
      const message = t.combat.messages.playerAttackIllusion(actor.name, copied.name);
      const nextState = moveCardToDiscard({ ...state, illusions: state.illusions.filter((id) => id !== targetId) }, card);
      return { state: { ...nextState, log: [...nextState.log, message] }, message, succeeded: true };
    }
    const enemy = state.enemies.find((item) => item.id === targetId);
    if (!enemy || !canStealFrom(enemy)) return fail(state, t.combat.messages.nothingToSteal);
    const stolen = stealLoot(moveCardToDiscard(state, card), actor.id, enemy);
    const message = t.combat.messages.playerSteals(actor.name, getCardDefinition(stolen.definitionId).name, enemy.name);
    return { state: { ...stolen.state, log: [...stolen.state.log, message] }, message, succeeded: true };
  }

  if (definition.kind === "attack") {
    if (!targetPart) return fail(state, t.combat.messages.chooseEnemyPart);
    // Una ilusión copia al enemigo real: se apunta a sus partes, pero el ataque siempre falla y la ilusión desaparece.
    const illusion = targetId.startsWith(ILLUSION_PREFIX);
    const layout = getIllusionLayout(state, actor.id);
    if (illusion && !layout?.includes(targetId)) return fail(state, t.combat.messages.enemyUnavailable);
    const enemyId = illusion ? targetId.slice(ILLUSION_PREFIX.length) : targetId;
    const enemy = state.enemies.find((item) => item.id === enemyId && !item.defeated);
    if (!enemy) return fail(state, t.combat.messages.enemyUnavailable);
    if (definition.destroys && targetPart !== definition.destroys) return fail(state, t.combat.messages.onlyPart(t.bodyParts[definition.destroys]));
    if (enemy.parts[targetPart].current <= 0) return fail(state, t.combat.messages.partDestroyed);

    let nextState = state;
    let nextActor = actor;
    const hungerCost = card.free ? 0 : definition.hungerCost;
    const starving = hungerCost > 0 && actor.hunger.current === 0;
    if (definition.sanityCost) {
      nextActor = changeResource(nextActor, "sanity", -definition.sanityCost);
      nextState = { ...nextState, party: nextState.party.map((member) => member.id === actor.id ? nextActor : member) };
    }
    if (hungerCost > 0) {
      if (nextActor.hunger.current > 0) {
        nextActor = changeResource(nextActor, "hunger", -hungerCost);
      } else {
        const maxHealth = Math.max(0, nextActor.health.max - 1);
        const currentHealth = Math.min(maxHealth, nextActor.health.current);
        nextActor = { ...nextActor, health: { current: currentHealth, max: maxHealth }, alive: currentHealth > 0, deathCause: currentHealth === 0 ? "starvation" : nextActor.deathCause };
      }
      nextState = { ...nextState, party: nextState.party.map((member) => member.id === actor.id ? nextActor : member) };
      if (!nextActor.alive && nextActor.deathCause === "starvation") {
        const survivor = nextState.party.find((member) => member.id !== actor.id && member.alive && !member.companion);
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
    /** Con las Gafas, una tirada fallida se repite una vez. */
    const tryToHit = (attempt: () => boolean) => attempt() || (hasAccessoryEffect(actor, "rerollsHits") && attempt());
    /** Una probabilidad de fallar; las del 50% se ven como una moneda. */
    const flipToHit = (missChance: number) => tryToHit(() => {
      const heads = draw() >= missChance;
      if (missChance === 0.5) rolls.push({ kind: "coin", ownerId: actor.id, meaning: "hit", heads });
      return heads;
    });
    /** Si el golpe acierta en esa parte: la moneda de un enemigo oculto y el d20 de la cabeza. */
    const strikes = (target: EnemyState, part: BodyPartName) => {
      if (!definition.unerring && hasCondition(target, "hidden") && !flipToHit(0.5)) return false;
      if (part !== "head" || target.parts.legs.current <= 0) return true;
      const bonus = definition.headBonus + (definition.family !== "spell" && definition.family !== "skill" && hasCondition(actor, "aim") ? TUNING.combat.aimBonus : 0);
      return tryToHit(() => {
        const result = rollD20(seed);
        seed = result.seed;
        const success = result.roll + bonus >= 20;
        rolls.push({ kind: "d20", ownerId: actor.id, value: result.roll, bonus, success });
        return success;
      });
    };
    // La Ceguera y el fallo propio del arma deciden el ataque entero; lo demás, cada parte golpeada.
    const swings = !illusion && (definition.unerring || !hasCondition(actor, "blind") || flipToHit(0.5)) && (!definition.missChance || flipToHit(definition.missChance));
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
    if (swings && definition.allEnemies) {
      const others = nextState.enemies.filter((item) => item.id !== enemy.id && !item.defeated && !getEnemyDefinition(item.definitionId).structure);
      hits.push(...others.map((item) => ({ enemy: item, part: "torso" as const })).filter((other) => strikes(other.enemy, other.part)));
    }

    let damage = definition.destroys ? enemy.parts[targetPart].current : definition.damage;
    if (definition.maxDamage !== undefined && hits.length > 0) {
      const heads = draw() >= 0.5;
      rolls.push({ kind: "coin", ownerId: actor.id, meaning: "chance", heads });
      if (heads) damage = definition.maxDamage;
    }
    let primaryDamage = damage;
    if (primaryHit && !definition.destroys) {
      for (const { min, max } of getBonusDamage(actor)) primaryDamage += min + Math.floor(draw() * (max - min + 1));
    }
    if (starving) {
      damage = Math.floor(damage / 2);
      primaryDamage = Math.floor(primaryDamage / 2);
    }
    const getHitDamage = (hit: { enemy: EnemyState; part: BodyPartName }) => hit.enemy.id === enemy.id && hit.part === targetPart ? primaryDamage : damage;

    let enemies = nextState.enemies;
    let reactionLog: string[] = [];
    if (hits.length > 0) {
      enemies = enemies.map((item) => {
        const struck = hits.filter((other) => other.enemy.id === item.id);
        if (struck.length === 0) return item;
        const parts = struck.reduce<EnemyState["parts"]>((current, hit) => ({ ...current, [hit.part]: { ...current[hit.part], current: Math.max(0, current[hit.part].current - getHitDamage(hit)) } }), item.parts);
        return { ...item, parts, defeated: isDefeated(parts) };
      });
      const { condition, bleed = 0 } = definition;
      const poisons = definition.family !== "spell" && definition.family !== "skill" && hasAccessoryEffect(actor, "poisonsWithWeapons");
      // Una parte destruida por el golpe no sufre estados; los del enemigo entero solo necesitan que siga en pie.
      const exposed = hits.flatMap((other) => enemies.filter((item) => item.id === other.enemy.id && canBeAfflicted(item)).map((item) => ({ enemyId: item.id, part: other.part, standing: item.parts[other.part].current > 0 })));
      let afflicts = exposed.some(({ standing }) => standing || (condition && isWholeAffliction(condition.id))) && condition !== undefined;
      if (afflicts && condition?.chance !== undefined) {
        afflicts = draw() < condition.chance;
        if (condition.chance === 0.5) rolls.push({ kind: "coin", ownerId: actor.id, meaning: "chance", heads: afflicts });
      }
      const afflictionLog: string[] = [];
      enemies = enemies.map((item) => {
        const struck = exposed.filter(({ enemyId }) => enemyId === item.id);
        if (struck.length === 0) return item;
        const caused = afflicts && condition ? condition.id : null;
        const whole = caused && isWholeAffliction(caused) ? caused : null;
        const afflicted = whole ? afflictWholeEnemy(item, whole) : item;
        if (whole && afflicted !== item) afflictionLog.push(t.combat.messages.enemyAfflicted(item.name, t.statusEffects[whole].name));
        const parts = struck.filter(({ standing }) => standing).map(({ part }) => part);
        const partConditions = [...new Set<PartAfflictionId>([...(caused && !isWholeAffliction(caused) ? [caused] : []), ...(poisons ? ["poisoned" as const] : [])])];
        for (const part of parts) {
          const label = `${item.name} (${getPartName(getEnemyDefinition(item.definitionId), part)})`;
          if (bleed > 0) afflictionLog.push(t.combat.messages.enemyAfflicted(label, t.statusEffects.bleed.name));
          for (const id of partConditions.filter((id) => !item.afflictions[part].conditions.includes(id))) afflictionLog.push(t.combat.messages.enemyAfflicted(label, t.statusEffects[id].name));
        }
        return afflictParts(afflicted, parts, bleed, partConditions);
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
      const firstHitHeal = getAccessoryTotal(actor, "firstHitHeal");
      if (firstHitHeal > 0 && nextActor.alive && !actor.firstHitHealed) {
        nextState = { ...nextState, party: nextState.party.map((member) => member.id === actor.id ? { ...changeResource(member, "health", firstHitHeal), firstHitHealed: true } : member) };
      }
      if (definition.feeds && nextActor.alive) {
        const { feeds } = definition;
        nextState = { ...nextState, party: nextState.party.map((member) => member.id === actor.id ? changeResource(member, "hunger", feeds) : member) };
      }
    }

    nextState = moveCardToDiscard(dropLoot({
      ...nextState,
      seed,
      enemies,
      rolls: [...nextState.rolls, ...rolls],
      illusions: illusion ? nextState.illusions.filter((id) => id !== targetId) : nextState.illusions,
    }, state.enemies), card);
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
        ...hits.map((other) => t.combat.messages.playerAttackHit(actor.name, definition.name, getHitDamage(other), other.enemy.name, getPartName(getEnemyDefinition(other.enemy.definitionId), other.part))),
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
      ...current,
      armor: current.armor + (added.armor ?? 0),
      charges: current.charges + (added.charges ?? 0),
      percentage: Math.max(current.percentage, added.charges ? added.percentage ?? 0 : 0),
      ...(added.mindArmor ? { mindArmor: (current.mindArmor ?? 0) + added.mindArmor } : {}),
      ...(added.prevents ? { prevents: [...new Set([...(current.prevents ?? []), ...added.prevents])] } : {}),
    };
    const party = state.party.map((member) => member.id === target.id ? { ...member, defense } : member);
    const nextState = moveCardToDiscard({ ...state, party }, card);
    const message = t.combat.messages.playerBlocks(actor.name, definition.name, target.name);
    return { state: { ...nextState, log: [...nextState.log, message] }, message, succeeded: true };
  }

  const target = state.party.find((member) => member.id === targetId && member.alive);
  if (!target) return fail(state, t.combat.messages.chooseLivingRestoreTarget);

  if (definition.kind === "skill") {
    const error = getSkillError(definition, target, actor.id);
    if (error) return fail(state, error);
    const { effect } = definition;
    let nextState = state;
    if (effect.kind === "draw") {
      // Se roba antes de descartar la carta, para que no pueda robarse a sí misma.
      const drawn = drawCards(actor, state.hand, effect.cards, state.seed);
      nextState = { ...state, seed: drawn.seed, hand: drawn.hand, party: state.party.map((member) => member.id === actor.id ? drawn.character : member) };
    } else if (effect.kind === "redraw") {
      nextState = redrawHand(state, card);
      if (nextState === state) return fail(state, t.combat.messages.nothingToRedraw);
    } else if (effect.kind === "stallBoss") {
      const doubting = state.enemies.filter((enemy) => isBoss(enemy) && !enemy.defeated && enemy.intent && !hasCondition(enemy, "confused"));
      if (doubting.length === 0) return fail(state, t.combat.messages.nothingToStall);
      nextState = { ...state, enemies: state.enemies.map((enemy) => doubting.includes(enemy) ? { ...enemy, conditions: [...enemy.conditions, "confused" as const] } : enemy) };
    } else if (effect.kind === "dodge") {
      nextState = { ...state, party: state.party.map((member) => member.id === actor.id ? { ...member, defense: { ...member.defense, dodges: (member.defense.dodges ?? 0) + 1 } } : member) };
    } else {
      const { armor, percentage } = target.defense;
      const changed = effect.kind === "doubleDefense" ? { ...applyCondition(target, "stance"), defense: { ...target.defense, armor: armor * 2, percentage: Math.min(1, percentage * 2) } } : applyCondition(target, effect.condition);
      nextState = { ...state, party: state.party.map((member) => member.id === target.id ? changed : member) };
    }
    const message = effect.kind === "draw"
      ? t.combat.messages.playerDraws(actor.name, nextState.hand.length - state.hand.length)
      : effect.kind === "redraw" ? t.combat.messages.playerRedraws(actor.name)
      : effect.kind === "stallBoss" ? t.combat.messages.bossDoubts
      : t.combat.messages.playerRestores(actor.name, definition.name, target.name);
    nextState = moveCardToDiscard(nextState, card);
    return { state: { ...nextState, log: [...nextState.log, message] }, message, succeeded: true };
  }

  if (definition.kind === "lure") {
    if (definition.selfOnly && target.id !== actor.id) return fail(state, t.combat.messages.chooseCardOwner);
    if (hasCondition(target, "lure")) return fail(state, t.combat.messages.alreadyAffected(target.name, t.statusEffects.lure.name));
    // Solo atrae uno a la vez: el último sustituye al anterior.
    const party = state.party.map((member) => {
      const paid = member.id === actor.id ? changeResource(member, "sanity", -(definition.sanityCost ?? 0)) : member;
      const conditions = paid.conditions.filter((id) => id !== "lure");
      return { ...paid, conditions: member.id === target.id ? [...conditions, "lure" as const] : conditions };
    });
    const enemies = state.enemies.map((enemy) => enemy.intent ? { ...enemy, intent: { ...enemy.intent, targetCharacterId: target.id } } : enemy);
    const nextState = moveCardToDiscard({ ...state, party, enemies }, card);
    const message = t.combat.messages.playerLures(actor.name, definition.name, target.name);
    return { state: { ...nextState, log: [...nextState.log, message] }, message, succeeded: true };
  }

  if (!canRestoreCharacter(target, definition)) return fail(state, getUselessRestoreMessage(target, definition));
  const party = state.party.map((member) => {
    const paid = member.id === actor.id && definition.sanityCost ? changeResource(member, "sanity", -definition.sanityCost) : member;
    return paid.alive && (definition.wholeParty || paid.id === target.id) ? applyRestoreCard(paid, definition) : paid;
  });
  const nextState = moveCardToDiscard({ ...state, party }, card);
  const message = definition.wholeParty
    ? t.combat.messages.playerRestoresParty(actor.name, definition.name)
    : t.combat.messages.playerRestores(actor.name, definition.name, target.name);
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
  const inactive = arrivesInactive(character, card.definitionId);
  const nextState = finishIfNeeded({
    ...state,
    hand: inactive ? state.hand.filter((item) => item.instanceId !== card.instanceId) : state.hand.map((item) => item.instanceId === card.instanceId ? ownedCard : item),
    party: state.party.map((member) => member.id !== character.id ? member
      : inactive ? { ...member, inactive: [...(member.inactive ?? []), ownedCard] } : { ...member, deck: [...member.deck, ownedCard] }),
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
  if (character.companion) return t.runMessages.companionNoDeck(character.name);
  if (definitionId && getCardDefinition(definitionId).kind === "accessory") return t.runMessages.outsideCombatOnly;
  if (character.deck.length >= MAX_DECK_SIZE && !(definitionId && isEquipment(definitionId))) return t.combat.messages.deckFull(character.name);
  const copyLimit = definitionId ? EQUIPMENT_COPY_LIMITS[definitionId] : undefined;
  if (copyLimit !== undefined && getDeckCards(character).filter((card) => card.definitionId === definitionId).length >= copyLimit) {
    return t.runMessages.equipmentCopyLimit(getCardDefinition(definitionId!).name, copyLimit);
  }
  const exclusive = definitionId ? getWeaponConflict(getDeckCards(character), [definitionId]) : null;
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

/** Como `needsTarget`, pero también si solo apunta a un integrante según cómo salga una tirada. */
function canTarget(effect: EnemyActionEffect): boolean {
  return needsTarget(effect) || (effect.kind === "chance" && (canTarget(effect.then) || canTarget(effect.else)));
}

/** Solo las probabilidades del 50% se muestran con una moneda; las demás aún no tienen tirada visible. */
function withCoin(state: CombatState, ownerId: string, chance: number, meaning: "hit" | "chance", heads: boolean): CombatRoll[] {
  return chance === 0.5 ? [...state.rolls, { kind: "coin", ownerId, meaning, heads }] : state.rolls;
}

function withLog(state: CombatState, message: string): CombatState {
  return { ...state, log: [...state.log, message] };
}

/** Un integrante con Contraataque que sigue en pie devuelve el golpe, sin contar sus defensas, al torso de quien se lo ha dado. */
function counterattack(state: CombatState, enemyId: string, characterId: string, damage: number): CombatState {
  const member = state.party.find((item) => item.id === characterId);
  if (damage <= 0 || !member?.alive || !hasCondition(member, "counter")) return state;
  const before = state.enemies;
  const enemies = before.map((item) => {
    if (item.id !== enemyId) return item;
    const parts = { ...item.parts, torso: { ...item.parts.torso, current: Math.max(0, item.parts.torso.current - damage) } };
    return { ...item, parts, defeated: isDefeated(parts) };
  });
  const enemyName = before.find((item) => item.id === enemyId)!.name;
  return dropLoot(reactToEnemyDamage(withLog({ ...state, enemies }, t.combat.messages.counterattack(member.name, enemyName, damage)), before), before);
}

/** Ejecuta un efecto de acción enemiga. Cada acción puede sustituir los textos del registro en i18n (enemyIntents). */
function applyEnemyEffect(state: CombatState, context: EnemyActionContext, effect: EnemyActionEffect): CombatState {
  const texts = t.enemyIntents[context.action];
  const { enemyId, enemyName, target } = context;
  // La Ceguera actúa sobre lo que apunta a un integrante, aparte del fallo propio de la acción.
  if (needsTarget(effect) && state.enemies.some((item) => item.id === enemyId && hasCondition(item, "blind"))) {
    const roll = nextRandom(state.seed);
    const hit = roll.value >= 0.5;
    state = { ...state, seed: roll.seed, rolls: withCoin(state, enemyId, 0.5, "hit", hit) };
    if (!hit) return withLog(state, texts.miss?.(enemyName) ?? t.combat.messages.enemyMiss(enemyName, context.label));
  }
  switch (effect.kind) {
    case "nothing":
      return withLog(state, texts.idle?.(enemyName) ?? t.combat.messages.enemyIdle(enemyName));
    case "sanityAll": {
      const party = state.party.map((member) => member.alive ? hurtMind(member, effect.amount) : member);
      const warded = state.party.filter((member) => member.alive && member.defense.mindArmor)
        .map((member) => t.combat.messages.mindAbsorbed(member.name, Math.min(member.defense.mindArmor!, effect.amount)));
      return withLog({ ...state, party }, [t.combat.messages.enemySanityAll(enemyName, context.label, effect.amount), ...warded].join(" "));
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
      const dodger = nextState.party.find((member) => member.id === target!.id);
      if (effect.damage > 0 && dodger?.defense.dodges) {
        const defense = { ...dodger.defense, dodges: dodger.defense.dodges - 1 };
        return withLog({ ...nextState, party: nextState.party.map((member) => member.id === dodger.id ? { ...member, defense } : member) }, t.combat.messages.playerDodges(enemyName, context.label, dodger.name));
      }
      const result = effect.damage > 0 ? hurtCharacter(nextState, target!.id, effect.damage) : { state: nextState, damage: 0 };
      const party = result.state.party.map((member) => {
        if (member.id !== target!.id) return member;
        let hit = effect.bleed && !preventsEffect(member, "bleed") ? { ...member, bleed: member.bleed + effect.bleed } : member;
        if (effect.sanity) hit = hurtMind(hit, effect.sanity);
        if (effect.hunger) hit = changeResource(hit, "hunger", -effect.hunger);
        return effect.condition && !member.defense.prevents?.includes(effect.condition) ? applyCondition(hit, effect.condition) : hit;
      });
      const message = effect.damage === 0
        ? t.combat.messages.enemyAffects(enemyName, context.label, target!.name)
        : texts.hit?.(enemyName, target!.name, result.damage) ?? t.combat.messages.enemyAttack(enemyName, context.label, target!.name, result.damage);
      return counterattack(withLog({ ...result.state, party }, message), enemyId, target!.id, effect.damage);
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
      if (hasAccessoryEffect(currentVictim, "guardsDeck")) return withLog(state, t.combat.messages.stealGuarded(enemyName, context.label, currentVictim.name));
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
  if (!target) target = nextState.party.find((member) => member.alive && !isIgnoredBy(member, enemy.definitionId)) ?? nextState.party.find((member) => member.alive);
  if (!target && needsTarget(action.effect)) return finishCombat(nextState, "defeat");

  if (action.endsRage) nextState = { ...nextState, enemies: nextState.enemies.map((item) => item.id === enemyId ? { ...item, rage: false } : item) };
  nextState = applyEnemyEffect(nextState, { enemyId, enemyName: enemy.name, action: intent.action, label: intent.label, target }, action.effect);
  // Atacar delata a un enemigo oculto.
  if (needsTarget(action.effect)) nextState = { ...nextState, enemies: nextState.enemies.map((item) => item.id === enemyId ? { ...item, conditions: item.conditions.filter((id) => id !== "hidden") } : item) };

  // Se suma el turno en curso, que se descuenta al empezar la siguiente fase del jugador.
  const limb = getEnemyDefinition(enemy.definitionId).limb;
  const standing = nextState.enemies.some((item) => item.id === enemyId && !item.defeated);
  if (limb && standing) nextState = { ...nextState, enemies: nextState.enemies.map((item) => item.id === enemyId ? { ...item, recharge: limb.recharge + 1 } : item) };

  const currentEnemy = nextState.enemies.find((item) => item.id === enemyId);
  if (currentEnemy && !currentEnemy.rage) {
    nextState = { ...nextState, enemies: nextState.enemies.map((item) => item.id === enemyId ? { ...item, intent: null } : item) };
  }
  return settleEnemyPhase(nextState);
}

/** Termina el combate si procede. Con botín por repartir, pasa antes a la fase del jugador: al asignarlo todo, termina. */
function settleEnemyPhase(state: CombatState): CombatState {
  const won = finalPhase(state.party, state.enemies) === "victory";
  return won && state.pendingLoot.length > 0 ? { ...state, phase: "player" } : finishIfNeeded(state);
}

/** `arriving`: el jefe que irrumpe al acabar la ronda. Ocupa el sitio de los enemigos y el grupo actúa antes que él. */
function beginPlayerPhase(state: CombatState, arriving: CombatSetupEnemy | null = null): CombatState {
  let nextState: CombatState = { ...state, phase: "player", round: state.round + 1 };
  const party = nextState.party.map((member) => {
    const tick = tickStatusEffects({ ...member, firstHitHealed: undefined, defense: getRoundDefense(member), conditions: member.conditions.filter((id) => !ROUND_CONDITIONS.includes(id)) }, true);
    const messages = [
      ...(tick.bleedDamage > 0 ? [t.combat.messages.bleedDamage(member.name, tick.bleedDamage)] : []),
      ...(tick.poisonDamage > 0 ? [t.combat.messages.poisonDamage(member.name, tick.poisonDamage)] : []),
      ...(tick.gangreneDamage > 0 ? [t.combat.messages.gangreneDamage(member.name, tick.gangreneDamage)] : []),
    ];
    let character = tick.character;
    const penance = character.alive ? getAccessoryTotal(character, "damagePerRound") : 0;
    if (penance > 0) {
      character = changeResource(character, "health", -penance);
      messages.push(t.combat.messages.penanceDamage(member.name, penance));
    }
    if (character.alive) character = changeResource(character, "sanity", getAccessoryTotal(character, "sanityPerRound"));
    nextState = { ...nextState, log: [...nextState.log, ...messages] };
    return character;
  });
  nextState = { ...nextState, party };
  const outcome = finalPhase(party, nextState.enemies);
  if (outcome === "defeat" || outcome === "victory") return finishCombat(nextState, outcome);

  // Antes de robar: sus cartas pueden salir ya en esta mano.
  if (arriving) nextState = awakenKeepsakes(nextState);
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
  nextState = dealCompanionCards(nextState);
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

/**
 * El sangrado, el veneno, la gangrena y la quemadura actúan sobre cada parte afectada al comenzar la fase enemiga, y
 * pueden destruirla y derrotar al enemigo. La gangrena le quita además vida máxima.
 */
function tickEnemyAfflictions(state: CombatState): CombatState {
  const before = state.enemies;
  const isAfflicted = (enemy: EnemyState, part: BodyPartName) => enemy.parts[part].current > 0 && (enemy.afflictions[part].bleed > 0 || enemy.afflictions[part].conditions.length > 0);
  const getAfflicted = (enemy: EnemyState) => enemy.defeated ? [] : BODY_PARTS.filter((part) => isAfflicted(enemy, part));
  if (!before.some((enemy) => getAfflicted(enemy).length > 0)) return state;
  const log = [...state.log];
  let seed = state.seed;
  const { burnMinDamage, burnMaxDamage } = TUNING.status;
  const enemies = before.map((enemy) => {
    const parts = { ...enemy.parts };
    const afflictions = { ...enemy.afflictions };
    for (const part of getAfflicted(enemy)) {
      const { bleed, conditions, gangreneLoss } = enemy.afflictions[part];
      const label = `${enemy.name} (${getPartName(getEnemyDefinition(enemy.definitionId), part)})`;
      const poison = conditions.includes("poisoned") ? TUNING.status.poisonDamage : 0;
      if (bleed > 0) log.push(t.combat.messages.enemyBleedDamage(label, bleed));
      if (poison > 0) log.push(t.combat.messages.enemyPoisonDamage(label, poison));
      const gangrene = conditions.includes("gangrene") ? TUNING.status.gangreneDamage : 0;
      if (gangrene > 0) log.push(t.combat.messages.gangreneDamage(label, gangrene));
      let burn = 0;
      if (conditions.includes("burned")) {
        const roll = nextRandom(seed);
        seed = roll.seed;
        burn = burnMinDamage + Math.floor(roll.value * (burnMaxDamage - burnMinDamage + 1));
        log.push(t.combat.messages.enemyBurnDamage(label, burn));
      }
      const current = Math.max(0, parts[part].current - bleed - poison - gangrene - burn);
      const loss = current > 0 && gangrene > 0 ? getGangreneLoss(parts[part].max) : 0;
      const max = parts[part].max - loss;
      parts[part] = { current: Math.min(current, max), max };
      afflictions[part] = { bleed: Math.max(0, bleed - 1), conditions, gangreneLoss: gangreneLoss + loss };
    }
    return { ...enemy, parts, afflictions, defeated: enemy.defeated || isDefeated(parts) };
  });
  return settleEnemyPhase(dropLoot(reactToEnemyDamage({ ...state, seed, enemies, log }, before), before));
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
    if (nextState.phase !== "enemy") break;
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
