import { describe, expect, it } from "vitest";
import { getCardDefinition } from "../content/cards";
import { ENEMY_DEFINITIONS } from "../content/enemies";
import { getBossEncounter, getBossRoomEncounter } from "../run/run";
import { applyEnemyDamage, discardDeadHands, discardUnassignedLoot, endPlayerPhase, getCardLockMessage, getIllusionLayout, getLootRecipientError, isLimbBehind, NO_DEFENSE, playCard, resolveEnemyPhase, startCombat } from "./combat";
import type { CardInstance, CombatSetupCharacter, CombatSetupEnemy, CombatState, EnemyActionId } from "../model/types";

function makeCard(definitionId: string): CardInstance {
  return { instanceId: `card-${definitionId}`, definitionId, ownerId: "hero" };
}

function createCombat(definitionId: string, character: Partial<CombatSetupCharacter> = {}) {
  const card = makeCard(definitionId);
  const hero: CombatSetupCharacter = {
    id: "hero",
    name: "Explorador",
    deck: [card],
    ...character,
  };
  const enemy: CombatSetupEnemy = {
    id: "enemy",
    definitionId: "zombie",
    name: "Zombi",
    parts: { head: 1, torso: 6, legs: 3 },
  };
  return { card, state: startCombat([hero], [enemy], 1729) };
}

function createBlockCombat() {
  const block = makeCard("basic_block");
  const shield = makeCard("shield");
  const hero: CombatSetupCharacter = { id: "hero", name: "Explorador", health: 20, deck: [block, shield] };
  const enemy: CombatSetupEnemy = { id: "enemy", definitionId: "zombie", name: "Zombi", parts: { head: 1, torso: 6, legs: 3 } };
  let state = startCombat([hero], [enemy], 1729);
  state = playCard(state, block.instanceId, "hero").state;
  return playCard(state, shield.instanceId, "hero").state;
}

describe("bloqueo", () => {
  it("suma armadura y cargas sin acumular el porcentaje", () => {
    expect(createBlockCombat().party[0].defense).toEqual({ armor: 4, charges: 2, percentage: 0.25 });
  });

  it("aplica en cada golpe una carga y después la armadura hasta agotarlas", () => {
    let state: CombatState = { ...createBlockCombat(), phase: "enemy" };

    state = applyEnemyDamage(state, "hero", 7).state;
    expect(state.party[0].health.current).toBe(19);
    expect(state.party[0].defense).toEqual({ armor: 0, charges: 1, percentage: 0.25 });

    state = applyEnemyDamage(state, "hero", 7).state;
    expect(state.party[0].health.current).toBe(14);
    expect(state.party[0].defense).toEqual(NO_DEFENSE);

    state = applyEnemyDamage(state, "hero", 7).state;
    expect(state.party[0].health.current).toBe(7);
  });

  it("caduca al final de la fase enemiga", () => {
    const ended = endPlayerPhase(createBlockCombat()).state;
    const resolved = resolveEnemyPhase(ended).state;

    expect(resolved.phase).toBe("player");
    expect(resolved.party[0].defense).toEqual(NO_DEFENSE);
  });
});

describe("sangrado", () => {
  it("llega al combate con sus acumulaciones, causa tanto daño como acumulaciones y pierde una por fase", () => {
    const { state } = createCombat("basic_block", { health: 10, bleed: 2 });
    expect(state.party[0].bleed).toBe(2);

    const ended = endPlayerPhase(state).state;
    const idleEnemies = { ...ended, enemies: ended.enemies.map((enemy) => ({ ...enemy, intent: null })) };
    const afterFirst = resolveEnemyPhase(idleEnemies).state;
    expect(afterFirst.party[0].bleed).toBe(1);
    expect(afterFirst.party[0].health.current).toBe(8);
    expect(afterFirst.log).toContain("Explorador sufre 2 de daño por sangrado.");
  });
});

