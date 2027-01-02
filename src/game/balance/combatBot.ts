// Cómo juega el bot un combate. Solo usa lo que vería un jugador: no mira a quién apunta cada enemigo, qué copia es una
// ilusión, el orden de los mazos ni las tiradas futuras.
import { getCardDefinition } from "../content/cards";
import { ENEMY_ACTIONS } from "../content/enemyActions";
import { getEnemyDefinition } from "../content/enemies";
import { MAX_INVENTORY_SIZE } from "../content/items";
import { TUNING } from "../content/tuning";
import {
  assignLootCard, canRestoreCharacter, discardDeadHands, discardUnassignedLoot, endPlayerPhase, getIllusionLayout, getLootRecipientError,
  ILLUSION_PREFIX, playCard, resolveEnemyPhase, startCombat, storeUnassignedLoot, type BossPursuitSetup,
} from "../engine/combat";
import { CARD_LOCK_CONDITIONS, hasCondition } from "../engine/statusEffects";
import type { ActiveDefense, BodyPartName, CardDefinition, CardInstance, CharacterState, CombatSetupEnemy, CombatState, EnemyState } from "../model/types";
import { getAttackPower, getAverageDamage, getEnemyThreat, getHits, getKillPlan, type Hit } from "./threat";

/** Tope contra combates que no avanzan; el jefe debería cortarlos mucho antes. */
const MAX_COMBAT_ROUNDS = 400;
/** Ataques a partir de los que merece la pena gastar una Daga en la cabeza con las piernas en pie. */
const DAGGER_MIN_ATTACKS = 3;

type AttackDefinition = Extract<CardDefinition, { kind: "attack" }>;
type RestoreDefinition = Extract<CardDefinition, { kind: "restore" }>;

export interface CombatOutcome {
  state: CombatState;
  /** Botín enviado al inventario. */
  stored: CardInstance[];
  cardsPlayed: number;
  /** Vida perdida en las fases enemigas (golpes, sangrado, veneno y quemaduras), por quien la causó: el encuentro o el jefe. */
  damage: Record<string, number>;
  /** El combate superó el tope de rondas: se da por perdido. */
  stalled: boolean;
}

export function playCombat(party: readonly CharacterState[], enemies: CombatSetupEnemy[], seed: number, isBossFight: boolean, inventoryCount: number, pursuit: BossPursuitSetup, enemyHealthMultiplier: number): CombatOutcome {
  const encounterId = enemies.find((enemy) => !getEnemyDefinition(enemy.definitionId).structure)?.definitionId ?? "";
  const stored: CardInstance[] = [];
  const damage: Record<string, number> = {};
  let cardsPlayed = 0;
  let state = startCombat(party.map((member) => ({
    id: member.id,
    name: member.name,
    health: member.health.current,
    maxHealth: member.health.max,
    hunger: member.hunger.current,
    maxHunger: member.hunger.max,
    sanity: member.sanity.current,
    maxSanity: member.sanity.max,
    sanityZeroRooms: member.sanityZeroRooms,
    bleed: member.bleed,
    conditions: member.conditions,
    gangreneLoss: member.gangreneLoss,
    companion: member.companion,
    deathCause: member.deathCause,
    deck: [...member.deck],
    inactive: member.inactive,
    accessories: member.accessories,
  })), enemies, seed, isBossFight, enemyHealthMultiplier);

  while (state.phase === "player" && state.roundsCompleted < MAX_COMBAT_ROUNDS) {
    for (;;) {
      const looted = takeLoot(state, stored, inventoryCount);
      const next = looted ?? useRestore(state) ?? useAttack(state) ?? useBlock(state);
      if (!next) break;
      if (!looted) cardsPlayed += 1;
      state = next;
      if (state.phase !== "player") break;
    }
    if (state.phase !== "player") break;
    const ended = endPlayerPhase(state);
    if (!ended.succeeded) throw new Error(ended.message);
    const health = new Map(ended.state.party.map((member) => [member.id, member.health.current]));
    state = discardDeadHands(resolveEnemyPhase(ended.state, pursuit).state);
    const lost = state.party.reduce((sum, member) => sum + Math.max(0, (health.get(member.id) ?? 0) - member.health.current), 0);
    const source = ended.state.bossArrived ? pursuit.boss.definitionId : encounterId;
    damage[source] = (damage[source] ?? 0) + lost;
  }
  return { state, stored, cardsPlayed, damage, stalled: state.phase === "player" };
}

