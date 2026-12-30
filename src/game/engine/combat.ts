import { getCardDefinition } from "../content/cards";
import { ENEMY_DEFINITIONS } from "../content/enemies";
import { MAX_DECK_SIZE } from "../content/items";
import { t } from "../../i18n";
import type {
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
  EnemyActionId,
  EnemyIntent,
  EnemyState,
  ResourceKind,
} from "../model/types";
import { nextRandom, rollD20, shuffleWithSeed } from "./random";
import { CARD_LOCK_CONDITIONS, COMBAT_ONLY_CONDITIONS, cureEffect, hasCondition, hasCurableEffect, TEAR_BLEED_STACKS, tickBleedAndPoison } from "./statusEffects";

const HAND_SIZE_PER_CHARACTER = 3;
export const UNASSIGNED_LOOT_OWNER_ID = "unassigned-loot";
export const NO_DEFENSE: ActiveDefense = { armor: 0, charges: 0, percentage: 0 };

const INTENT_INFO: Record<EnemyActionId, Omit<EnemyIntent, "action" | "targetCharacterId">> = {
  zombie_attack: { icon: "⚔️", ...t.enemyIntents.zombie_attack },
  lament: { icon: "💀", ...t.enemyIntents.lament },
  tear: { icon: "🩸", ...t.enemyIntents.tear },
  slash: { icon: "🗡️", ...t.enemyIntents.slash },
  smash: { icon: "💥", ...t.enemyIntents.smash },
  bribe: { icon: "🃏", ...t.enemyIntents.bribe },
  wrath: { icon: "🔥", ...t.enemyIntents.wrath },
  panic: { icon: "…", ...t.enemyIntents.panic },
};

function makeEnemy(setup: CombatSetupEnemy): EnemyState {
  return {
    id: setup.id,
    definitionId: setup.definitionId,
    name: setup.name,
    parts: {
      head: { current: setup.parts.head, max: setup.parts.head },
      torso: { current: setup.parts.torso, max: setup.parts.torso },
      legs: { current: setup.parts.legs, max: setup.parts.legs },
    },
    defeated: false,
    intent: null,
    rage: false,
    stealCount: 0,
    stolenCards: [],
    conditions: [],
  };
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
  if (enemies.length > 0 && enemies.every((enemy) => enemy.defeated)) return "victory";
  return "player";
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
  return { ...state, phase, party, enemies, hand: [], pendingLoot: [] };
}

function finishIfNeeded(state: CombatState): CombatState {
  const phase = finalPhase(state.party, state.enemies);
  if (phase === "victory" && state.pendingLoot.length > 0) return state;
  return phase === "victory" || phase === "defeat" ? finishCombat(state, phase) : state;
}

function makeIntent(action: EnemyActionId, targetCharacterId: string): EnemyIntent {
  return { action, targetCharacterId, ...INTENT_INFO[action] };
}