describe("estados en combate", () => {
  it("un personaje paralizado no puede jugar cartas", () => {
    const { card, state } = createCombat("short_sword", { conditions: ["paralyzed"] });
    expect(playCard(state, card.instanceId, "enemy", "torso").succeeded).toBe(false);
  });

  it("finalizar el combate quita la quemadura, pero no la gangrena", () => {
    const { card, state } = createCombat("short_sword", { conditions: ["burned", "gangrene"] });
    const weak = { ...state, enemies: state.enemies.map((enemy) => ({ ...enemy, parts: { ...enemy.parts, torso: { current: 1, max: 6 } } })) };
    const attacked = playCard(weak, card.instanceId, "enemy", "torso").state;
    const result = attacked.pendingLoot.reduce((current, loot) => discardUnassignedLoot(current, loot.cardInstanceId).state, attacked);

    expect(result.phase).toBe("victory");
    expect(result.party[0].conditions).toEqual(["gangrene"]);
  });

  it("la quemadura causa de 1 a 3 de daño al comenzar la fase enemiga", () => {
    const { state } = createCombat("basic_block", { conditions: ["burned"] });
    const ended = endPlayerPhase(state).state;
    const resolved = resolveEnemyPhase({ ...ended, enemies: ended.enemies.map((enemy) => ({ ...enemy, intent: null })) }).state;
    const lost = 10 - resolved.party[0].health.current;
    expect(lost).toBeGreaterThanOrEqual(1);
    expect(lost).toBeLessThanOrEqual(3);
  });

  it("un enemigo confuso pierde su acción y deja de estar confuso", () => {
    const { state } = createCombat("basic_block");
    const ended = endPlayerPhase(state).state;
    const confused = { ...ended, enemies: ended.enemies.map((enemy) => ({ ...enemy, conditions: ["confused" as const] })) };
    const resolved = resolveEnemyPhase(confused).state;
    expect(resolved.party[0].health.current).toBe(10);
    expect(resolved.enemies[0].conditions).toEqual([]);
  });

  it("un integrante confuso no puede usar sus cartas y la confusión termina con su fase", () => {
    const { card, state } = createCombat("short_sword", { conditions: ["confused"] });
    expect(playCard(state, card.instanceId, "enemy", "torso").succeeded).toBe(false);
    expect(endPlayerPhase(state).state.party[0].conditions).toEqual([]);
  });
});

describe("botín de equipo", () => {
  it("el guardia puede soltar Espada larga y Escudo", () => {
    const pool = ENEMY_DEFINITIONS.guard.lootPool ?? [];
    expect(pool).toContainEqual({ definitionId: "long_sword", weight: 1 });
    expect(pool).toContainEqual({ definitionId: "shield", weight: 1 });
  });

  it("no deja asignar una pieza de equipo por encima de su límite de copias", () => {
    const shields = Array.from({ length: 4 }, (_, index) => ({ instanceId: `shield-${index}`, definitionId: "shield", ownerId: "hero" }));
    const { state } = createCombat("short_sword", { deck: [makeCard("short_sword"), ...shields] });

    expect(getLootRecipientError(state, "hero", "shield")).not.toBeNull();
    expect(getLootRecipientError(state, "hero", "long_sword")).toBeNull();
  });
});

