import { describe, expect, it } from "vitest";
import { getBossRoomEncounter, createInitialRun, getAvailableRoomIds, getRoom } from "../run/run";
import { startCombat } from "../engine/combat";
import { addInventoryCard, applyScenario, jumpToBoss, jumpToFloor, loseCombat, setResource, shiftBossRounds, toggleCondition, winCombat } from "./debug";

describe("herramientas de depuración", () => {
  const run = createInitialRun(1729);
  const heroId = run.party[0].id;

  it("salta a la entrada de un piso: desde sus Escaleras se eligen las salas de su primera capa", () => {
    const jumped = jumpToFloor(run, 2);
    expect(getRoom(jumped, jumped.currentRoomId)?.type).toBe("stairs");
    expect(getAvailableRoomIds(jumped).map((id) => getRoom(jumped, id)?.floor)).toEqual(expect.arrayContaining([2]));
    expect(getAvailableRoomIds(jumped).every((id) => getRoom(jumped, id)?.floor === 2 && getRoom(jumped, id)?.layer === 0)).toBe(true);
    expect(jumpToFloor(run, 0).currentRoomId).toBeNull();
    expect(jumpToFloor(run, 99)).toBe(run);
  });

  it("lleva al combate de la sala del jefe, también por escenario", () => {
    expect(jumpToBoss(run).status).toBe("boss_combat");
    expect(applyScenario(run, "boss").status).toBe("boss_combat");
    expect(getRoom(applyScenario(run, "floor-3"), applyScenario(run, "floor-3").currentRoomId)?.floor).toBe(1);
  });

  it("fija recursos dentro de sus límites, sin bajar la vida de 1", () => {
    expect(setResource(run, heroId, "hunger", 999).party[0].hunger.current).toBe(run.party[0].hunger.max);
    expect(setResource(run, heroId, "sanity", -3).party[0].sanity.current).toBe(0);
    expect(setResource(run, heroId, "health", 0).party[0].health.current).toBe(1);
  });

  it("pone y quita estados, mueve el contador del jefe sin bajar de 0 y añade cartas con ids únicos", () => {
    const confused = toggleCondition(run, heroId, "confused");
    expect(confused.party[0].conditions).toContain("confused");
    expect(toggleCondition(confused, heroId, "confused").party[0].conditions).not.toContain("confused");
    expect(shiftBossRounds(run, -10).bossPursuitRounds).toBe(0);
    expect(shiftBossRounds(run, 10).bossPursuitRounds).toBe(10);
    const twice = addInventoryCard(addInventoryCard(run, "potato"), "potato");
    expect(new Set(twice.inventory.map((card) => card.instanceId)).size).toBe(2);
  });

  it("gana o pierde un combate al instante; los pilares no cuentan", () => {
    const combat = startCombat([{ id: "hero", name: "Explorador", deck: [] }], getBossRoomEncounter(), 1729, true);
    const won = winCombat(combat);
    expect(won.phase).toBe("victory");
    expect(won.enemies.filter((enemy) => enemy.defeated).map((enemy) => enemy.id)).toEqual(["pursuer-boss"]);
    const lost = loseCombat(combat);
    expect(lost.phase).toBe("defeat");
    expect(lost.party.every((member) => !member.alive)).toBe(true);
    expect(winCombat(lost)).toBe(lost);
  });
});