/** El equipo y las Dagas van al mazo con menos ataques; lo demás, al inventario, donde se puede usar entre salas. */
function takeLoot(state: CombatState, stored: CardInstance[], inventoryCount: number): CombatState | null {
  const loot = state.pendingLoot[0];
  if (!loot) return null;
  const card = state.hand.find((item) => item.instanceId === loot.cardInstanceId)!;
  const recipients = getEquipOrder(state.party, card.definitionId).filter((member) => getLootRecipientError(state, member.id, card.definitionId) === null);
  if (getCardDefinition(card.definitionId).kind !== "restore" && recipients.length > 0) return assignLootCard(state, card.instanceId, recipients[0].id).state;
  if (inventoryCount + stored.length < MAX_INVENTORY_SIZE) {
    const result = storeUnassignedLoot(state, card.instanceId);
    if (result.card) {
      stored.push(result.card);
      return result.result.state;
    }
  }
  return recipients.length > 0 ? assignLootCard(state, card.instanceId, recipients[0].id).state : discardUnassignedLoot(state, card.instanceId).state;
}

/** Integrantes vivos ordenados por cuántas cartas de esa clase llevan, de menos a más. */
export function getEquipOrder(party: readonly CharacterState[], definitionId: string): CharacterState[] {
  const { kind } = getCardDefinition(definitionId);
  const count = (member: CharacterState) => member.deck.filter((card) => getCardDefinition(card.definitionId).kind === kind).length;
  return party.filter((member) => member.alive).sort((a, b) => count(a) - count(b));
}

/** Si usar la recuperación ahora no la desperdicia: cabe entera, la barra está casi a cero o cura un estado. */
export function isRestoreWorthIt(member: CharacterState, definition: RestoreDefinition): boolean {
  if (!member.alive || !canRestoreCharacter(member, definition)) return false;
  if (!definition.resource) return true;
  if (definition.cures?.effect === "bleed" && member.bleed >= 2) return true;
  const bar = member[definition.resource];
  const missing = bar.max - bar.current;
  return missing >= (definition.amount ?? 0) || (bar.current <= 2 && missing > 0);
}

function getPlayableCards<K extends CardDefinition["kind"]>(state: CombatState, kind: K) {
  return state.hand.flatMap((card) => {
    const definition = getCardDefinition(card.definitionId);
    const owner = state.party.find((member) => member.id === card.ownerId);
    if (definition.kind !== kind || !owner?.alive || CARD_LOCK_CONDITIONS.some((id) => hasCondition(owner, id))) return [];
    return [{ card, owner, definition: definition as Extract<CardDefinition, { kind: K }> }];
  });
}

function tryCard(state: CombatState, cardId: string, targetId: string, part?: BodyPartName): CombatState | null {
  const result = playCard(state, cardId, targetId, part);
  return result.succeeded ? result.state : null;
}

function useRestore(state: CombatState): CombatState | null {
  for (const { card, definition } of getPlayableCards(state, "restore")) {
    // El bot no usa hechizos.
    if (!definition.consumable) continue;
    const level = (member: CharacterState) => definition.resource ? member[definition.resource].current : 0;
    const target = state.party.filter((member) => isRestoreWorthIt(member, definition)).sort((a, b) => level(a) - level(b))[0];
    if (target) return tryCard(state, card.instanceId, target.id);
  }
  return null;
}