describe("motor de combate", () => {
  it("genera el mismo estado inicial con la misma semilla", () => {
    const first = createCombat("short_sword").state;
    const second = createCombat("short_sword").state;

    expect(first).toEqual(second);
    expect(first.hand).toHaveLength(1);
    expect(first.round).toBe(1);
  });

  it("recorta los recursos iniciales al máximo definido", () => {
    const { state } = createCombat("short_sword", {
      health: 20,
      maxHealth: 12,
      hunger: 20,
      maxHunger: 11,
      sanity: 20,
      maxSanity: 9,
    });
    const [hero] = state.party;

    expect(hero.health).toEqual({ current: 12, max: 12 });
    expect(hero.hunger).toEqual({ current: 11, max: 11 });
    expect(hero.sanity).toEqual({ current: 9, max: 9 });
  });

  it("recorta a cero los valores iniciales negativos y normaliza máximos inválidos", () => {
    const { state } = createCombat("short_sword", {
      health: -3,
      maxHealth: 10,
      hunger: -2,
      maxHunger: -4,
      sanity: 12,
      maxSanity: -1,
    });
    const [hero] = state.party;

    expect(hero.health).toEqual({ current: 0, max: 10 });
    expect(hero.hunger).toEqual({ current: 0, max: 0 });
    expect(hero.sanity).toEqual({ current: 0, max: 0 });
    expect(hero.alive).toBe(false);
  });

  it("aplica un ataque válido y registra el coste y el descarte", () => {
    const { card, state } = createCombat("short_sword");
    const result = playCard(state, card.instanceId, "enemy", "torso");

    expect(result.succeeded).toBe(true);
    expect(result.state.enemies[0].parts.torso.current).toBe(2);
    expect(result.state.party[0].hunger.current).toBe(9);
    expect(result.state.party[0].discardPile).toEqual([card]);
    expect(result.state.hand).toHaveLength(0);
  });

  it.each([
    ["carta fuera de la mano", "missing-card", "enemy", "torso" as const],
    ["enemigo inexistente", "card-short_sword", "missing-enemy", "torso" as const],
  ])("rechaza una acción inválida: %s", (_label, cardId, enemyId, part) => {
    const { state } = createCombat("short_sword");
    const result = playCard(state, cardId, enemyId, part);

    expect(result.succeeded).toBe(false);
    expect(result.state).toBe(state);
  });

  it("no permite jugar una carta fuera de la fase del jugador", () => {
    const { card, state } = createCombat("short_sword");
    const enemyPhase = { ...state, phase: "enemy" as const };
    const result = playCard(enemyPhase, card.instanceId, "enemy", "torso");

    expect(result.succeeded).toBe(false);
    expect(result.state).toBe(enemyPhase);
  });

  it("rechaza atacar una parte destruida sin alterar el estado", () => {
    const { card, state } = createCombat("short_sword");
    const damaged = {
      ...state,
      enemies: state.enemies.map((enemy) => ({
        ...enemy,
        parts: { ...enemy.parts, legs: { ...enemy.parts.legs, current: 0 } },
      })),
    };
    const result = playCard(damaged, card.instanceId, "enemy", "legs");

    expect(result.succeeded).toBe(false);
    expect(result.state).toBe(damaged);
  });

  it("no consume un restaurador si el objetivo está al máximo y no tiene sangrado", () => {
    const { card, state } = createCombat("bandage");
    const result = playCard(state, card.instanceId, "hero");

    expect(result.succeeded).toBe(false);
    expect(result.state).toBe(state);
    expect(result.state.hand).toContainEqual(card);
    expect(result.state.consumedCards).toHaveLength(0);
  });

  it("aplica la recuperación hasta el máximo y quita sangrado con vendas", () => {
    const { card, state } = createCombat("bandage", { health: 10, maxHealth: 10, bleed: 3 });
    const result = playCard(state, card.instanceId, "hero");

    expect(result.succeeded).toBe(true);
    expect(result.state.party[0].health).toEqual({ current: 10, max: 10 });
    expect(result.state.party[0].bleed).toBe(0);
    expect(result.state.consumedCards).toEqual([card]);
    expect(result.state.hand).toHaveLength(0);
  });

  it("causa el daño completo con el ataque que gasta el último punto de hambre", () => {
    const { card, state } = createCombat("short_sword", { hunger: 1, maxHunger: 10 });
    const result = playCard(state, card.instanceId, "enemy", "torso");

    expect(result.state.party[0].hunger.current).toBe(0);
    expect(result.state.party[0].health).toEqual({ current: 10, max: 10 });
    expect(result.state.enemies[0].parts.torso.current).toBe(2);
  });

  it("reduce el daño al mínimo de hambre y puede matar de inanición al gastar vida máxima", () => {
    const { card, state } = createCombat("short_sword", {
      health: 1,
      maxHealth: 1,
      hunger: 0,
      maxHunger: 10,
    });
    const result = playCard(state, card.instanceId, "enemy", "torso");

    expect(result.succeeded).toBe(true);
    expect(result.state.party[0].health).toEqual({ current: 0, max: 0 });
    expect(result.state.party[0].deathCause).toBe("starvation");
    expect(result.state.enemies[0].parts.torso.current).toBe(4);
    expect(result.state.phase).toBe("defeat");
  });
});

