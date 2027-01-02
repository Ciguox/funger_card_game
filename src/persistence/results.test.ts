import { describe, expect, it } from "vitest";
import { abandonRun, createInitialRun } from "../game/run/run";
import { summarizeRun } from "../game/run/summary";
import { getCollectedCards, recordCards, reloadCollection } from "./collection";
import { getBestiary, recordDefeats, reloadBestiary } from "./bestiary";
import { getResults, recordResult, reloadResults } from "./results";
import { getSavedRun, reloadSavedRun, saveRun } from "./savedRun";
import { getSettings, reloadSettings, updateSettings } from "./settings";
import { resetProgress } from "./store";

const summary = (seed: number) => summarizeRun(abandonRun(createInitialRun(seed)));

describe("historial guardado", () => {
  it("guarda las partidas de la más reciente a la más antigua y las conserva", () => {
    recordResult(summary(1), 1000.6);
    recordResult(summary(2), 2000);
    reloadResults();
    expect(getResults().map((result) => [result.seed, result.durationMs])).toEqual([[2, 2000], [1, 1001]]);
  });

  it("olvida las más antiguas al pasar de 200", () => {
    const base = summary(1);
    for (let seed = 1; seed <= 201; seed += 1) recordResult({ ...base, seed }, 0);
    expect(getResults()).toHaveLength(200);
    expect(getResults()[0].seed).toBe(201);
    expect(getResults()[199].seed).toBe(2);
  });

  it("descarta las entradas que no puede leer sin perder las demás", () => {
    recordResult(summary(1), 0);
    const [valid] = getResults();
    const unknownEnemy = { ...valid, defeat: { cause: "combat", enemyIds: ["enemigo_borrado"] } };
    const unknownRoom = { ...valid, route: [{ type: "sala_borrada", event: "altar", floor: 0, layer: 0 }] };
    localStorage.setItem("funger.results.v1", JSON.stringify([null, { id: "x" }, unknownEnemy, unknownRoom, valid]));
    reloadResults();
    expect(getResults()).toEqual([valid]);
    localStorage.setItem("funger.results.v1", "{roto");
    reloadResults();
    expect(getResults()).toEqual([]);
  });
});

describe("reinicio del progreso", () => {
  it("borra la colección, el historial y la partida en curso, y conserva los ajustes", () => {
    recordDefeats(["zombie"]);
    recordCards(["axe"]);
    recordResult(summary(1), 0);
    saveRun(createInitialRun(3), 0);
    updateSettings({ difficulty: "hard" });
    resetProgress();
    const check = () => {
      expect(getBestiary()).toEqual({});
      expect(getCollectedCards()).toEqual([]);
      expect(getResults()).toEqual([]);
      expect(getSavedRun()).toBeNull();
      expect(getSettings().difficulty).toBe("hard");
    };
    check();
    reloadBestiary();
    reloadCollection();
    reloadResults();
    reloadSavedRun();
    reloadSettings();
    check();
  });
});