/** Concentra los ataques en el enemigo que más daño evita por ataque gastado. */
function useAttack(state: CombatState): CombatState | null {
  const attacks = getPlayableCards(state, "attack");
  if (attacks.length === 0) return null;
  const power = getAttackPower(state.party.filter((member) => member.alive).flatMap((member) => member.deck));
  const targets = state.enemies.filter((enemy) => !enemy.defeated && !enemy.hostId && !getEnemyDefinition(enemy.definitionId).structure).map((enemy) => {
    const plan = getKillPlan(getHealth(enemy), power);
    const score = (getEnemyThreat(enemy.definitionId) + 0.5) / plan.attacks / (hasCondition(enemy, "hidden") ? 2 : 1);
    return { enemy, plan, score };
  }).sort((a, b) => b.score - a.score);
  const target = targets[0];
  if (!target) return null;

  const piece = getWorthwhileLimb(state, target.enemy, attacks.length, power) ?? getWorthwhilePillar(state, target.enemy, target.plan.attacks, power);
  const { enemy, plan } = piece ? { enemy: piece, plan: { part: "torso" as const, attacks: 1 } } : target;
  const headHealth = enemy.parts.head.current;
  const dagger = attacks.find(({ definition }) => definition.consumable);
  if (dagger && headHealth > 0 && headHealth <= dagger.definition.damage && enemy.parts.legs.current > 0 && plan.attacks >= DAGGER_MIN_ATTACKS) {
    return attack(state, dagger.card, dagger.owner, enemy, "head");
  }

  const isStarving = (item: { owner: CharacterState; definition: AttackDefinition }) => item.definition.hungerCost > 0 && item.owner.hunger.current === 0;
  const getDamage = (item: { owner: CharacterState; definition: AttackDefinition }) => isStarving(item) ? Math.floor(getAverageDamage(item.definition) / 2) : getAverageDamage(item.definition);
  const reusable = attacks.filter(({ definition }) => !definition.consumable);
  let usable = reusable.filter((item) => !isStarving(item));
  // Sin hambre, cada ataque cuesta vida máxima: solo ataca así quien no tiene comida que esperar, y nunca hasta morir.
  if (usable.length === 0 && dagger) usable = [dagger];
  if (usable.length === 0 && !hasFood(state)) usable = reusable.filter(({ owner }) => owner.health.max > 1);
  if (usable.length === 0) return null;

  const health = enemy.parts[plan.part].current;
  // La carta más floja que rompa la parte; si ninguna llega, la más fuerte. A igualdad, quien tiene cordura y más hambre en reserva.
  const [best] = [...usable].sort((a, b) => {
    const finishes = Number(getDamage(b) >= health) - Number(getDamage(a) >= health);
    const damage = getDamage(a) >= health && getDamage(b) >= health ? getDamage(a) - getDamage(b) : getDamage(b) - getDamage(a);
    return finishes || damage || Number(b.owner.sanity.current > 0) - Number(a.owner.sanity.current > 0) || b.owner.hunger.current - a.owner.hunger.current;
  });
  return attack(state, best.card, best.owner, enemy, plan.part);
}

/**
 * La extremidad que compensa cortar antes de que ataque: la que más daño evita por ataque gastado, si se puede cortar en
 * esta fase y evita más que acercar el final del combate golpeando a su dueño. Cortarla retrasa todos sus ataques
 * siguientes lo que tarda en regenerarse.
 */
function getWorthwhileLimb(state: CombatState, host: EnemyState, attacksLeft: number, power: number): EnemyState | null {
  const attacksPerRound = state.party.filter((member) => member.alive && member.deck.length > 0).reduce((sum, { deck }) =>
    sum + Math.min(TUNING.combat.handSize, deck.length) * deck.filter((card) => getCardDefinition(card.definitionId).kind === "attack").length / deck.length, 0);
  const options = state.enemies.flatMap((limb) => {
    if (limb.hostId !== host.id || limb.defeated || !limb.intent) return [];
    const attacks = Math.ceil(limb.parts.torso.current / power);
    return attacks > attacksLeft ? [] : [{ limb, saved: getEnemyThreat(limb.definitionId) * (getEnemyDefinition(limb.definitionId).limb?.regeneration ?? 0) / attacks }];
  }).sort((a, b) => b.saved - a.saved);
  return options[0] && options[0].saved > getEnemyThreat(host.definitionId) / attacksPerRound ? options[0].limb : null;
}