describe("ilusiones", () => {
  function createIllusionCombat(sanity: number) {
    const hero: CombatSetupCharacter = { id: "hero", name: "Explorador", sanity, maxSanity: 10, deck: [makeCard("short_sword")] };
    const enemies: CombatSetupEnemy[] = [
      { id: "zombie", definitionId: "zombie", name: "Zombi", parts: { head: 1, torso: 6, legs: 3 } },
      { id: "guard", definitionId: "guard", name: "Guardia", parts: { head: 5, torso: 10, legs: 5 } },
    ];
    return startCombat([hero], enemies, 1729);
  }

  it("un integrante sin cordura ve una copia ilusoria de cada enemigo, colocada de forma reproducible", () => {
    const state = createIllusionCombat(0);
    const layout = getIllusionLayout(state, "hero");

    expect([...(layout ?? [])].sort()).toEqual(["guard", "illusion:guard", "illusion:zombie", "zombie"]);
    expect(getIllusionLayout(createIllusionCombat(0), "hero")).toEqual(layout);
    expect(getIllusionLayout(createIllusionCombat(5), "hero")).toBeNull();
    // Sin integrantes sin cordura no se gasta ninguna tirada: las partidas existentes no cambian.
    expect(createIllusionCombat(5).seed).toBe(createIllusionCombat(10).seed);
    expect(createIllusionCombat(0).seed).not.toBe(createIllusionCombat(10).seed);
  });

  it("atacar a una ilusión falla, gasta la carta y el hambre, y solo esa ilusión desaparece", () => {
    const state = createIllusionCombat(0);
    const layout = getIllusionLayout(state, "hero")!;
    const result = playCard(state, "card-short_sword", "illusion:zombie", "torso");

    expect(result.succeeded).toBe(true);
    expect(result.state.enemies[0].parts.torso.current).toBe(6);
    expect(result.state.party[0].hunger.current).toBe(9);
    expect(result.state.hand).toHaveLength(0);
    expect(getIllusionLayout(result.state, "hero")).toEqual(layout.filter((id) => id !== "illusion:zombie"));
    expect(playCard(createIllusionCombat(5), "card-short_sword", "illusion:zombie", "torso").succeeded).toBe(false);
  });

  it("las copias de un enemigo derrotado desaparecen sin mover a las demás", () => {
    const state = createIllusionCombat(0);
    const layout = getIllusionLayout(state, "hero")!;
    const defeated: CombatState = { ...state, enemies: state.enemies.map((enemy) => enemy.id === "zombie" ? { ...enemy, defeated: true } : enemy) };
    expect(getIllusionLayout(defeated, "hero")).toEqual(layout.filter((id) => id !== "illusion:zombie"));
  });
});

describe("integrantes muertos", () => {
  it("retira de la mano las cartas de los muertos y deja las de los vivos", () => {
    const hero: CombatSetupCharacter = { id: "hero", name: "Explorador", deck: [makeCard("short_sword")] };
    const ally: CombatSetupCharacter = { id: "ally", name: "Aliado", deck: [{ instanceId: "ally-block", definitionId: "basic_block", ownerId: "ally" }] };
    const enemy: CombatSetupEnemy = { id: "enemy", definitionId: "zombie", name: "Zombi", parts: { head: 1, torso: 6, legs: 3 } };
    const state = startCombat([hero, ally], [enemy], 1729);
    expect(discardDeadHands(state)).toBe(state);
    const dead = { ...state, party: state.party.map((member) => member.id === "ally" ? { ...member, alive: false } : member) };
    expect(discardDeadHands(dead).hand.map((card) => card.ownerId)).toEqual(["hero"]);
  });
});

