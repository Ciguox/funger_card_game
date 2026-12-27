import { getCardDefinition } from "../content/cards";
import type {
  ActionResult,
  BodyPartName,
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

const HAND_SIZE_PER_CHARACTER = 3;

const INTENT_INFO: Record<EnemyActionId, Omit<EnemyIntent, "action" | "targetCharacterId">> = {
  zombie_attack: { icon: "⚔️", label: "Ataque", description: "Inflige 2 de daño a un integrante." },
  lament: { icon: "💀", label: "Lamento", description: "No produce ningún efecto." },
  tear: { icon: "🩸", label: "Desgarro", description: "Inflige 2 de daño y causa sangrado." },
  slash: { icon: "🗡️", label: "Tajo", description: "Inflige 4 de daño a un integrante." },
  smash: { icon: "💥", label: "Destrozo", description: "Tiene un 50% de atacar por 6 o destruir sus propias piernas." },
  bribe: { icon: "🃏", label: "Soborno", description: "Roba una carta y reduce la siguiente mano del objetivo." },
  wrath: { icon: "🔥", label: "Cólera", description: "Tiene un 50% de fallar; si acierta, inflige 8 de daño." },
  panic: { icon: "…", label: "Pánico", description: "El enemigo no hace nada." },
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
  };
}

function makeCharacter(setup: CombatSetupCharacter): CharacterState {
  const health = setup.health ?? 10;
  const hunger = setup.hunger ?? 10;
  const sanity = setup.sanity ?? 10;
  return {
    id: setup.id,
    name: setup.name,
    alive: health > 0,
    health: { current: health, max: health },
    hunger: { current: hunger, max: hunger },
    sanity: { current: sanity, max: sanity },
    deck: [...setup.deck],
    drawPile: [...setup.deck],
    discardPile: [],
    defense: [],
    bleeding: false,
    nextHandReduction: 0,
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
    defense: [],
  }));
  const enemies = state.enemies.map((enemy) => ({ ...enemy, intent: null, stolenCards: [] }));
  return { ...state, phase, party, enemies, hand: [] };
}