/** Una estructura en pie cuya caída dañe al enemigo (los pilares del jefe), si romperlas todas ahorra ataques frente a ir a por él. */
function getWorthwhilePillar(state: CombatState, enemy: EnemyState, directAttacks: number, power: number): EnemyState | null {
  const pillars = state.enemies.filter((item) => !item.defeated && getEnemyDefinition(item.definitionId).onDefeat?.enemy === enemy.definitionId);
  const health = getHealth(enemy);
  let attacks = 0;
  for (const pillar of pillars) {
    const effect = getEnemyDefinition(pillar.definitionId).onDefeat!;
    health[effect.part] = Math.max(0, health[effect.part] - effect.damage);
    attacks += Math.ceil(pillar.parts.torso.current / power);
  }
  attacks += getKillPlan(health, power).attacks;
  return attacks < directAttacks ? pillars[0] ?? null : null;
}

function getHealth(enemy: EnemyState): Record<BodyPartName, number> {
  return { head: enemy.parts.head.current, torso: enemy.parts.torso.current, legs: enemy.parts.legs.current };
}

/** Quien no tiene cordura no distingue al enemigo de su copia: apunta al primero de los dos que ve. */
function attack(state: CombatState, card: CardInstance, owner: CharacterState, enemy: EnemyState, part: BodyPartName): CombatState | null {
  const seen = getIllusionLayout(state, owner.id)?.find((id) => id.replace(ILLUSION_PREFIX, "") === enemy.id);
  return tryCard(state, card.instanceId, seen ?? enemy.id, part);
}

function hasFood(state: CombatState): boolean {
  return state.party.some((member) => member.alive && member.deck.some((card) => {
    const definition = getCardDefinition(card.definitionId);
    return definition.kind === "restore" && definition.resource === "hunger";
  }));
}

/** Bloquea a quien más daño esperado evita. Guarda las cartas que no servirían: siguen en la mano la ronda siguiente. */
function useBlock(state: CombatState): CombatState | null {
  const blocks = getPlayableCards(state, "block");
  if (blocks.length === 0) return null;
  const living = state.party.filter((member) => member.alive);
  const enemyHits = state.enemies.flatMap((enemy) => enemy.intent && !enemy.defeated && !hasCondition(enemy, "confused") ? [getHits(ENEMY_ACTIONS[enemy.intent.action].effect)] : []);
  let best: { gain: number; cardId: string; targetId: string } | null = null;
  for (const { card, definition } of blocks) {
    for (const member of living) {
      const { armor = 0, charges = 0, percentage = 0 } = definition.defense;
      const defended = {
        armor: member.defense.armor + armor,
        charges: member.defense.charges + charges,
        percentage: charges > 0 ? Math.max(member.defense.percentage, percentage) : member.defense.percentage,
      };
      const gain = getExpectedLoss(enemyHits, member.health.current, member.defense, living.length) - getExpectedLoss(enemyHits, member.health.current, defended, living.length);
      if (gain > (best?.gain ?? 0.2)) best = { gain, cardId: card.instanceId, targetId: member.id };
    }
  }
  return best && tryCard(state, best.cardId, best.targetId);
}

/** Vida que espera perder un integrante si cada enemigo elige objetivo al azar; morir cuenta como perder diez más. */
function getExpectedLoss(enemyHits: readonly Hit[][], health: number, defense: ActiveDefense, partySize: number, taken = 0): number {
  if (taken >= health) return health + 10;
  const [hits, ...rest] = enemyHits;
  if (!hits) return taken;
  let missed = 1;
  let loss = 0;
  for (const { damage, chance } of hits) {
    const hitChance = chance / partySize;
    missed -= hitChance;
    const reduced = defense.charges > 0 ? Math.floor(damage * (1 - defense.percentage)) : damage;
    const absorbed = Math.min(defense.armor, reduced);
    const left = { armor: defense.armor - absorbed, charges: Math.max(0, defense.charges - 1), percentage: defense.percentage };
    loss += hitChance * getExpectedLoss(rest, health, left, partySize, taken + reduced - absorbed);
  }
  return loss + missed * getExpectedLoss(rest, health, defense, partySize, taken);
}