describe("ilusiones del Coloso", () => {
  function createInsaneParty(lowered: string[] = []) {
    const party: CombatSetupCharacter[] = ["ana", "luis", "eva"].map((id) => ({
      id, name: id, sanity: id === "eva" ? 5 : 0, maxSanity: 10, deck: [{ instanceId: `sword-${id}`, definitionId: "short_sword", ownerId: id }],
    }));
    const state = startCombat(party, getBossRoomEncounter(), 1729, true);
    return { ...state, enemies: state.enemies.map((enemy) => lowered.includes(enemy.id) ? { ...enemy, defeated: true } : enemy) };
  }
  const SHOCK_ID = "pursuer-boss-shock_tentacle";
  const shownIds = (state: CombatState, id: string) => getIllusionLayout(state, id)!;

  it("solo copia los tentáculos: el cuerpo y los pilares siguen en su sitio y sin copia", () => {
    const layout = shownIds(createInsaneParty(), "ana");
    expect(layout.slice(0, 3)).toEqual(["containment-pillar-1", "pursuer-boss", "containment-pillar-2"]);
    expect(layout).toHaveLength(3 + 8);
    expect(layout.filter((id) => id.startsWith("illusion:")).every((id) => id.includes("_tentacle"))).toBe(true);
  });

  it("todos los integrantes sin cordura ven lo mismo, de forma reproducible; con cordura, nada", () => {
    const state = createInsaneParty();
    expect(shownIds(state, "luis")).toEqual(shownIds(state, "ana"));
    expect(getIllusionLayout(state, "eva")).toBeNull();
    expect(createInsaneParty()).toEqual(state);
  });

  it("de cada tentáculo y su copia, uno está delante y otro detrás, según la semilla", () => {
    const places = new Set<boolean>();
    for (let seed = 1; seed <= 20; seed += 1) {
      const state = startCombat([{ id: "ana", name: "Ana", sanity: 0, maxSanity: 10, deck: [] }], getBossRoomEncounter(), seed, true);
      for (const id of state.enemies.filter((enemy) => enemy.hostId).map((enemy) => enemy.id)) {
        expect(isLimbBehind(state, id)).toBe(!isLimbBehind(state, `illusion:${id}`));
        places.add(isLimbBehind(state, id));
      }
    }
    expect(places.size).toBe(2);
  });

  it("la copia que uno golpea desaparece para todos, sin mover las demás ni herir al tentáculo", () => {
    const state = createInsaneParty();
    const copy = `illusion:${SHOCK_ID}`;
    const result = playCard(state, "sword-ana", copy, "torso").state;
    expect(shownIds(result, "ana")).toEqual(shownIds(state, "ana").filter((id) => id !== copy));
    expect(shownIds(result, "luis")).toEqual(shownIds(result, "ana"));
    expect(result.enemies.find((enemy) => enemy.id === SHOCK_ID)?.parts.torso.current).toBe(12);
    expect(isLimbBehind(result, SHOCK_ID)).toBe(isLimbBehind(state, SHOCK_ID));
    expect(playCard(result, "sword-luis", copy, "torso").succeeded).toBe(false);
  });

  it("acertar al tentáculo real conserva todas las copias; cortarlo retira solo la suya", () => {
    const state = createInsaneParty();
    const hit = playCard(state, "sword-ana", SHOCK_ID, "torso").state;
    expect(shownIds(hit, "luis")).toEqual(shownIds(state, "ana"));
    const cut = createInsaneParty([SHOCK_ID]);
    expect(shownIds(cut, "ana")).toEqual(shownIds(state, "ana").filter((id) => id !== `illusion:${SHOCK_ID}`));
  });
});