function finishIfNeeded(state: CombatState): CombatState {
  const phase = finalPhase(state.party, state.enemies);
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
): CombatState {
  let state: CombatState = {
    phase: "player",
    round: 1,
    seed: initialSeed >>> 0,
    party: partySetup.map(makeCharacter),
    enemies: enemySetup.map(makeEnemy),
    hand: [],
    log: ["Comienza el combate."],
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
  return { ...state, hand, party };
}

function changeResource(character: CharacterState, resource: ResourceKind, amount: number): CharacterState {
  const bar = character[resource];
  const current = Math.max(0, Math.min(bar.max, bar.current + amount));
  return {
    ...character,
    [resource]: { ...bar, current },
    alive: resource === "health" && current === 0 ? false : character.alive,
  };
}

function hurtCharacter(state: CombatState, characterId: string, rawDamage: number): { state: CombatState; damage: number } {
  const target = state.party.find((member) => member.id === characterId && member.alive);
  if (!target) return { state, damage: 0 };
  let damage = Math.max(0, rawDamage);
  for (const effect of target.defense) {
    if (effect.percentage !== undefined) damage = Math.floor(damage * (1 - effect.percentage));
  }
  for (const effect of target.defense) {
    if (effect.flat !== undefined) damage = Math.max(0, damage - effect.flat);
  }
  const updatedTarget = changeResource(target, "health", -damage);
  const party = state.party.map((member) => member.id === target.id ? { ...updatedTarget, defense: [] } : member);
  return { state: { ...state, party }, damage };
}

export function playCard(
  state: CombatState,
  cardInstanceId: string,
  targetId: string,
  targetPart?: BodyPartName,
): ActionResult {
  if (state.phase !== "player") return fail(state, "Solo puedes jugar cartas durante tu fase.");
  const card = state.hand.find((item) => item.instanceId === cardInstanceId);
  if (!card) return fail(state, "Esa carta no está en la mano.");
  const actor = state.party.find((member) => member.id === card.ownerId);
  if (!actor?.alive) return fail(state, "El dueño de esa carta no puede actuar.");
  const definition = getCardDefinition(card.definitionId);

  if (definition.kind === "attack") {
    if (!targetPart) return fail(state, "Elige una parte del enemigo.");
    const enemy = state.enemies.find((item) => item.id === targetId && !item.defeated);
    if (!enemy) return fail(state, "El enemigo elegido no está disponible.");
    if (enemy.parts[targetPart].current <= 0) return fail(state, "Esa parte ya está destruida.");

    let nextState = state;
    let nextActor = actor;
    if (definition.hungerCost > 0) {
      if (nextActor.hunger.current > 0) {
        nextActor = changeResource(nextActor, "hunger", -definition.hungerCost);
      } else {
        const maxHealth = Math.max(0, nextActor.health.max - 1);
        const currentHealth = Math.min(maxHealth, nextActor.health.current);
        nextActor = { ...nextActor, health: { current: currentHealth, max: maxHealth }, alive: currentHealth > 0 };
      }
      nextState = { ...nextState, party: nextState.party.map((member) => member.id === actor.id ? nextActor : member) };
    }

    let hit = true;
    let damage = definition.damage;
    if (nextActor.hunger.current === 0 && definition.hungerCost > 0) damage = Math.floor(damage / 2);
    let seed = nextState.seed;
    if (targetPart === "head" && enemy.parts.legs.current > 0) {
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

    nextState = moveCardToDiscard({ ...nextState, seed, enemies }, card, definition.consumable);
    const message = hit
      ? `${actor.name} usa ${definition.name}: ${damage} de daño a ${enemy.name} (${targetPart}).`
      : `${actor.name} falla el ataque a la cabeza.`;
    nextState = finishIfNeeded({ ...nextState, log: [...nextState.log, message] });
    return { state: nextState, message, succeeded: true };
  }

  if (definition.kind === "block") {
    const target = state.party.find((member) => member.id === targetId && member.alive);
    if (!target) return fail(state, "Elige un integrante vivo para proteger.");
    const defense: DefenseEffect = definition.defense;
    const party = state.party.map((member) => member.id === target.id
      ? { ...member, defense: [...member.defense, defense] }
      : member);
    const nextState = moveCardToDiscard({ ...state, party }, card, definition.consumable);
    const message = `${actor.name} juega ${definition.name} sobre ${target.name}.`;
    return { state: { ...nextState, log: [...nextState.log, message] }, message, succeeded: true };
  }

  const target = state.party.find((member) => member.id === targetId && member.alive);
  if (!target) return fail(state, "Elige un integrante vivo para usar el consumible.");
  const party = state.party.map((member) => {
    if (member.id !== target.id) return member;
    const restored = changeResource(member, definition.resource, definition.amount);
    return definition.removeBleed ? { ...restored, bleeding: false } : restored;
  });
  const nextState = moveCardToDiscard({ ...state, party }, card, definition.consumable);
  const message = `${actor.name} usa ${definition.name} sobre ${target.name}.`;
  return { state: { ...nextState, log: [...nextState.log, message] }, message, succeeded: true };
}

export function endPlayerPhase(state: CombatState): ActionResult {
  if (state.phase !== "player") return fail(state, "No estás en la fase del jugador.");
  const nextState = { ...state, phase: "enemy" as const, log: [...state.log, "Fase enemiga."] };
  return { state: nextState, message: "Fase enemiga.", succeeded: true };
}

export function applyEnemyDamage(state: CombatState, characterId: string, rawDamage: number): ActionResult {
  if (state.phase !== "enemy") return fail(state, "El daño enemigo solo se resuelve en la fase enemiga.");
  const target = state.party.find((member) => member.id === characterId && member.alive);
  if (!target) return fail(state, "El objetivo no está disponible.");
  const hurt = hurtCharacter(state, characterId, rawDamage);
  const message = `${target.name} recibe ${hurt.damage} de daño.`;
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
      const message = `${enemy.name} usa ${intent.label}: ${target!.name} recibe ${result.damage} de daño.`;
      nextState = { ...result.state, log: [...result.state.log, message] };
      break;
    }
    case "tear": {
      const result = hurtCharacter(nextState, target!.id, 2);
      const party = result.state.party.map((member) => member.id === target!.id ? { ...member, bleeding: true } : member);
      nextState = { ...result.state, party, log: [...result.state.log, `${enemy.name} desgarra a ${target!.name}: recibe ${result.damage} y empieza a sangrar.`] };
      break;
    }
    case "lament":
      nextState = { ...nextState, log: [...nextState.log, `${enemy.name} lanza un lamento. No ocurre nada.`] };
      break;
    case "panic":
      nextState = { ...nextState, log: [...nextState.log, `${enemy.name} entra en pánico y no hace nada.`] };
      break;
    case "smash": {
      const random = nextRandom(nextState.seed);
      nextState = { ...nextState, seed: random.seed };
      if (random.value < 0.5) {
        const result = hurtCharacter(nextState, target!.id, 6);
        nextState = { ...result.state, log: [...result.state.log, `${enemy.name} usa Destrozo: ${target!.name} recibe ${result.damage} de daño.`] };
      } else {
        nextState = {
          ...nextState,
          enemies: nextState.enemies.map((item) => item.id === enemyId
            ? { ...item, parts: { ...item.parts, legs: { ...item.parts.legs, current: 0 } } }
            : item),
          log: [...nextState.log, `${enemy.name} usa Destrozo y se destruye sus propias piernas.`],
        };
      }
      break;
    }
    case "bribe": {
      enemy = nextState.enemies.find((item) => item.id === enemyId)!;
      if (enemy.stealCount >= 3) {
        nextState = { ...nextState, log: [...nextState.log, `${enemy.name} intenta Soborno, pero ya robó el máximo de cartas.`] };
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
          log: [...nextState.log, `${enemy.name} no encuentra cartas para robar y entra en Ira.`],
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
        log: [...nextState.log, `${enemy.name} usa Soborno: roba ${getCardDefinition(stolen.definitionId).name} y reduce la próxima mano de ${victim.name}.`],
      };
      break;
    }
    case "wrath": {
      const random = nextRandom(nextState.seed);
      nextState = { ...nextState, seed: random.seed };
      nextState = { ...nextState, enemies: nextState.enemies.map((item) => item.id === enemyId ? { ...item, rage: false } : item) };
      if (random.value < 0.5) {
        nextState = { ...nextState, log: [...nextState.log, `${enemy.name} desata Cólera, pero falla.`] };
      } else {
        const result = hurtCharacter(nextState, target!.id, 8);
        nextState = { ...result.state, log: [...result.state.log, `${enemy.name} desata Cólera: ${target!.name} recibe ${result.damage} de daño.`] };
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
  let nextState = { ...state, phase: "player" as const };
  const party = nextState.party.map((character) => {
    if (!character.alive || !character.bleeding) return character;
    const hurt = changeResource(character, "health", -1);
    nextState = { ...nextState, log: [...nextState.log, `${character.name} sufre 1 de daño por sangrado.`] };
    return hurt;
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

export function resolveEnemyPhase(state: CombatState): ActionResult {
  if (state.phase !== "enemy") return fail(state, "No estás en la fase enemiga.");
  let nextState = state;
  for (const enemy of state.enemies) {
    const currentEnemy = nextState.enemies.find((item) => item.id === enemy.id);
    if (!currentEnemy || currentEnemy.defeated || !currentEnemy.intent) continue;
    nextState = applyEnemyAction(nextState, currentEnemy.id, currentEnemy.intent);
    if (nextState.phase === "defeat" || nextState.phase === "victory") break;
  }
  if (nextState.phase === "enemy") nextState = beginPlayerPhase(nextState);
  return { state: nextState, message: "La fase enemiga ha terminado.", succeeded: true };
}

export function endEnemyPhase(state: CombatState): ActionResult {
  return resolveEnemyPhase(state);
}