function prepareEnemyIntents(state: CombatState): CombatState {
  const livingParty = state.party.filter((character) => character.alive);
  if (livingParty.length === 0) return finishCombat(state, "defeat");

  let seed = state.seed;
  const enemies = state.enemies.map((enemy) => {
    if (enemy.defeated) return { ...enemy, intent: null };

    let action: EnemyActionId;
    if (enemy.definitionId === "guard" && enemy.rage) {
      action = "wrath";
    } else {
      const actionRoll = nextRandom(seed);
      seed = actionRoll.seed;
      const roll = Math.floor(actionRoll.value * 100);
      if (enemy.definitionId === "zombie") {
        action = roll < 33 ? "zombie_attack" : roll < 66 ? "lament" : roll < 99 ? "tear" : "panic";
      } else {
        action = roll < 33 ? "slash" : roll < 66 ? "smash" : roll < 99 ? "bribe" : "panic";
      }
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
): CombatState {
  let state: CombatState = {
    phase: "player",
    round: 1,
    seed: initialSeed >>> 0,
    party: partySetup.map(makeCharacter),
    enemies: enemySetup.map(makeEnemy),
    hand: [],
    consumedCards: [],
    pendingLoot: [],
    log: [t.combat.messages.combatStarts],
    roundsCompleted: 0,
    bossArrived,
  };

  for (const character of state.party) {
    const shuffled = shuffleWithSeed(character.drawPile, state.seed);
    state.seed = shuffled.seed;
    const drawn = drawCards({ ...character, drawPile: shuffled.items }, state.hand, HAND_SIZE_PER_CHARACTER, state.seed);
    state.seed = drawn.seed;
    state.hand = drawn.hand;
    state.party = state.party.map((member) => member.id === character.id ? drawn.character : member);
  }

  return prepareEnemyIntents(state);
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
  const lock = CARD_LOCK_CONDITIONS.find((id) => hasCondition(actor, id));
  if (lock) return fail(state, t.combat.messages.cardsLocked(actor.name, t.statusEffects[lock].name));
  const definition = getCardDefinition(card.definitionId);

  if (definition.kind === "attack") {
    if (!targetPart) return fail(state, t.combat.messages.chooseEnemyPart);
    const enemy = state.enemies.find((item) => item.id === targetId && !item.defeated);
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

    let hit = true;
    let damage = definition.damage;
    if (starving) damage = Math.floor(damage / 2);
    let seed = nextState.seed;
    if (hasCondition(actor, "blind")) {
      const blindRoll = nextRandom(seed);
      seed = blindRoll.seed;
      hit = blindRoll.value >= 0.5;
    }
    if (hit && targetPart === "head" && enemy.parts.legs.current > 0) {
      const result = rollD20(seed);
      seed = result.seed;
      hit = result.roll + definition.headBonus >= 20;
    }

    let enemies = nextState.enemies;
    if (hit) {
      enemies = enemies.map((item) => {
        if (item.id !== enemy.id) return item;
        const part = item.parts[targetPart];
        const current = Math.max(0, part.current - damage);
        const parts = { ...item.parts, [targetPart]: { ...part, current } };
        return { ...item, parts, defeated: parts.head.current === 0 || parts.torso.current === 0 };
      });
    }

    const newLoot: CardInstance[] = [];
    const pendingLoot: CombatState["pendingLoot"] = [];
    for (const defeatedEnemy of enemies.filter((item) => item.defeated && !state.enemies.find((previous) => previous.id === item.id)?.defeated)) {
      const pool = ENEMY_DEFINITIONS[defeatedEnemy.definitionId]?.lootPool?.filter((entry) => entry.weight > 0) ?? [];
      const totalWeight = pool.reduce((total, entry) => total + entry.weight, 0);
      if (totalWeight <= 0) continue;
      const lootRoll = nextRandom(seed);
      seed = lootRoll.seed;
      let weightedChoice = lootRoll.value * totalWeight;
      const selectedLoot = pool.find((entry) => {
        weightedChoice -= entry.weight;
        return weightedChoice < 0;
      }) ?? pool[pool.length - 1];
      const lootCard: CardInstance = { instanceId: `loot-${defeatedEnemy.id}-${state.round}-${seed}`, definitionId: selectedLoot.definitionId, ownerId: UNASSIGNED_LOOT_OWNER_ID };
      newLoot.push(lootCard);
      pendingLoot.push({ cardInstanceId: lootCard.instanceId, enemyName: defeatedEnemy.name });
    }
    nextState = moveCardToDiscard({
      ...nextState,
      seed,
      enemies,
      hand: [...nextState.hand, ...newLoot],
      pendingLoot: [...nextState.pendingLoot, ...pendingLoot],
      log: [...nextState.log, ...newLoot.map((loot) => t.combat.messages.lootAppears(getCardDefinition(loot.definitionId).name))],
    }, card, definition.consumable);
    const message = hit
      ? t.combat.messages.playerAttackHit(actor.name, definition.name, damage, enemy.name, t.bodyParts[targetPart])
      : t.combat.messages.playerAttackMiss(actor.name);
    nextState = finishIfNeeded({ ...nextState, log: [...nextState.log, message] });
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
  const recipientError = getLootRecipientError(state, characterId);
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

export function getLootRecipientError(state: CombatState, characterId: string): string | null {
  if (state.phase !== "player") return t.combat.messages.lootPlayerPhaseOnly;
  const character = state.party.find((member) => member.id === characterId && member.alive);
  if (!character) return t.combat.messages.chooseLivingMember;
  if (character.deck.length >= MAX_DECK_SIZE) return t.combat.messages.deckFull(character.name);
  return null;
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

function applyEnemyAction(state: CombatState, enemyId: string, intent: EnemyIntent): CombatState {
  let nextState = state;
  let enemy = nextState.enemies.find((item) => item.id === enemyId);
  if (!enemy || enemy.defeated) return nextState;
  let target = nextState.party.find((member) => member.id === intent.targetCharacterId && member.alive);
  if (!target) target = nextState.party.find((member) => member.alive);
  if (!target && intent.action !== "smash" && intent.action !== "panic" && intent.action !== "lament") {
    return finishCombat(nextState, "defeat");
  }

  switch (intent.action) {
    case "zombie_attack":
    case "slash": {
      const amount = intent.action === "slash" ? 4 : 2;
      const result = hurtCharacter(nextState, target!.id, amount);
      const message = t.combat.messages.enemyAttack(enemy.name, intent.label, target!.name, result.damage);
      nextState = { ...result.state, log: [...result.state.log, message] };
      break;
    }
    case "tear": {
      const result = hurtCharacter(nextState, target!.id, 2);
      const party = result.state.party.map((member) => member.id === target!.id ? { ...member, bleed: member.bleed + TEAR_BLEED_STACKS } : member);
      nextState = { ...result.state, party, log: [...result.state.log, t.combat.messages.enemyTear(enemy.name, target!.name, result.damage)] };
      break;
    }
    case "lament":
      nextState = { ...nextState, log: [...nextState.log, t.combat.messages.enemyLament(enemy.name)] };
      break;
    case "panic":
      nextState = { ...nextState, log: [...nextState.log, t.combat.messages.enemyPanic(enemy.name)] };
      break;
    case "smash": {
      const random = nextRandom(nextState.seed);
      nextState = { ...nextState, seed: random.seed };
      if (random.value < 0.5) {
        const result = hurtCharacter(nextState, target!.id, 6);
        nextState = { ...result.state, log: [...result.state.log, t.combat.messages.enemyAttack(enemy.name, intent.label, target!.name, result.damage)] };
      } else {
        nextState = {
          ...nextState,
          enemies: nextState.enemies.map((item) => item.id === enemyId
            ? { ...item, parts: { ...item.parts, legs: { ...item.parts.legs, current: 0 } } }
            : item),
          log: [...nextState.log, t.combat.messages.enemySmashSelf(enemy.name)],
        };
      }
      break;
    }
    case "bribe": {
      enemy = nextState.enemies.find((item) => item.id === enemyId)!;
      if (enemy.stealCount >= 3) {
        nextState = { ...nextState, log: [...nextState.log, t.combat.messages.bribeLimit(enemy.name)] };
        break;
      }
      const currentVictim = nextState.party.find((member) => member.id === target!.id)!;
      let victim = { ...currentVictim, drawPile: [...currentVictim.drawPile], discardPile: [...currentVictim.discardPile] };
      let seed = nextState.seed;
      if (victim.drawPile.length === 0 && victim.discardPile.length > 0) {
        const shuffled = shuffleWithSeed(victim.discardPile, seed);
        seed = shuffled.seed;
        victim = { ...victim, drawPile: shuffled.items, discardPile: [] };
      }
      const stolen = victim.drawPile.pop();
      if (!stolen) {
        nextState = {
          ...nextState,
          seed,
          enemies: nextState.enemies.map((item) => item.id === enemyId ? { ...item, rage: true } : item),
          log: [...nextState.log, t.combat.messages.bribeEmpty(enemy.name)],
        };
        break;
      }
      const party = nextState.party.map((member) => member.id === victim.id
        ? { ...victim, nextHandReduction: Math.min(HAND_SIZE_PER_CHARACTER, victim.nextHandReduction + 1) }
        : member);
      const enemies = nextState.enemies.map((item) => item.id === enemyId
        ? { ...item, stealCount: item.stealCount + 1, stolenCards: [...item.stolenCards, stolen] }
        : item);
      nextState = {
        ...nextState,
        seed,
        party,
        enemies,
        log: [...nextState.log, t.combat.messages.bribeSuccess(enemy.name, getCardDefinition(stolen.definitionId).name, victim.name)],
      };
      break;
    }
    case "wrath": {
      const random = nextRandom(nextState.seed);
      nextState = { ...nextState, seed: random.seed };
      nextState = { ...nextState, enemies: nextState.enemies.map((item) => item.id === enemyId ? { ...item, rage: false } : item) };
      if (random.value < 0.5) {
        nextState = { ...nextState, log: [...nextState.log, t.combat.messages.wrathMiss(enemy.name)] };
      } else {
        const result = hurtCharacter(nextState, target!.id, 8);
        nextState = { ...result.state, log: [...result.state.log, t.combat.messages.wrathHit(enemy.name, target!.name, result.damage)] };
      }
      break;
    }
  }

  const currentEnemy = nextState.enemies.find((item) => item.id === enemyId);
  if (currentEnemy && !currentEnemy.rage) {
    nextState = { ...nextState, enemies: nextState.enemies.map((item) => item.id === enemyId ? { ...item, intent: null } : item) };
  }
  return finishIfNeeded(nextState);
}

function beginPlayerPhase(state: CombatState): CombatState {
  let nextState = { ...state, phase: "player" as const, round: state.round + 1 };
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
    const count = Math.max(0, HAND_SIZE_PER_CHARACTER - character.nextHandReduction);
    const readyCharacter = { ...character, nextHandReduction: 0 };
    const drawn = drawCards(readyCharacter, nextState.hand, count, nextState.seed);
    nextState = {
      ...nextState,
      seed: drawn.seed,
      hand: drawn.hand,
      party: nextState.party.map((member) => member.id === character.id ? drawn.character : member),
    };
  }
  return prepareEnemyIntents(nextState);
}

/** Las quemaduras causan de 1 a 3 de daño a cada integrante afectado al comenzar la fase enemiga. */
function applyBurns(state: CombatState): CombatState {
  let seed = state.seed;
  const log = [...state.log];
  const party = state.party.map((member) => {
    if (!member.alive || !hasCondition(member, "burned")) return member;
    const roll = nextRandom(seed);
    seed = roll.seed;
    const damage = 1 + Math.floor(roll.value * 3);
    log.push(t.combat.messages.burnDamage(member.name, damage));
    return changeResource(member, "health", -damage);
  });
  return finishIfNeeded({ ...state, seed, party, log });
}

export interface BossPursuitSetup {
  roundsElapsed: number;
  roundLimit: number;
  boss: CombatSetupEnemy;
}

export function resolveEnemyPhase(state: CombatState, pursuit?: BossPursuitSetup): ActionResult {
  if (state.phase !== "enemy") return fail(state, t.combat.messages.enemyPhaseOnly);
  let nextState = applyBurns(state);
  if (nextState.phase !== "enemy") return { state: nextState, message: t.combat.messages.enemyPhaseEnded, succeeded: true };
  if (pursuit && !state.bossArrived && pursuit.roundsElapsed + state.roundsCompleted + 1 >= pursuit.roundLimit) {
    nextState = { ...nextState, enemies: [makeEnemy(pursuit.boss)], bossArrived: true, log: [...nextState.log, t.combat.messages.bossArrives] };
    nextState = prepareEnemyIntents(nextState);
  }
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
  if (nextState.phase === "enemy") nextState = beginPlayerPhase({ ...nextState, roundsCompleted: nextState.roundsCompleted + 1 });
  return { state: nextState, message: t.combat.messages.enemyPhaseEnded, succeeded: true };
}

export function endEnemyPhase(state: CombatState): ActionResult {
  return resolveEnemyPhase(state);
}