describe("el Coloso", () => {
  // Combate en la sala del jefe, con las partes indicadas ya rebajadas para que la espada corta (4 de daño) las rompa.
  function createBossRoom(lowered: Record<string, Partial<Record<"head" | "torso" | "legs", number>>>) {
    const card = makeCard("short_sword");
    const state = startCombat([{ id: "hero", name: "Explorador", deck: [card], health: 200, maxHealth: 200 }], getBossRoomEncounter(), 1729, true);
    const enemies = state.enemies.map((enemy) => {
      const parts = { ...enemy.parts };
      for (const [part, current] of Object.entries(lowered[enemy.id] ?? {})) parts[part as "head"] = { ...parts[part as "head"], current: current! };
      return { ...enemy, parts };
    });
    return { card, state: { ...state, enemies } };
  }
  const boss = (state: CombatState) => state.enemies.find((enemy) => enemy.id === "pursuer-boss")!;

  const limb = (state: CombatState, definitionId: string) => state.enemies.find((enemy) => enemy.definitionId === definitionId)!;
  const nextRound = (state: CombatState) => resolveEnemyPhase(endPlayerPhase(state).state).state;
  const SHOCK_ID = "pursuer-boss-shock_tentacle";

  it("lucha entre dos pilares, con un cuerpo que no actúa y cuatro tentáculos", () => {
    const { state } = createBossRoom({});
    const pillars = state.enemies.filter((enemy) => enemy.definitionId === "containment_pillar");
    expect(pillars).toHaveLength(2);
    expect(pillars.every((pillar) => pillar.intent === null && pillar.parts.head.max === 0 && pillar.parts.legs.max === 0)).toBe(true);
    expect(boss(state).intent).toBeNull();
    expect(boss(state).parts.torso.max).toBe(150);
    expect(state.enemies.filter((enemy) => enemy.hostId === "pursuer-boss")).toHaveLength(4);
  });

  it("los tentáculos recargan uno o dos turnos tras atacar", () => {
    let state = startCombat([{ id: "hero", name: "Explorador", deck: [], health: 200, maxHealth: 200 }], getBossRoomEncounter(), 1729, true);
    const rounds: string[][] = [];
    for (let round = 0; round < 5; round += 1) {
      rounds.push(state.enemies.filter((enemy) => enemy.intent).map((enemy) => enemy.definitionId));
      state = nextRound(state);
    }
    const quick = ["shock_tentacle", "burning_tentacle"];
    const slow = ["crushing_tentacle", "constricting_tentacle"];
    expect(rounds).toEqual([quick, slow, quick, [], [...quick, ...slow]]);
  });

  it("un tentáculo cortado pierde su ataque y vuelve entero tras dos fases enemigas", () => {
    const { card, state } = createBossRoom({ [SHOCK_ID]: { torso: 4 } });
    const cut = playCard(state, card.instanceId, SHOCK_ID, "torso").state;
    expect(cut.phase).toBe("player");
    expect(limb(cut, "shock_tentacle")).toMatchObject({ defeated: true, intent: null, regeneration: 2 });
    const waiting = nextRound(cut);
    expect(limb(waiting, "shock_tentacle")).toMatchObject({ defeated: true, intent: null, regeneration: 1 });
    const regrown = limb(nextRound(waiting), "shock_tentacle");
    expect(regrown).toMatchObject({ defeated: false, regeneration: 0, parts: { torso: { current: 12, max: 12 } } });
    expect(regrown.intent?.action).toBe("discharge");
  });

  it("el ataque de un tentáculo cortado no llega a resolverse", () => {
    const { card, state } = createBossRoom({ [SHOCK_ID]: { torso: 4 } });
    const untouched = nextRound(state);
    const cut = nextRound(playCard(state, card.instanceId, SHOCK_ID, "torso").state);
    // Atacan el eléctrico (3) y el ardiente (4); sin el eléctrico, solo el ardiente, y nadie queda confuso.
    expect(untouched.party[0].health.current).toBe(193);
    expect(untouched.party[0].conditions).toContain("confused");
    expect(cut.party[0].health.current).toBe(196);
    expect(cut.party[0].conditions).not.toContain("confused");
  });

  it("no se puede atacar un tentáculo que se está regenerando", () => {
    const { card, state } = createBossRoom({});
    const cut: CombatState = { ...state, enemies: state.enemies.map((enemy) => enemy.id === SHOCK_ID ? { ...enemy, defeated: true, regeneration: 2 } : enemy) };
    const result = playCard(cut, card.instanceId, SHOCK_ID, "torso");
    expect(result.succeeded).toBe(false);
    expect(result.state).toBe(cut);
  });

  it("la Purga no reinicia la regeneración de los tentáculos ya cortados", () => {
    const { card, state } = createBossRoom({ "containment-pillar-1": { torso: 4 } });
    const waiting: CombatState = { ...state, enemies: state.enemies.map((enemy) => enemy.id === SHOCK_ID ? { ...enemy, defeated: true, regeneration: 1 } : enemy) };
    const purged = playCard(waiting, card.instanceId, "containment-pillar-1", "torso").state;
    expect(limb(purged, "shock_tentacle").regeneration).toBe(1);
    expect(limb(purged, "crushing_tentacle").regeneration).toBe(2);
  });

  it("irrumpe en otro combate con sus tentáculos, sin pilares y con la vida de la dificultad", () => {
    const zombie: CombatSetupEnemy = { id: "zombie", definitionId: "zombie", name: "Zombi", parts: { head: 1, torso: 6, legs: 3 } };
    const state = startCombat([{ id: "hero", name: "Explorador", deck: [], health: 200, maxHealth: 200 }], [zombie], 1729, false, 1.2);
    const arrived = resolveEnemyPhase(endPlayerPhase(state).state, { roundsElapsed: 39, roundLimit: 40, boss: getBossEncounter()[0] }).state;
    expect(arrived.bossArrived).toBe(true);
    expect(arrived.enemies.map((enemy) => enemy.definitionId)).toEqual(["pursuer_boss", "shock_tentacle", "burning_tentacle", "crushing_tentacle", "constricting_tentacle"]);
    expect(boss(arrived).parts.torso.max).toBe(180);
    expect(limb(arrived, "shock_tentacle").parts.torso.max).toBe(15);
  });

  it("irrumpe al acabar la ronda: los enemigos terminan su fase y el grupo actúa antes que él", () => {
    const zombie: CombatSetupEnemy = { id: "zombie", definitionId: "zombie", name: "Zombi", parts: { head: 1, torso: 6, legs: 3 } };
    const pursuit = { roundLimit: 40, boss: getBossEncounter()[0] };
    const ended = endPlayerPhase(startCombat([{ id: "hero", name: "Explorador", deck: [], health: 200, maxHealth: 200 }], [zombie], 1729)).state;
    const alone = resolveEnemyPhase(ended).state;
    const before = resolveEnemyPhase(ended, { ...pursuit, roundsElapsed: 38 }).state;
    expect(before).toEqual(alone);

    const arrived = resolveEnemyPhase(ended, { ...pursuit, roundsElapsed: 39 }).state;
    expect(arrived).toMatchObject({ phase: "player", round: 2, roundsCompleted: 1, bossArrived: true });
    // El grupo solo ha recibido lo que hizo el zombi.
    expect(arrived.party[0].health).toEqual(alone.party[0].health);
    expect(arrived.log.slice(0, alone.log.length)).toEqual(alone.log);
    // Llega como empieza cualquier combate contra él: dos tentáculos preparados y dos recargando.
    expect(["shock_tentacle", "burning_tentacle", "crushing_tentacle", "constricting_tentacle"].map((id) => limb(arrived, id).intent !== null)).toEqual([true, true, false, false]);
  });

  it("un integrante confuso no puede usar cartas y se explica por qué", () => {
    const { card, state } = createBossRoom({});
    const confused: CombatState = { ...state, party: state.party.map((member) => ({ ...member, conditions: ["confused"] })) };
    expect(getCardLockMessage(state.party[0], getCardDefinition("short_sword"))).toBeNull();
    expect(getCardLockMessage(confused.party[0], getCardDefinition("short_sword"))).toBe("Explorador no puede usar sus cartas: Confuso.");
    const result = playCard(confused, card.instanceId, "pursuer-boss", "torso");
    expect(result).toEqual({ state: confused, succeeded: false, message: "Explorador no puede usar sus cartas: Confuso." });
  });

  it("romper un pilar libera la Purga: 40 de daño al cuerpo del Coloso y todos los tentáculos cortados", () => {
    const { card, state } = createBossRoom({ "containment-pillar-1": { torso: 4 } });
    const result = playCard(state, card.instanceId, "containment-pillar-1", "torso");
    expect(result.succeeded).toBe(true);
    expect(boss(result.state).parts.torso.current).toBe(110);
    expect(result.state.enemies.filter((enemy) => enemy.hostId).every((enemy) => enemy.defeated && enemy.regeneration === 2)).toBe(true);
  });

  it("se gana al destruir el cuerpo aunque queden pilares y tentáculos en pie", () => {
    const { card, state } = createBossRoom({ "pursuer-boss": { torso: 4 } });
    expect(playCard(state, card.instanceId, "pursuer-boss", "torso").state.phase).toBe("victory");
  });

  it("la Purga puede acabar con el Coloso", () => {
    const { card, state } = createBossRoom({ "containment-pillar-2": { torso: 4 }, "pursuer-boss": { torso: 40 } });
    expect(playCard(state, card.instanceId, "containment-pillar-2", "torso").state.phase).toBe("victory");
  });
});

describe("tiradas visibles", () => {
  it("registra el d20 del golpe a la cabeza y la moneda de la ceguera de quien juega", () => {
    const { card, state } = createCombat("short_sword", { conditions: ["blind"] });
    const result = playCard(state, card.instanceId, "enemy", "head").state;
    const [coin, ...rest] = result.rolls;
    expect(coin).toMatchObject({ kind: "coin", ownerId: "hero", meaning: "hit" });
    if (coin.kind === "coin" && coin.heads) expect(rest).toEqual([expect.objectContaining({ kind: "d20", ownerId: "hero", bonus: 0 })]);
    else expect(rest).toEqual([]);
  });

  it("lanza una moneda por el enemigo cuyo ataque tiene un 50 % de fallar", () => {
    const { state } = createCombat("basic_block", { health: 30 });
    const ended = endPlayerPhase(state).state;
    const wrath = { ...ended, enemies: ended.enemies.map((enemy) => ({ ...enemy, intent: { ...enemy.intent!, action: "wrath" as const } })) };
    expect(resolveEnemyPhase(wrath).state.rolls).toEqual([expect.objectContaining({ kind: "coin", ownerId: "enemy", meaning: "hit" })]);
  });
});

describe("mecánicas de los enemigos por región", () => {
  function setup(definitionId: string, id = definitionId): CombatSetupEnemy {
    const definition = ENEMY_DEFINITIONS[definitionId];
    return { id, definitionId, name: definition.name, parts: { ...definition.parts } };
  }

  /** Resuelve una fase enemiga en la que solo actúan los enemigos indicados, con la acción indicada. */
  function enemyTurn(enemies: CombatSetupEnemy[], actions: Record<string, EnemyActionId>, prepare: (state: CombatState) => CombatState = (state) => state) {
    const start = startCombat([{ id: "hero", name: "Explorador", health: 30, deck: [makeCard("basic_block")] }], enemies, 1729);
    const ended = prepare(endPlayerPhase(start).state);
    const acting = { ...ended, enemies: ended.enemies.map((enemy) => actions[enemy.id] ? { ...enemy, intent: { ...enemy.intent!, action: actions[enemy.id] } } : { ...enemy, intent: null }) };
    return resolveEnemyPhase(acting).state;
  }

  it("un ataque puede quitar cordura o hambre solo al integrante golpeado, sin herirlo si no tiene daño", () => {
    const gazed = enemyTurn([setup("owl_cultist")], { owl_cultist: "night_gaze" }).party[0];
    expect(gazed.health.current).toBe(30);
    expect(gazed.sanity.current).toBe(8);
    const bitten = enemyTurn([setup("bat")], { bat: "vampire_bite" }).party[0];
    expect(bitten.health.current).toBe(29);
    expect(bitten.hunger.current).toBe(9);
  });

  it("la Plegaria cura la parte más dañada del enemigo más herido sin superar su máximo", () => {
    const wound = (state: CombatState) => ({ ...state, enemies: state.enemies.map((enemy) => enemy.id === "guard" ? { ...enemy, parts: { ...enemy.parts, torso: { current: 36, max: 40 } } } : enemy) });
    const healed = enemyTurn([setup("priest"), setup("guard")], { priest: "prayer" }, wound);
    expect(healed.enemies.find((enemy) => enemy.id === "guard")!.parts.torso.current).toBe(40);
  });

  it("el Grito de mando pone en Ira a los aliados con acción de Ira", () => {
    const state = enemyTurn([setup("guard"), setup("zombie"), setup("sergeant")], { sergeant: "command_shout" });
    expect(state.enemies.find((enemy) => enemy.id === "guard")).toMatchObject({ rage: true, intent: { action: "wrath" } });
    expect(state.enemies.find((enemy) => enemy.id === "zombie")!.rage).toBe(false);
  });

  it("la Madre Murciélago invoca un Murciélago mientras haya menos de tres enemigos en pie", () => {
    const summoned = enemyTurn([setup("mother_bat")], { mother_bat: "colony_call" });
    expect(summoned.enemies.map((enemy) => enemy.definitionId)).toEqual(["mother_bat", "bat"]);
    const full = enemyTurn([setup("mother_bat"), setup("bat", "bat-1"), setup("bat", "bat-2")], { mother_bat: "colony_call" });
    expect(full.enemies).toHaveLength(3);
  });

  it("el Acechante empieza oculto, los ataques contra él lanzan una moneda y se delata al atacar", () => {
    const sword = makeCard("short_sword");
    const start = startCombat([{ id: "hero", name: "Explorador", health: 30, deck: [sword] }], [setup("shadow_stalker")], 1729);
    expect(start.enemies[0].conditions).toEqual(["hidden"]);
    expect(playCard(start, sword.instanceId, "shadow_stalker", "torso").state.rolls).toEqual([expect.objectContaining({ kind: "coin", ownerId: "hero", meaning: "hit" })]);
    expect(enemyTurn([setup("shadow_stalker")], { shadow_stalker: "dark_claw" }).enemies[0].conditions).toEqual([]);
    const melded = enemyTurn([setup("shadow_stalker")], { shadow_stalker: "shadow_meld" }, (state) => ({ ...state, enemies: state.enemies.map((enemy) => ({ ...enemy, conditions: [] })) }));
    expect(melded.enemies[0].conditions).toEqual(["hidden"]);
  });
});
